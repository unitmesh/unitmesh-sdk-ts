export interface ApiMeta {
  requestId?: string;
  timestamp?: string;
  page?: number;
  size?: number;
  totalElements?: number;
  totalPages?: number;
}

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  meta: ApiMeta;
  error: ApiErrorBody | null;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
}

export interface UserSummary {
  id: string;
  username: string;
  email?: string;
  displayName?: string;
  avatarUrl?: string;
  status: 'PENDING_VERIFICATION' | 'ACTIVE' | 'SUSPENDED';
  roles?: string[];
}

export interface Account {
  id: string;
  accountNumber: string;
  ownerUserId: string;
  projectId: string | null;
  currencyCode: string;
  accountType: 'PERSONAL' | 'APPLICATION';
  accountName: string;
  status: 'ACTIVE' | 'FROZEN' | 'CLOSED';
  availableBalance: string;
  createdAt: string;
}

export interface Currency {
  id: string;
  code: string;
  name: string;
  symbol: string;
  decimalPlaces: number;
  currencyType: 'SYSTEM' | 'CUSTOM';
  baseCurrency: boolean;
  status: string;
  conversionRateToBase?: string;
}

export interface LedgerTransaction {
  id: string;
  reference: string;
  transactionType: 'MINT' | 'TRANSFER' | 'CURRENCY_CONVERSION' | 'BURN' | 'REVERSAL' | 'ADJUSTMENT';
  status: 'PENDING' | 'POSTED' | 'FAILED' | 'REVERSED';
  amount: string;
  currencyCode: string;
  description?: string;
  createdAt: string;
  postedAt?: string;
  resultingBalance?: string;
}

export interface ConversionQuote {
  sourceCurrency: string;
  targetCurrency: string;
  sourceAmount: string;
  targetAmount: string;
  rate: string;
  rateVersion: number;
  roundingMethod: string;
}

export interface MintRequest {
  accountId: string;
  amount: string;
  description?: string;
}

export interface TransferRequest {
  fromAccountId: string;
  toAccountNumber?: string;
  toUsername?: string;
  amount: string;
  currency: string;
  description?: string;
}

export interface ConversionRequest {
  fromAccountId: string;
  toAccountId: string;
  sourceAmount: string;
  description?: string;
}

export interface TransactionQuery {
  page?: number;
  size?: number;
  sort?: string;
  currency?: string;
  type?: string;
  status?: string;
  direction?: 'INCOMING' | 'OUTGOING';
  from?: string;
  to?: string;
}
