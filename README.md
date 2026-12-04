# @unitmesh/sdk — Official UnitMesh TypeScript SDK

Zero-dependency TypeScript/ESM client and HMAC-SHA256 webhook verifier for the **UnitMesh** Global Virtual Banking & Open Payment Infrastructure.

## Installation

```bash
npm install @unitmesh/sdk
```

## Quickstart

```ts
import { UnitMeshClient, verifyWebhookSignature } from '@unitmesh/sdk';

const client = new UnitMeshClient({
  baseUrl: 'http://localhost:8080',
  apiKey: process.env.UNITMESH_API_KEY, // Automatically exchanged for short-lived Project JWT
});

const account = await client.createAccount('USD', 'App Treasury');
const tx = await client.transfer({
  fromAccountId: account.id,
  toAccountNumber: 'UM1234567890',
  amount: '250.00', // Always decimal strings, never floats
  currency: 'USD',
  description: 'Reward payout',
});
```

## Webhook Signature Verification

```ts
const isValid = verifyWebhookSignature({
  rawBody,
  signature: req.headers['x-unitmesh-signature'],
  timestamp: req.headers['x-unitmesh-timestamp'],
  eventId: req.headers['x-unitmesh-event-id'],
  secret: process.env.UNITMESH_WEBHOOK_SECRET!,
});
```

## Development

```bash
npm install
npm test
```
