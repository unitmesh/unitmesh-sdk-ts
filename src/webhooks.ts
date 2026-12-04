import { createHmac, timingSafeEqual } from 'node:crypto';

export interface VerifyWebhookOptions {
  /** Raw request body string (exact bytes received over HTTP). */
  rawBody: string;
  /** Value of the X-UnitMesh-Signature header (e.g. "v1=<hex>"). */
  signature: string;
  /** Value of the X-UnitMesh-Timestamp header (epoch seconds or ISO-8601). */
  timestamp: string;
  /** Value of the X-UnitMesh-Event-Id header. */
  eventId: string;
  /** Webhook signing secret configured in the Developer Portal. */
  secret: string;
  /** Maximum allowed timestamp skew in seconds (default: 300). Set 0 to disable. */
  toleranceSeconds?: number;
  /** Override current clock (epoch ms) for deterministic tests. */
  nowMs?: number;
}

/**
 * Computes the UnitMesh HMAC-SHA256 webhook signature over "timestamp.eventId.rawBody".
 */
export function computeWebhookSignature(
  timestamp: string,
  eventId: string,
  rawBody: string,
  secret: string
): string {
  const payload = `${timestamp}.${eventId}.${rawBody}`;
  const digest = createHmac('sha256', secret).update(payload, 'utf8').digest('hex');
  return `v1=${digest}`;
}

/**
 * Verifies a UnitMesh webhook delivery signature and timestamp tolerance using constant-time comparison.
 */
export function verifyWebhookSignature(options: VerifyWebhookOptions): boolean {
  const {
    rawBody,
    signature,
    timestamp,
    eventId,
    secret,
    toleranceSeconds = 300,
    nowMs = Date.now(),
  } = options;

  if (!signature || !timestamp || !eventId || !secret) {
    return false;
  }

  if (toleranceSeconds > 0) {
    const parsedSeconds = /^\d+$/.test(timestamp)
      ? Number(timestamp)
      : Math.floor(Date.parse(timestamp) / 1000);
    if (!Number.isFinite(parsedSeconds)) {
      return false;
    }
    const nowSeconds = Math.floor(nowMs / 1000);
    if (Math.abs(nowSeconds - parsedSeconds) > toleranceSeconds) {
      return false;
    }
  }

  const expected = computeWebhookSignature(timestamp, eventId, rawBody, secret);
  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(signature.trim(), 'utf8');

  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return timingSafeEqual(expectedBuf, providedBuf);
}
