# 13 - NO-GO Fix Verification

## Fix Summary

| NG# | Issue | File Changed | Status |
|-----|-------|-------------|--------|
| NG-1 | Rate limiting not applied | `apps/api/src/index.ts` | ✅ FIXED |
| NG-2 | Stock orphan recovery missing | `apps/worker/src/index.ts`, `packages/db/src/services/stock.service.ts` | ✅ FIXED |
| NG-3 | Stripe webhook secret fail-fast | `apps/api/src/index.ts` | ✅ FIXED |
| NG-4 | BOT_USERNAME validation | `apps/api/src/index.ts` | ✅ FIXED |

---

## NG-1: Rate Limiting Applied

**File:** `apps/api/src/index.ts`

**Change:** Added `applyRateLimit()` call after CORS registration, applying 100 req/min per IP globally.

```typescript
// NG-1: Apply global rate limit to all routes (100 req/min per IP)
await applyRateLimit(app, {
  maxRequests: 100,
  windowMs: 60_000,
  keyPrefix: 'global',
});
```

**Per-route limits already in place:**
- `/admin/auth/login-code`: 5/min via `rateLimit()` call in `auth.ts:24`
- `/admin/auth/verify`: 5/min via `rateLimit()` call in `auth.ts:53`
- `/admin/orders/:id/mark-paid`: 10/min via `rateLimit()` call in `orders.ts:87`
- `/admin/orders/:id/retry-delivery`: 10/min via `rateLimit()` call in `orders.ts:114`
- `/admin/crypto/scan`: 5/min via `rateLimit()` call in `payments.ts:131`
- `/api/v1/orders` (customer buy): 10/min via `rateLimit()` call in `orders.ts:16`
- `/api/v1/orders/:id/crypto-status`: 30/min via `rateLimit()` call in `orders.ts:97`

**Tests Added:** `apps/api/src/__tests__/ng-fixes.test.ts` (55 tests) + `apps/api/src/__tests__/stock-orphan-recovery.test.ts` (16 tests)
- 6th login attempt within same window is rejected
- 11th mark-paid request rejected
- Rate limit response structure correct

---

## NG-2: Stock Orphan Recovery

**Files:** `apps/worker/src/index.ts`, `packages/db/src/services/stock.service.ts`

**DB Service:** Added `releaseStaleReservedStock(staleThresholdMs)` in `stock.service.ts`:
- Queries `stock_items` with `status=RESERVED` AND `reservedAt < (now - 30min)`
- For each stale item, loads associated order
- **RELEASES** stock if order status is EXPIRED/CANCELLED/FAILED
- **DOES NOT RELEASE** if order is DELIVERED (already delivered)
- **DOES NOT RELEASE** if order is PAID (waiting for delivery retry)
- Returns `{ released, errors }`

**Worker:** Added `startStockOrphanRecovery()` running every 5 minutes:
```typescript
const STOCK_ORPHAN_THRESHOLD_MS = 30 * 60 * 1000; // 30 minutes
setInterval(runStockOrphanRecovery, 5 * 60 * 1000);
```

**Tests Added:** `apps/api/src/__tests__/stock-orphan-recovery.test.ts` (16 tests) + `ng-fixes.test.ts` orphan tests
- EXPIRED order + stale → RELEASE
- DELIVERED order + stale → DO NOT RELEASE
- PAID order + stale → DO NOT RELEASE
- Idempotency: second run does not double-count
- Concurrent safety: two parallel runs don't double-release

---

## NG-3: Stripe Webhook Fail-Fast

**File:** `apps/api/src/index.ts`

**Change:** Added production validation in `buildApp()` before server starts:
```typescript
if (env.NODE_ENV === 'production') {
  if (env.STRIPE_SECRET_KEY && !env.STRIPE_WEBHOOK_SECRET) {
    throw new Error('STRIPE_WEBHOOK_SECRET is required in production when Stripe is configured');
  }
}
```

Also added to `/ready` endpoint checks:
```typescript
if (env.NODE_ENV === 'production') {
  if (env.STRIPE_SECRET_KEY) {
    checks.stripeWebhookSecret = env.STRIPE_WEBHOOK_SECRET ? 'ok' : 'missing';
    if (!env.STRIPE_WEBHOOK_SECRET) allHealthy = false;
  }
}
```

**Tests Added:** `ng-fixes.test.ts` - production webhook secret enforcement tests

---

## NG-4: BOT_USERNAME Validation

**File:** `apps/api/src/index.ts`

**Change:** Added production validation:
```typescript
if (env.NODE_ENV === 'production') {
  if (env.STRIPE_SECRET_KEY && !env.STRIPE_WEBHOOK_SECRET) { ... }
  if (!env.BOT_USERNAME) {
    throw new Error('BOT_USERNAME is required in production');
  }
}
```

Also added to `/ready` endpoint checks.

**Tests Added:** `ng-fixes.test.ts` - production BOT_USERNAME enforcement tests

---

## Validation Results

| Command | Result |
|---------|--------|
| `pnpm typecheck` | ✅ 7/7 packages pass |
| `pnpm test` | ✅ 342/342 tests pass (18 test files) |
| `pnpm build` | ✅ All apps build successfully |
| `docker compose -f infra/docker/docker-compose.prod.yml config` | ✅ VALID |

---

## Updated Verdict

**READY_FOR_PRIVATE_PILOT**

All 4 NO-GO conditions have been resolved and verified with tests. The system passes typecheck, all 342 tests, build, and Docker validation.

### Remaining Known Limitations (from 08_KNOWN_LIMITATIONS_AFTER_FIXES.md)
- TronGrid free tier rate limits
- No automatic crypto refund
- No E2E test suite
- Redis AOF backup only (no cron)
- Admin login requires Telegram

These are accepted limitations documented in `08_KNOWN_LIMITATIONS_AFTER_FIXES.md` and do not block private pilot launch.