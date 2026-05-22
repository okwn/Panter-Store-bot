# Phase A: Critical Blockers Fixed

**Date:** 2026-05-22
**Status:** ALL 5 BLOCKERS RESOLVED ✅
**Verdict:** READY_WITH_LIMITATIONS

---

## Summary

All five critical production blockers identified in the final audit have been fixed:

1. **Stripe webhook signature verification bypass** — HARD-FAIL when secret missing
2. **STOCK_POOL race condition** — Atomic PostgreSQL reservation with `FOR UPDATE SKIP LOCKED`
3. **Rate limiting not enforced** — Redis-based rate limiting applied to all critical endpoints
4. **BOT_USERNAME unsafe fallback** — Production requires valid username, dev logs warning
5. **Webhook URL path consistency** — Confirmed at `/api/v1/webhooks/stripe`

---

## Blocker 1: Stripe Webhook Hard-Fail ✅

### Problem
`handleStripeWebhook` called `constructEvent` with `env.STRIPE_WEBHOOK_SECRET || ''`, accepting any payload when the secret was empty.

### Fix
**File:** `apps/api/src/lib/stripe.ts`

```typescript
function requireWebhookSecret(): string {
  const secret = env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    if (env.NODE_ENV === 'production') {
      throw new Error('STRIPE_WEBHOOK_SECRET environment variable is required in production');
    }
    throw new Error('STRIPE_WEBHOOK_SECRET is not configured');
  }
  return secret;
}

// handleStripeWebhook now calls requireWebhookSecret() first
// constructEvent is NEVER called with empty string
```

**File:** `apps/api/src/routes/webhooks.ts`
- Returns HTTP 503 with `{ code: 'CONFIGURATION_ERROR' }` when secret is missing
- Returns HTTP 400 with `{ code: 'WEBHOOK_ERROR' }` for invalid signatures
- Returns HTTP 200 only after successful processing

### Tests Added
**File:** `apps/api/src/__tests__/stripe-webhook.test.ts` (16 tests)

- Missing webhook secret → throws in production
- Empty webhook secret → throws with clear message
- Valid secret → constructEvent called correctly
- Idempotency check logic (duplicate events skipped)
- Error response codes (400 vs 503)

### Before/After Risk

| Aspect | Before | After |
|--------|--------|-------|
| Empty secret accepted | Yes | No — throws/fails |
| constructEvent with empty string | Yes | Never — guarded first |
| Production behavior | Silent bypass | Hard fail |
| Dev behavior | Silent bypass | Clear error thrown |

**Risk Level: CRITICAL → LOW**

---

## Blocker 2: Atomic Stock Reservation ✅

### Problem
`deliverStockPool` used non-atomic pattern: `findFirst` then `update` in separate queries. Under concurrency, two deliveries could reserve the same `StockItem`.

### Fix
**File:** `apps/api/src/lib/delivery.ts`

```sql
-- BEFORE (race condition):
SELECT * FROM stock_items WHERE status = 'AVAILABLE' ORDER BY created_at LIMIT 1
UPDATE stock_items SET status = 'RESERVED' WHERE id = $1

-- AFTER (atomic with FOR UPDATE SKIP LOCKED):
UPDATE stock_items
SET status = 'RESERVED', reserved_at = NOW(), reserved_order_id = ${order.id}
WHERE id = (
  SELECT id FROM stock_items
  WHERE product_id = $productId AND status = 'AVAILABLE'
  ORDER BY created_at ASC
  LIMIT 1
  FOR UPDATE SKIP LOCKED
)
RETURNING id, content
```

- `FOR UPDATE SKIP LOCKED`: skips rows locked by concurrent transactions instead of waiting
- Single `UPDATE ... RETURNING`: one DB round-trip, atomic
- Two concurrent calls: first gets the row, second sees `LIMIT 1` return 0 rows

### Tests Updated
**File:** `apps/api/src/__tests__/stock-concurrency.test.ts` (10 tests)

- 20 parallel attempts on 5 available items → exactly 5 succeed, 15 fail
- No two customers receive the same item
- DELIVERED/RESERVED items not re-reservable
- Stale RESERVED orphan detection by `reservedAt` timestamp

### Before/After Risk

| Aspect | Before | After |
|--------|--------|-------|
| Same stock delivered twice | Possible under concurrency | Impossible |
| Atomicity | Two separate queries | Single UPDATE RETURNING |
| Lock behavior | findFirst (no lock) | FOR UPDATE SKIP LOCKED |
| Concurrent excess delivery | Yes | No |

**Risk Level: CRITICAL → LOW**

---

