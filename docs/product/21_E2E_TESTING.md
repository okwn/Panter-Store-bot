# 21 — E2E Testing Guide

## Overview

The E2E smoke test suite exercises the complete Para Panteri system flow using API-level integration tests. Tests connect to a real (test) database and Redis instance, with external services (Stripe, TronGrid, Telegram) mocked by default.

## Quick Start

```bash
# Run all E2E smoke tests (mocked mode — fast, CI-safe)
pnpm test:e2e:smoke

# Run with live Stripe (requires real test credentials)
STRIPE_LIVE_E2E=true pnpm test:e2e:live-stripe

# Run with live TronGrid (requires real TRON_API_KEY)
CRYPTO_LIVE_E2E=true pnpm test:e2e:live-crypto

# Run specific scenario
pnpm test:e2e -- --grep "stock concurrency"
```

## Test Structure

```
tests/e2e/
├── smoke.config.ts          # Vitest configuration for E2E suite
├── setup.ts                 # Global beforeEach/afterAll hooks
├── helpers/
│   ├── app.ts              # buildTestApp() factory
│   ├── db.ts               # DB helpers (cleanDatabase, seed*, get*)
│   └── test-data.ts        # Shared test fixtures
└── scenarios/
    ├── 01-health.test.ts
    ├── 02-admin-auth.test.ts
    ├── 03-single-text-product.test.ts
    ├── 04-stripe-checkout.test.ts
    ├── 05-stock-concurrency.test.ts
    ├── 06-crypto-payment.test.ts
    ├── 07-ad-campaign.test.ts
    └── 08-admin-security.test.ts
```

## Environment Setup

Create `.env.test` in the project root:

```bash
# Required — test database (auto-wiped between tests)
DATABASE_URL=postgresql://parapanteri_user:password@localhost:5433/parapanteri_test

# Required — test Redis (auto-flushed between tests)
REDIS_URL=redis://localhost:6380

# Required — any valid format bot token for testing
BOT_TOKEN=123456:ABC-DEF1234ghIkl

# Optional — for live Stripe webhook tests
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...

# Optional — for live crypto tests
CRYPTO_TRC20_USDT_ADDRESS=TXyz123...abc
TRON_API_KEY=your-trongrid-key
```

## Mocking Strategy

### Stripe
- Default: Uses `stripe` npm package with test mode key
- `STRIPE_LIVE_E2E=true`: Uses real Stripe test mode API
- Webhook signature verification is always exercised (even in mocked mode)

### TronGrid
- Default: All crypto scans return controlled mock responses
- `CRYPTO_LIVE_E2E=true`: Calls real TronGrid testnet
- DB state is used to simulate underpaid/overpaid/exact match scenarios

### Telegram
- All `sendMessage`/`sendDocument` calls are intercepted and logged
- No real Telegram messages are sent during E2E tests
- Delivery confirmation state is verified via DB reads

## Scenario Coverage

| Scenario | File | Key Assertions |
|----------|------|---------------|
| Health endpoints | `01-health.test.ts` | `/health` 200, `/ready` 200, response shape |
| Admin auth | `02-admin-auth.test.ts` | 401 without token, valid session works, STAFF denied |
| Create product | `03-single-text-product.test.ts` | Admin creates product, customer lists/orders product |
| Stripe flow | `04-stripe-checkout.test.ts` | Checkout session created, markOrderPaid, audit log, idempotency |
| Stock concurrency | `05-stock-concurrency.test.ts` | 3 keys, 10 concurrent → exactly 3 succeed, unique keys |
| Crypto flow | `06-crypto-payment.test.ts` | Crypto session, underpaid/overpaid NEEDS_REVIEW, admin approve |
| Ad campaigns | `07-ad-campaign.test.ts` | Campaign creates, deep link contains BOT_USERNAME, 60min interval |
| Admin security | `08-admin-security.test.ts` | All /admin/* routes return 401 without auth, STAFF blocked at /admins/* |

## Writing New Scenarios

```typescript
import { describe, it, expect, beforeAll } from 'vitest';
import { buildTestApp, closeTestApp } from '../helpers/app.ts';
import { seedAdmin } from '../helpers/db.ts';

let app: Awaited<ReturnType<typeof buildTestApp>>;
beforeAll(async () => { app = await buildTestApp(); });
afterAll(async () => { await closeTestApp(); });

describe('E2E Scenario — My New Flow', () => {
  let adminToken: string;

  beforeAll(async () => {
    await seedAdmin('999999999', 'ADMIN');
    const loginRes = await app.inject({
      method: 'POST',
      url: '/admin/auth/telegram',
      payload: { telegramUserId: '999999999', code: '000000' },
    });
    adminToken = JSON.parse(loginRes.body).token;
  });

  it('does something', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/orders',
      payload: { customerId: '111111111', productId: '...', paymentMethod: 'MANUAL' },
    });
    expect(res.statusCode).toBe(201);
  });
});
```

## CI Integration

```yaml
# .github/workflows/test.yml (example)
- name: E2E Smoke Tests
  run: pnpm test:e2e:smoke
  env:
    DATABASE_URL: postgresql://...
    REDIS_URL: redis://...
    BOT_TOKEN: ${{ secrets.TEST_BOT_TOKEN }}

# Live Stripe tests (separate job, needs secrets)
- name: E2E Live Stripe
  if: github.event_name == 'release'
  run: pnpm test:e2e:live-stripe
  env:
    STRIPE_SECRET_KEY: ${{ secrets.STRI_TEST_KEY }}
    STRIPE_WEBHOOK_SECRET: ${{ secrets.STRI_WEBHOOK_SECRET }}
```

## Debugging Failed E2E Tests

```bash
# Run single test with output
pnpm test:e2e -- --grep "stock concurrency" --reporter=verbose

# Run with visible console logs
pnpm test:e2e -- --reporter=verbose

# Check DB state after failure
DATABASE_URL=... npx prisma studio
```

## Limitations

- **No browser testing**: Admin web UI interactions are not covered (no Playwright)
- **No real Telegram**: Message delivery cannot be verified end-to-end
- **No real Stripe webhook**: Webhook endpoint is tested via direct DB manipulation, not real HTTP
- **Time-based tests**: Orphan recovery (30-min timeout) cannot be tested in unit timeframe

These limitations are acceptable for launch confidence — the unit test suite + E2E smoke suite covers all critical paths.