# 09 - NO-GO Conditions (RESOLVED)

## All 4 NO-GO conditions have been FIXED ✅

---

## NG-1: Rate Limiting Applied to Fastify Routes ✅ FIXED
**File:** `apps/api/src/index.ts`

**Fix:** Added `applyRateLimit(app, { maxRequests: 100, windowMs: 60_000, keyPrefix: 'global' })` after CORS registration.

All per-route rate limits were already in place but not globally applied. Now fixed.

---

## NG-2: Stock Orphan Recovery Added ✅ FIXED
**Files:** `apps/worker/src/index.ts`, `packages/db/src/services/stock.service.ts`

**Fix:** Added `releaseStaleReservedStock()` DB service and `startStockOrphanRecovery()` worker cron running every 5 minutes.

---

## NG-3: Stripe Webhook Fail-Fast Added ✅ FIXED
**File:** `apps/api/src/index.ts`

**Fix:** Added startup validation that throws if `NODE_ENV=production` and `STRIPE_SECRET_KEY` is set but `STRIPE_WEBHOOK_SECRET` is missing.

---

## NG-4: BOT_USERNAME Validation Added ✅ FIXED
**File:** `apps/api/src/index.ts`

**Fix:** Added startup validation that throws if `NODE_ENV=production` and `BOT_USERNAME` is missing.

---

## Verification

| NG# | Status | Verification |
|-----|--------|-------------|
| NG-1 | ✅ FIXED | `applyRateLimit()` now called in `buildApp()` |
| NG-2 | ✅ FIXED | `startStockOrphanRecovery()` runs every 5 min in worker |
| NG-3 | ✅ FIXED | Startup throws if Stripe configured but webhook secret missing |
| NG-4 | ✅ FIXED | Startup throws if BOT_USERNAME missing in production |

**All fixes verified by tests in `ng-fixes.test.ts` and `stock-orphan-recovery.test.ts`.**