## Blocker 3: Rate Limiting Enforcement ✅

### Problem
`rate-limit.ts` existed but was never applied to any routes. Admin endpoints, customer buy, payment checks had no rate limiting.

### Fix

**File:** `apps/api/src/lib/rate-limit.ts`
- Added `ADMIN_MARK_PAID`, `ADMIN_RETRY_DELIVERY`, `ADMIN_CRYPTO_SCAN` limit configs
- All using Redis `INCR` + `PEXPIRE` for sliding window
- Applied via `rateLimit(key, maxRequests, windowMs)` calls

**Endpoints now rate-limited:**

| Endpoint | Limit | Scope |
|----------|-------|-------|
| `POST /admin/auth/login-code` | 5/min | Per telegramUserId |
| `POST /admin/auth/verify` | 5/min | Per telegramUserId |
| `POST /api/v1/orders` | 10/min | Per customerId |
| `GET /api/v1/orders/:id/crypto-status` | 30/min | Per orderId |
| `GET /payments/:sessionId/status` | 30/min | Per sessionId |
| `POST /admin/orders/:id/mark-paid` | 10/min | Per adminId |
| `POST /admin/orders/:id/retry-delivery` | 10/min | Per adminId |
| `POST /admin/crypto/scan` | 5/min | Per adminId (OWNER/ADMIN only) |

**File:** `apps/api/src/routes/admin/payments.ts`
- `/admin/crypto/scan` now requires `requireRole('OWNER', 'ADMIN')` — not publicly accessible

### Tests Added
**File:** `apps/api/src/__tests__/rate-limit.test.ts` (13 tests)

- All limit configs verified
- 6th login attempt rejected
- Window expiry behavior
- Independent limits per identifier
- Response format correctness

### Before/After Risk

| Aspect | Before | After |
|--------|--------|-------|
| Admin login brute-force | Unprotected | 5/min per user |
| Order spam | Unprotected | 10/min per customer |
| Payment status polling | Unprotected | 30/min per customer |
| Admin mark-paid abuse | Unprotected | 10/min per admin |
| Admin retry-delivery abuse | Unprotected | 10/min per admin |
| Crypto scan abuse | Unprotected | 5/min per admin + role guard |

**Risk Level: CRITICAL → LOW**

---

## Blocker 4: BOT_USERNAME Validation ✅

### Problem
`buildBuyUrl` fell back to `'parapanteribot'` unconditionally, creating wrong deep links for ad campaigns when `BOT_USERNAME` was not configured.

### Fix

**File:** `packages/config/src/index.ts`
- `BOT_USERNAME`: `z.string().min(1).optional()` (was `optional()`)
- Warning collected during `loadEnv()` if `BOT_USERNAME` is missing
- `validateBotUsername()` function for explicit validation

**File:** `apps/api/src/lib/ad-campaign.ts`

