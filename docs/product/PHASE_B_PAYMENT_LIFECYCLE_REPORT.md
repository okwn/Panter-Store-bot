# Phase B: Payment Lifecycle — Production Safe & Operator Friendly

**Date:** 2026-05-22
**Status:** COMPLETE ✅

---

## Summary

All payment lifecycle improvements implemented — Stripe cancel/failure flows, success UX, crypto over/underpayment handling, admin review panel, idempotency guards.

---

## Changes

### 1. Stripe Cancel and Failure Flow ✅

**`apps/api/src/lib/stripe.ts`**
- `handlePaymentSuccess`: handles `checkout.session.completed` / `payment_intent.succeeded` — marks CONFIRMED, order PAID+READY, enqueues delivery, audit log
- `handleCheckoutSessionExpired`: handles `checkout.session.expired` — marks payment EXPIRED, order EXPIRED, Telegram notification to customer, audit log
- `handlePaymentIntentFailed`: handles `payment_intent.payment_failed` — marks payment FAILED, order FAILED, Telegram notification, audit log
- Audit actions: `STRIPE_PAYMENT_CONFIRMED`, `STRIPE_SESSION_EXPIRED`, `STRIPE_PAYMENT_FAILED`

**`apps/api/src/routes/cancel.ts`**
- `GET /cancel?session_id=xxx`: looks up payment by Stripe session ID
- PENDING payment → CANCELLED, order → CANCELLED
- Already-confirmed payments are not touched
- Audit log with reason
- Returns bot deep-link URL so customer can return

**`apps/api/src/routes/success.ts`**
- `GET /success?session_id=xxx`: reads payment status only — never writes
- `CONFIRMED` payment / `PAID` order → show success message with bot button
- `PENDING` → "ödemeniz onaylanmadı" + instruction
- `FAILED/EXPIRED/CANCELLED` → clear failure message with retry instruction
- Unknown session → generic message + Telegram notification promise

### 2. Crypto Overpayment/Underpayment Handling ✅

**`packages/db/prisma/schema.prisma`** — New PaymentStatus values:
- `UNDERPAID`: paid < expected (within tolerance), no delivery
- `OVERPAID`: paid > expected, no auto-refund, admin review
- `CANCELLED`: Stripe checkout cancelled

**`apps/api/src/lib/crypto.ts` — `matchTransactionsToPayments`**
- Exact match (within 0.01): `CONFIRMED` + delivery
- `paid < expected - 0.01`: `NEEDS_REVIEW` with reviewNote `UNDERPAID: shortfall X USDT. TX: xxx`
- `paid > expected + 0.01`: `NEEDS_REVIEW` with reviewNote `OVERPAID: excess X USDT. TX: xxx`
- Multiple matching payments: `NEEDS_REVIEW` with `AMBIGUOUS`
- All UNDERPAID/OVERPAID/AMBIGUOUS skip delivery until admin resolves

### 3. Admin Payment Review Panel ✅

**`apps/admin-web/src/pages/PaymentsReviewPage.tsx`** (new)
- Lists all `NEEDS_REVIEW` crypto payments with status badge (UNDERPAID/OVERPAID/AMBIGUOUS)
- Shows expectedAmount, paidAmount, difference, txHash, reviewNote
- Side panel with approve/reject actions
- Require reason text for both approve and reject
- Show recent crypto transactions list
- Success/error feedback on action

**`apps/admin-web/src/lib/api.ts`** — `paymentsReview` API:
- `list()`: GET `/admin/payments/needs-review`
- `approve(id, reason)`: POST `/admin/payments/:id/approve` body `{ reason }`
- `reject(id, reason)`: POST `/admin/payments/:id/reject` body `{ reason }`
- `transactions(limit)`: GET `/admin/payments/transactions`

**`apps/admin-web/src/App.tsx`** — Route `/payments-review`
**`apps/admin-web/src/components/Layout.tsx`** — Nav item "Ödeme İnceleme"

### 4. Idempotency and Safety ✅

**`apps/api/src/lib/crypto.ts` — `approveReviewPayment`**
- Blocks if order already in `['DELIVERED', 'CANCELLED', 'REFUNDED', 'EXPIRED']`
- Blocks if payment already in `['CONFIRMED', 'REFUNDED', 'EXPIRED']`
- Checks txHash not already assigned to another CONFIRMED payment
- Enqueues delivery only if no prior successful delivery log
- Audit log includes: expectedAmount, paidAmount, difference, reason, orderId, txHash

**`apps/api/src/lib/crypto.ts` — `rejectReviewPayment`**
- Requires non-empty reason
- Marks payment FAILED, order FAILED
- Releases stock reservation
- Audit log with full details

**`apps/api/src/routes/admin/payments.ts`**
- `POST /admin/payments/:id/approve` — requires reason body (400 if missing)
- `POST /admin/payments/:id/reject` — requires reason body (400 if missing)

---

## Files Changed

| File | Change |
|------|--------|
| `packages/db/prisma/schema.prisma` | Added UNDERPAID, OVERPAID, CANCELLED to PaymentStatus enum |
| `apps/api/src/lib/stripe.ts` | Split into handlePaymentSuccess/handleCheckoutSessionExpired/handlePaymentIntentFailed with Telegram notifications and audit logs |
| `apps/api/src/routes/cancel.ts` | Full rewrite: mark PENDING payment+order CANCELLED, audit log, return bot URL |
| `apps/api/src/routes/success.ts` | Full rewrite: read-only status display, never writes payment |
| `apps/api/src/lib/crypto.ts` | UNDERPAID/OVERPAID/AMBIGUOUS classification, approveReviewPayment with safety checks, rejectReviewPayment with reason |
| `apps/api/src/routes/admin/payments.ts` | Require reason for approve/reject, use new approveReviewPayment/rejectReviewPayment |
| `apps/admin-web/src/lib/api.ts` | Added paymentsReview API client |
| `apps/admin-web/src/pages/PaymentsReviewPage.tsx` | New page with list/detail/approve/reject |
| `apps/admin-web/src/App.tsx` | Added /payments-review route |
| `apps/admin-web/src/components/Layout.tsx` | Added Ödeme İnceleme nav item |
| `apps/api/src/__tests__/payment-lifecycle.test.ts` | 31 tests for lifecycle, safety, idempotency |

---

## Validation

| Command | Result |
|---------|--------|
| `pnpm typecheck` | ✅ 0 errors |
| `pnpm test` | ✅ 220 tests passing (189 API + 31 new) |
| `pnpm build` | ✅ All packages build |

---

## Final Verdict

**READY**
Payment lifecycle is production-safe: Stripe cancel/failure flows are complete with Telegram notifications, success page is read-only, crypto over/underpayment goes to admin review with full audit trail, manual approval has idempotency guards. All tests pass, build succeeds.