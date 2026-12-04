import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeWebhookSignature, verifyWebhookSignature } from '../webhooks.js';
import { UnitMeshClient, UnitMeshError } from '../client.js';

describe('Webhook Signature Verification', () => {
  const secret = 'whsec_test_unitmesh_secret';
  const eventId = 'evt_01J234567890';
  const timestamp = '1764830000';
  const rawBody = '{"eventType":"transfer.completed","amount":"2500.00"}';

  it('verifies a valid HMAC-SHA256 signature within tolerance', () => {
    const sig = computeWebhookSignature(timestamp, eventId, rawBody, secret);
    assert.ok(sig.startsWith('v1='));
    assert.equal(
      verifyWebhookSignature({
        rawBody,
        signature: sig,
        timestamp,
        eventId,
        secret,
        nowMs: 1764830060 * 1000,
      }),
      true
    );
  });

  it('rejects tampered payloads and expired timestamps', () => {
    const sig = computeWebhookSignature(timestamp, eventId, rawBody, secret);
    assert.equal(
      verifyWebhookSignature({
        rawBody: rawBody.replace('2500.00', '9999.00'),
        signature: sig,
        timestamp,
        eventId,
        secret,
        nowMs: 1764830010 * 1000,
      }),
      false
    );
    assert.equal(
      verifyWebhookSignature({
        rawBody,
        signature: sig,
        timestamp,
        eventId,
        secret,
        toleranceSeconds: 300,
        nowMs: (1764830000 + 600) * 1000,
      }),
      false
    );
  });
});

describe('UnitMeshClient', () => {
  it('exchanges API key for short-lived project JWT and sends Idempotency-Key', async () => {
    const calls: Array<{ url: string; headers: Record<string, string> }> = [];
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      const headers = (init?.headers ?? {}) as Record<string, string>;
      calls.push({ url, headers });

      if (url.endsWith('/api/v1/auth/api-key/token')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: { accessToken: 'proj.jwt.token', expiresIn: 300 },
            meta: { requestId: 'req-1' },
            error: null,
          }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            id: 'tx-1',
            reference: 'TX-001',
            transactionType: 'TRANSFER',
            status: 'POSTED',
            amount: '100.00',
            currencyCode: 'USD',
            createdAt: '2026-12-04T07:00:00Z',
          },
          meta: { requestId: 'req-2' },
          error: null,
        }),
        { status: 200 }
      );
    };

    const client = new UnitMeshClient({
      baseUrl: 'http://localhost:8080',
      apiKey: 'um_live_demo_secret',
      fetchFn: mockFetch,
    });

    const tx = await client.transfer(
      {
        fromAccountId: 'acc-1',
        toAccountNumber: 'UM1234567890',
        amount: '100.00',
        currency: 'USD',
      },
      'idem-fixed-key'
    );

    assert.equal(tx.status, 'POSTED');
    assert.equal(calls.length, 2);
    assert.equal(calls[0].headers['X-API-Key'], 'um_live_demo_secret');
    assert.equal(calls[1].headers['Authorization'], 'Bearer proj.jwt.token');
    assert.equal(calls[1].headers['Idempotency-Key'], 'idem-fixed-key');
  });

  it('maps error envelopes to UnitMeshError', async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          success: false,
          data: null,
          meta: { requestId: 'req-err' },
          error: { code: 'INSUFFICIENT_BALANCE', message: 'Not enough funds' },
        }),
        { status: 422 }
      );

    const client = new UnitMeshClient({
      baseUrl: 'http://localhost:8080',
      accessToken: 'tok',
      fetchFn: mockFetch,
    });

    await assert.rejects(
      () =>
        client.transfer({
          fromAccountId: 'acc-1',
          toAccountNumber: 'UM1234567890',
          amount: '999999.00',
          currency: 'USD',
        }),
      (err: unknown) =>
        err instanceof UnitMeshError &&
        err.code === 'INSUFFICIENT_BALANCE' &&
        err.status === 422
    );
  });
});