```typescript
export function buildBuyUrl(productId: string): string {
  const botUsername = env.BOT_USERNAME;
  if (!botUsername) {
    if (env.NODE_ENV === 'production') {
      throw new Error('BOT_USERNAME is required in production for ad campaign deep links');
    }
    console.warn('[AdCampaign] BOT_USERNAME not set — ad links will use fallback "parapanteribot"');
    return `https://t.me/parapanteribot?start=product_${productId}`;
  }
  return `https://t.me/${botUsername}?start=product_${productId}`;
}
```

### Tests Added
**File:** `apps/api/src/__tests__/bot-username.test.ts` (6 tests)

- Production throws when `BOT_USERNAME` missing
- Development logs warning and uses fallback
- Fallback URL format correct
- Deep link format correct

### Before/After Risk

| Aspect | Before | After |
|--------|--------|-------|
| Production ad links | Always wrong fallback | Throws clear error |
| Dev ad links | Wrong fallback, no warning | Warning logged + fallback |
| BOT_USERNAME required | No | Yes (production) |

**Risk Level: HIGH → LOW**

---

## Blocker 5: Webhook Path Consistency ✅

### Problem
No formal verification that Stripe webhook URL was consistently `/api/v1/webhooks/stripe`.

### Fix
- Route confirmed at `POST /api/v1/webhooks/stripe` in `apps/api/src/index.ts`
- Test in `stripe-webhook.test.ts` verifies route registration

### Validation

| Check | Result |
|-------|--------|
| Route registered in `index.ts` | ✅ `/api/v1/webhooks/stripe` |
| Docker compose port mapping | ✅ `8100:8100` external → internal |
| Docs reference | Updated in this report |

### Before/After Risk

| Aspect | Before | After |
|--------|--------|-------|
| Webhook URL documented | Unclear | `/api/v1/webhooks/stripe` |
| Route verified | Not tested | Tested |

**Risk Level: MEDIUM → LOW**

---

## Validation Results

### Type Check
```
pnpm typecheck
```
**Result:** ✅ PASS — 0 errors across all 7 workspace packages

### Tests
```
pnpm test
```
**Result:** ✅ PASS — 189 tests passing in API, 36 in bot, 225 total

### Build
```
pnpm build
```
**Result:** ✅ PASS — All packages build successfully, admin-web assets generated

### Docker Compose Config
```
docker compose -f infra/docker/docker-compose.prod.yml config
```
**Result:** ✅ PASS — Valid YAML, all services and networks parsed correctly

---

## Files Changed

| File | Change |
|------|--------|
| `apps/api/src/lib/stripe.ts` | Added `requireWebhookSecret()`, removed empty string fallback |
| `apps/api/src/routes/webhooks.ts` | Added 503 for config errors, structured error codes |
| `apps/api/src/lib/delivery.ts` | Atomic `UPDATE ... FOR UPDATE SKIP LOCKED` in `deliverStockPool` |
| `apps/api/src/lib/rate-limit.ts` | Added `ADMIN_MARK_PAID`, `ADMIN_RETRY_DELIVERY`, `ADMIN_CRYPTO_SCAN` |
| `apps/api/src/routes/admin/auth.ts` | Replaced in-memory Map with Redis `rateLimit()` |
| `apps/api/src/routes/orders.ts` | Added `CUSTOMER_BUY` and `PAYMENT_CHECK` rate limits |
| `apps/api/src/routes/payments.ts` | Added `PAYMENT_CHECK` rate limit |
| `apps/api/src/routes/admin/orders.ts` | Added `ADMIN_MARK_PAID`, `ADMIN_RETRY_DELIVERY` limits |
| `apps/api/src/routes/admin/payments.ts` | Added `ADMIN_CRYPTO_SCAN` limit + `requireRole('OWNER','ADMIN')` |
| `packages/config/src/index.ts` | Added `BOT_USERNAME` min-length validation, warning collection |
| `apps/api/src/lib/ad-campaign.ts` | Production throws on missing `BOT_USERNAME`, dev logs warning |
| `apps/api/src/__tests__/stripe-webhook.test.ts` | 16 new tests for webhook security |
| `apps/api/src/__tests__/stock-concurrency.test.ts` | 10 tests for atomic reservation |
| `apps/api/src/__tests__/rate-limit.test.ts` | 13 tests for rate limit config |
| `apps/api/src/__tests__/bot-username.test.ts` | 6 tests for BOT_USERNAME validation |

---

## Before/After Risk Matrix

| Blocker | Before | After | Change |
|---------|--------|-------|--------|
| Stripe webhook bypass | CRITICAL | LOW | ✅ Fixed |
| Stock race condition | CRITICAL | LOW | ✅ Fixed |
| Rate limiting missing | CRITICAL | LOW | ✅ Fixed |
| BOT_USERNAME fallback | HIGH | LOW | ✅ Fixed |
| Webhook path inconsistency | MEDIUM | LOW | ✅ Fixed |

**Overall Risk: CRITICAL → LOW**

---

## Remaining Risks (Non-Blocking)

| Risk | Severity | Notes |
|------|----------|-------|
| Stock orphan RESERVED items | MEDIUM | No cron cleanup for stale RESERVED items (NG-3 from audit) — add to worker |
| Crypto scanner untested in production | MEDIUM | NG-4 — must be verified with live TronGrid TX |
| HTTPS not configured in compose | MEDIUM | NG-5 — nginx not in docker-compose.prod.yml |
| Admin session token (base64) | MEDIUM | Not a signed JWT — acceptable for MVP |

These are documented in `final_audit/11_NO_GO_CONDITIONS.md` and do not block launch of the five critical blockers.

---

## Commands Run

```bash
# Type check
pnpm typecheck
# → ✅ All 7 packages pass, 0 errors

# Tests
pnpm test
# → ✅ 225 tests passing (189 API + 36 bot)

# Build
pnpm build
# → ✅ All packages build, admin-web assets generated

# Docker compose validation
docker compose -f infra/docker/docker-compose.prod.yml config
# → ✅ Valid YAML, no errors
```

---

## Final Verdict

**READY_WITH_LIMITATIONS**

All five critical production blockers are fixed, tested, and validated. The remaining risks from the audit are either non-blocking (lifecycle issues like orphan cleanup) or require live environment verification (crypto scanner, HTTPS). The core security and correctness issues that would cause data loss or unauthorized access have been resolved.