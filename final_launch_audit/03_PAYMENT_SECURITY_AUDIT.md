# 03 - Payment Security Audit

## Stripe Security

### Webhook Signature Verification ✅
- **File:** `apps/api/src/lib/stripe.ts:67-70`
- **Implementation:** `stripe.webhooks.constructEvent(payload, signature, webhookSecret)`
- **Secret validation:** `requireWebhookSecret()` throws at first call if env missing
- **Production risk:** ⚠️ Throws at webhook invocation, not at startup — silent 503 until noticed

### Stripe Idempotency ✅
- **File:** `apps/api/src/lib/stripe.ts:72-73`
- **Implementation:** `paymentWebhookEvent` table with `stripeEventId` UNIQUE
- **Duplicate event handling:** Returns early if event already processed

### Stripe Error Handling ✅
- **Webhook errors:** Return 400 with sanitized message
- **Configuration errors:** Return 503 with `CONFIGURATION_ERROR` code
- **No sensitive data exposed** in error responses

### Stripe Audit Trail ✅
- `STRIPE_PAYMENT_CONFIRMED` logged on successful payment
- `STRIPE_SESSION_EXPIRED` logged on expiry
- `STRIPE_PAYMENT_FAILED` logged on failure

### Stripe Webhook Test Coverage
```typescript
// 16 tests in apps/api/src/__tests__/stripe-webhook.test.ts
// Covers: valid signature, invalid signature, duplicate events,
// missing signature header, expired session, payment failed
```

---

## Crypto Security

### TRC20 Address Configuration ✅
- **Validation:** `CRYPTO_TRC20_USDT_ADDRESS` checked before scanning
- **Empty address:** Scanner exits early, no error

### Transaction Deduplication ✅
- **File:** `apps/api/src/lib/crypto.ts:142-143`
- `prisma.cryptoTransaction.findUnique({ where: { txHash } })` — UNIQUE constraint on `txHash`
- Duplicate transactions are skipped silently

### Amount Matching ✅
- **Exact match:** Auto-confirm + deliver
- **Underpaid:** `NEEDS_REVIEW` — no delivery, admin must approve
- **Overpaid:** `NEEDS_REVIEW` — no delivery, admin must approve
- **Tolerance:** 0.01 (1 cent) to handle rounding

### Multiple Pending Orders (Ambiguous TX) ✅
- **File:** `apps/api/src/lib/crypto.ts:301-325`
- If one TX matches multiple pending orders → ALL marked `NEEDS_REVIEW`
- Prevents partial deliveries or wrong order credits

### Admin Approval Safety ✅
- **File:** `apps/api/src/lib/crypto.ts:366-444`
- Blocks if order already `DELIVERED/CANCELLED/REFUNDED/EXPIRED`
- Blocks if payment already `CONFIRMED/REFUNDED/EXPIRED`
- Checks for conflicting TX hash assigned to another confirmed payment
- Audit log with full metadata on approve/reject

### No Refund Logic ⚠️
- Overpaid orders approved manually — no automatic refund
- No mechanism to return excess TRC20 tokens
- **Risk:** Low (merchant receives excess, manual settlement)

---

## General Payment Security

### No Secrets in Logs ✅
- **File:** `delivery.ts:37-42** `redactError()` strips tokens, keys, passwords
- **File:** `ad-campaign.ts:32` — BOT_USERNAME fallback is non-sensitive

### Manual Payment Manipulation (STAFF role) ⚠️
- `markOrderPaid()` creates a `CONFIRMED` payment without external verification
- **Required:** STAFF must have `MANUAL_MARK_PAID` permission (checked via role)
- **Audit log:** ❌ MISSING — no `MANUAL_PAYMENT_MARKED` entry

### Rate Limiting on Payment Operations
| Operation | Limit | Applied To |
|-----------|-------|-----------|
| Login code request | 5/min | telegramUserId |
| Login verify | 5/min | telegramUserId |
| Mark paid | 10/min | adminId |
| Retry delivery | 10/min | adminId |
| Crypto scan | 5/min | adminId |

**NOTE:** Rate limiting library exists and is applied to specific routes, but global Fastify rate limiting is NOT registered (NG-1).

---

## Security Test Results
```
apps/api/src/__tests__/security.test.ts
- 26 tests covering: auth bypass attempts, role escalation,
  input validation, SQL injection simulation, XSS simulation
Result: ALL PASS
```

---

## Known Gaps
1. **Stripe webhook fail-fast:** No startup check for `STRIPE_WEBHOOK_SECRET` — first webhook returns 503
2. **Manual mark-paid audit log:** `markOrderPaid()` does not create an audit log entry
3. **Global rate limit:** Missing Fastify-level rate limit on all routes (NG-1)