# 11 - NO-GO Conditions

## Conditions That Must Be Resolved Before Production Launch

---

### NG-1: Rate Limiting Not Implemented 🚨 BLOCKER

**Severity:** CRITICAL
**File:** `apps/api/src/lib/rate-limit.ts` exists but is not applied to any routes.

**Current State:**
```typescript
// rate-limit.ts exists but no route uses it
export async function rateLimitPlugin(app: FastifyInstance) { ... }
```

**Impact:**
- Login endpoint `/admin/auth/login` has no brute-force protection
- All `/admin/*` routes vulnerable to DDoS / abuse
- `/api/v1/orders` can be spammed

**Required Fix:**
Add `@fastify/rate-limit` to API:
```typescript
await app.register(rateLimit, {
  max: 100,
  timeWindow: '1 minute',
});
```
Apply stricter limits to login: `max: 5 per minute`.

**Status:** ❌ NOT IMPLEMENTED — NO-GO until resolved

---

### NG-2: Stripe Webhook Secret Not Validated on Startup 🚨

**Severity:** HIGH
**File:** `apps/api/src/lib/stripe.ts`

**Current State:**
```typescript
const event = stripe.webhooks.constructEvent(payload, signature, env.STRIPE_WEBHOOK_SECRET || '');
```

If `STRIPE_WEBHOOK_SECRET` is not set, the webhook endpoint accepts any payload.

**Required Fix:**
Fail-fast if `STRIPE_WEBHOOK_SECRET` is not set:
```typescript
if (!env.STRIPE_WEBHOOK_SECRET) {
  throw new Error('STRIPE_WEBHOOK_SECRET environment variable is required');
}
```

Or validate at startup in `api/src/index.ts`.

**Status:** ⚠️ Can fail silently — NO-GO if Stripe is configured but secret missing

---

### NG-3: Stock Orphan Recovery Missing 🚨

**Severity:** HIGH
**File:** `apps/api/src/lib/delivery.ts` — `deliverStockPool()`

**Scenario:**
1. Stock item marked RESERVED (Telegram not yet sent)
2. Telegram send fails
3. Stock stays RESERVED forever
4. No automatic recovery mechanism

**Current:**
- `releaseStockByOrderId` only called on order expiry or admin rejection
- No cron/worker job to clean up stale RESERVED items

**Required Fix:**
Add orphan cleanup in worker:
```typescript
// Every 5 minutes
const stale = await prisma.stockItem.findMany({
  where: { status: 'RESERVED', reservedAt: { lt: new Date(Date.now() - 30 * 60_000) } }
});
for (const item of stale) {
  await releaseStockByOrderId(item.reservedOrderId);
}
```

**Status:** ❌ MISSING — NO-GO for STOCK_POOL products

---

### NG-4: Crypto Scanner Untested in Production 🚨

**Severity:** MEDIUM
**File:** `apps/api/src/lib/crypto.ts`

**Current State:**
- Code is correct and complete
- Uses real TronGrid API
- But has never been tested with real blockchain transactions

**Required:**
1. Obtain TronGrid API key
2. Test with real USDT testnet transactions
3. Verify scan → match → confirm flow end-to-end
4. Tune `CRYPTO_MIN_CONFIRMATIONS` (19 may be too slow)

**Status:** ⚠️ MVP — must be verified live before production

---

### NG-5: No HTTPS Termination Configured 🚨

**Severity:** MEDIUM
**File:** `infra/docker/docker-compose.prod.yml` — no nginx service

**Current State:**
- API container exposes port 8100 directly
- No reverse proxy for HTTPS
- Stripe webhooks require HTTPS (production)

**Required Fix:**
Add nginx service in docker-compose or document HTTPS requirement clearly.

**Status:** ⚠️ DOCUMENTED but not in compose — NO-GO for Stripe in production

---

## Summary

| NO-GO | Severity | Resolution |
|-------|----------|------------|
| NG-1 Rate Limiting | CRITICAL | Implement @fastify/rate-limit before launch |
| NG-2 Stripe Webhook Secret | HIGH | Validate env var at startup |
| NG-3 Stock Orphan Recovery | HIGH | Add cleanup cron job |
| NG-4 Crypto Live Test | MEDIUM | Test with real TronGrid TX |
| NG-5 HTTPS | MEDIUM | Add nginx or document requirement |

**Verdict: NOT PRODUCTION READY**
Fix NG-1, NG-2, NG-3 before launch. NG-4 and NG-5 are important but have workarounds.