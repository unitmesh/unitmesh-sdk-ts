# @unitmesh/sdk — Official UnitMesh TypeScript SDK

OpenAPI 3.0-generated TypeScript definitions (`openapi-typescript`) + zero-dependency ESM client and constant-time HMAC-SHA256 webhook verifier for **UnitMesh**.

> **Non-Cryptocurrency Notice:** UnitMesh is **NOT** a cryptocurrency, coin, or blockchain — it is open-source virtual accounting software. All balances represent closed-loop, non-redeemable virtual database units anchored on **UnitMesh HTS** with zero real-world monetary value.

- **Docs:** https://unitmesh.github.io/sdks/ · https://unitmesh.github.io/unitmesh-sdk-ts/
- **Unified API Hub:** https://unitmesh.github.io/api/

## Installation

```bash
npm install @unitmesh/sdk
```

## Quickstart

```ts
import { UnitMeshClient, verifyWebhookSignature } from '@unitmesh/sdk';
import type { PaymentOpenApi } from '@unitmesh/sdk';

const client = new UnitMeshClient({
  baseUrl: 'http://localhost:8080',
  apiKey: process.env.UNITMESH_API_KEY, // Automatically exchanged for short-lived Project JWT
});

const account = await client.createAccount('HTS', 'App Treasury');
const tx = await client.transfer({
  fromAccountId: account.id,
  toAccountNumber: 'UM1234567890',
  amount: '250.00', // Always decimal strings, never floats
  currency: 'HTS',
  description: 'Community reward in UnitMesh HTS',
});
```

## Regenerating OpenAPI Types

```bash
npm run codegen
npm test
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
