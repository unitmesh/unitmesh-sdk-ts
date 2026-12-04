import { randomUUID } from 'node:crypto';
import type {
  Account,
  ApiEnvelope,
  ApiErrorBody,
  AuthTokens,
  ConversionQuote,
  ConversionRequest,
  Currency,
  LedgerTransaction,
  MintRequest,
  TransactionQuery,
  TransferRequest,
  UserSummary,
} from './types.js';

export class UnitMeshError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, unknown>;
  public readonly requestId?: string;

  constructor(status: number, error: ApiErrorBody, requestId?: string) {
    super(`${error.code}: ${error.message}`);
    this.name = 'UnitMeshError';
    this.status = status;
    this.code = error.code;
    this.details = error.details;
    this.requestId = requestId;
  }
}

export interface UnitMeshClientOptions {
  /** Base URL of the UnitMesh API gateway (e.g. "http://localhost:8080"). */
  baseUrl: string;
  /** Optional user JWT access token. */
  accessToken?: string;
  /** Optional project API key (automatically exchanged for short-lived Project JWT). */
  apiKey?: string;
  /** Optional custom fetch implementation. */
  fetchFn?: typeof fetch;
}

export class UnitMeshClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof fetch;
  private accessToken?: string;
  private readonly apiKey?: string;
  private projectJwtExpiresAt = 0;

  constructor(options: UnitMeshClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.fetchFn = options.fetchFn ?? fetch;
  }

  public setAccessToken(token: string): void {
    this.accessToken = token;
  }

  private async resolveBearerToken(): Promise<string | undefined> {
    if (this.apiKey && (!this.accessToken || Date.now() >= this.projectJwtExpiresAt - 15_000)) {
      const res = await this.rawRequest<{ accessToken: string; expiresIn: number }>(
        'POST',
        '/api/v1/auth/api-key/token',
        { headers: { 'X-API-Key': this.apiKey }, skipAuth: true }
      );
      this.accessToken = res.data.accessToken;
      this.projectJwtExpiresAt = Date.now() + (res.data.expiresIn ?? 300) * 1000;
    }
    return this.accessToken;
  }

  private async rawRequest<T>(
    method: string,
    path: string,
    opts?: {
      body?: unknown;
      idempotencyKey?: string;
      headers?: Record<string, string>;
      skipAuth?: boolean;
    }
  ): Promise<ApiEnvelope<T>> {
    const headers: Record<string, string> = {
      'Accept': 'application/json',
      'X-Request-Id': randomUUID(),
      ...(opts?.headers ?? {}),
    };

    if (opts?.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (opts?.idempotencyKey) {
      headers['Idempotency-Key'] = opts.idempotencyKey;
    }
    if (!opts?.skipAuth) {
      const token = await this.resolveBearerToken();
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    }

    const response = await this.fetchFn(`${this.baseUrl}${path}`, {
      method,
      headers,
      body: opts?.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });

    const envelope = (await response.json()) as ApiEnvelope<T>;
    if (!response.ok || !envelope.success) {
      throw new UnitMeshError(
        response.status,
        envelope.error ?? { code: 'INTERNAL_ERROR', message: response.statusText },
        envelope.meta?.requestId
      );
    }
    return envelope;
  }

  // --- Identity & Auth ---

  public async register(input: {
    username: string;
    email: string;
    password: string;
    displayName?: string;
  }): Promise<UserSummary> {
    const res = await this.rawRequest<UserSummary>('POST', '/api/v1/auth/register', {
      body: input,
      skipAuth: true,
    });
    return res.data;
  }

  public async login(identifier: string, password: string): Promise<AuthTokens> {
    const res = await this.rawRequest<AuthTokens>('POST', '/api/v1/auth/login', {
      body: { identifier, password },
      skipAuth: true,
    });
    this.accessToken = res.data.accessToken;
    return res.data;
  }

  public async me(): Promise<UserSummary> {
    return (await this.rawRequest<UserSummary>('GET', '/api/v1/users/me')).data;
  }

  // --- Accounts & Currencies ---

  public async createAccount(currencyCode: string, accountName: string): Promise<Account> {
    return (
      await this.rawRequest<Account>('POST', '/api/v1/accounts', {
        body: { currencyCode, accountName },
      })
    ).data;
  }

  public async listAccounts(filters?: { currency?: string; status?: string; type?: string }): Promise<Account[]> {
    const params = new URLSearchParams();
    if (filters?.currency) params.set('currency', filters.currency);
    if (filters?.status) params.set('status', filters.status);
    if (filters?.type) params.set('type', filters.type);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return (await this.rawRequest<Account[]>('GET', `/api/v1/accounts${qs}`)).data;
  }

  public async getAccount(accountId: string): Promise<Account> {
    return (await this.rawRequest<Account>('GET', `/api/v1/accounts/${accountId}`)).data;
  }

  public async listCurrencies(): Promise<Currency[]> {
    return (await this.rawRequest<Currency[]>('GET', '/api/v1/currencies')).data;
  }

  // --- Money Operations (idempotent) ---

  public async mint(req: MintRequest, idempotencyKey: string = randomUUID()): Promise<LedgerTransaction> {
    return (
      await this.rawRequest<LedgerTransaction>('POST', '/api/v1/mint', {
        body: req,
        idempotencyKey,
      })
    ).data;
  }

  public async transfer(req: TransferRequest, idempotencyKey: string = randomUUID()): Promise<LedgerTransaction> {
    return (
      await this.rawRequest<LedgerTransaction>('POST', '/api/v1/transfers', {
        body: req,
        idempotencyKey,
      })
    ).data;
  }

  public async quoteConversion(req: ConversionRequest): Promise<ConversionQuote> {
    return (
      await this.rawRequest<ConversionQuote>('POST', '/api/v1/conversions/quote', {
        body: req,
      })
    ).data;
  }

  public async convert(req: ConversionRequest, idempotencyKey: string = randomUUID()): Promise<LedgerTransaction> {
    return (
      await this.rawRequest<LedgerTransaction>('POST', '/api/v1/conversions', {
        body: req,
        idempotencyKey,
      })
    ).data;
  }

  // --- Transaction History ---

  public async listTransactions(query: TransactionQuery = {}): Promise<ApiEnvelope<LedgerTransaction[]>> {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null) params.set(k, String(v));
    }
    const qs = params.toString() ? `?${params.toString()}` : '';
    return this.rawRequest<LedgerTransaction[]>('GET', `/api/v1/transactions${qs}`);
  }

  public async getTransaction(reference: string): Promise<LedgerTransaction> {
    return (await this.rawRequest<LedgerTransaction>('GET', `/api/v1/transactions/${encodeURIComponent(reference)}`)).data;
  }
}
