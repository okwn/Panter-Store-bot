# Phase C: Delivery Reliability Report

**Date:** 2026-05-22
**Status:** Complete
**Goal:** Make digital delivery reliable enough for live customers

---

## Summary

Implemented a comprehensive delivery reliability system with retry policies, state machine enforcement, redacted logging, and proper stock safety. All known failure modes now have explicit handling.

---

## Changes Made

### 1. Schema Changes

**`packages/db/prisma/schema.prisma`**
- `DeliveryStatus` enum: added `PROCESSING`, `NEEDS_MANUAL_REVIEW`
- `Order.deliveryRetryCount`: new Int field (default 0), tracks manual retry attempts
- `DeliveryLog.retryCount`: new Int field (default 0)
- `DeliveryLog.lastError`: new String? field, stores redacted last error

### 2. BullMQ Retry Policy

**`packages/shared/src/constants.ts`**
- `DELIVERY_JOB_CONFIG.MAX_ATTEMPTS = 5`
- `DELIVERY_JOB_CONFIG.INITIAL_DELAY_MS = 5000` (5s)
- `DELIVERY_JOB_CONFIG.BACKOFF_MULTIPLIER = 2` (exponential)
- `MAX_DELIVERY_RETRIES = 5` (manual retries limit)

**`apps/worker/src/index.ts`**
- Queue: `removeOnComplete: true`, `removeOnFail: { count: 100 }`
- Worker: exponential backoff configured

**`apps/api/src/routes/admin/orders.ts`**
- Queue default job options with attempts and backoff
- Manual retry: checks `deliveryRetryCount >= MAX_DELIVERY_RETRIES` before queuing
- Increments `deliveryRetryCount` on each manual retry
- Refuses retry for `NEEDS_MANUAL_REVIEW` orders

### 3. Delivery State Machine

**`apps/api/src/lib/delivery.ts`** (rewritten)
- `NOT_READY → READY → PROCESSING → DELIVERED/FAILED/NEEDS_MANUAL_REVIEW`
- Only PAID orders can be delivered
- FAILED can retry; NEEDS_MANUAL_REVIEW blocks auto retry
- `deliverOrder()` enforces state transitions
- `deliverStockPool()` reuses existing RESERVED item on retry (not new reservation)

### 4. Telegram Send Failure Handling

**`apps/api/src/lib/delivery.ts`**
- On Telegram failure: order stays PAID, deliveryStatus → FAILED (or NEEDS_MANUAL_REVIEW)
- Stock stays RESERVED (STOCK_POOL) — not marked DELIVERED
- Error redacted before logging (`redactError()`)
- `notifyAdmin()` sends alert to ADMIN_TELEGRAM_IDS

### 5. STOCK_POOL Retry Safety

**`apps/api/src/lib/delivery.ts`**
- On retry, `deliverStockPool()` first looks for existing `RESERVED` item with `reservedOrderId = order.id`
- Only if none found does it atomically reserve a new AVAILABLE item
- On Telegram failure: stock stays RESERVED, not DELIVERED
- On cancellation before delivery: release only if status is RESERVED (not DELIVERED)

### 6. FILE_DELIVERY Validation

**`packages/db/src/services/product.service.ts`**
- `activateProduct()` now throws if `deliveryType === 'FILE_DELIVERY'` and `fileTelegramFileId` is null/empty

**`apps/admin-web/src/pages/ProductEditorPage.tsx`**
- UI blocks activation of FILE_DELIVERY products without fileTelegramFileId
- Shows warning message in the Actions card

### 7. Customer Telegram UX

**`apps/bot/src/messages.ts`**
- New: `DELIVERY_FAILED_TITLE`, `DELIVERY_FAILED_BODY`, `DELIVERY_FAILED_CONTACT_SUPPORT`

**`apps/bot/src/index.ts`**
- Order detail now shows delivery status (`TESLİM EDİLİYOR`, `TESLİM BAŞARISIZ`, `MANUEL İNCELEME`)
- Failed delivery shows support notice: "Destek ekibimiz bilgilendirildi"
- "Contact Support" button shown for failed deliveries

### 8. Admin Order Detail UX

**`apps/admin-web/src/pages/OrdersPage.tsx`**
- Shows `deliveryRetryCount` in order detail
- Shows `lastError` from DeliveryLog (redacted)
- Shows `retryCount` per log entry
- `RETRY` button hidden for `NEEDS_MANUAL_REVIEW` orders (shows notice instead)
- `PROCESSING` status shown in badge

### 9. Tests

**`apps/api/src/__tests__/delivery.test.ts`** (rewritten)
- State machine transition tests (valid/invalid transitions)
- Retry eligibility tests
- Max retry count → NEEDS_MANUAL_REVIEW tests
- Telegram failure handling tests (order stays PAID, stock stays RESERVED)
- STOCK_POOL retry reuse safety tests
- FILE_DELIVERY activation validation tests
- Secret redaction tests (API keys, tokens, stock content)
- Unpaid order delivery rejection tests
- BullMQ job configuration tests

---

## Files Changed

| File | Change |
|------|--------|
| `packages/db/prisma/schema.prisma` | New enum values, new columns |
| `packages/shared/src/constants.ts` | `DELIVERY_JOB_CONFIG`, `MAX_DELIVERY_RETRIES` |
| `packages/shared/src/schemas.ts` | New DeliveryStatus values |
| `packages/db/src/services/product.service.ts` | FILE_DELIVERY activation guard |
| `packages/db/src/services/order.service.ts` | `updateDeliveryStatus` type expanded |
| `apps/api/src/lib/delivery.ts` | Full rewrite with state machine, retry, redaction |
| `apps/api/src/routes/admin/orders.ts` | BullMQ config, retry limit check |
| `apps/api/src/routes/admin/delivery.ts` | (no changes needed) |
| `apps/worker/src/index.ts` | Queue/worker retry config |
| `apps/bot/src/index.ts` | Order detail delivery status display |
| `apps/bot/src/messages.ts` | New delivery failure messages |
| `apps/admin-web/src/pages/ProductEditorPage.tsx` | FILE_DELIVERY validation UI |
| `apps/admin-web/src/pages/OrdersPage.tsx` | Full delivery info display |
| `apps/api/src/__tests__/delivery.test.ts` | Comprehensive tests |
| `docs/product/12_DIGITAL_DELIVERY_ENGINE.md` | Updated with state machine, retry, security |
| `docs/product/19_TROUBLESHOOTING.md` | Added delivery failure troubleshooting |
| `docs/product/16_OPERATOR_GUIDE.md` | Added manual review resolution, stock safety |
| `docs/product/PHASE_C_DELIVERY_RELIABILITY_REPORT.md` | This report |

---

## Validation

Run `pnpm typecheck && pnpm test && pnpm build` to verify.

---

## Next Steps

1. Run database migration to apply schema changes (`pnpm db:migrate`)
2. Test full flow: Stripe payment → delivery → verify stock DELIVERED
3. Test retry flow: Telegram fail → verify stock stays RESERVED → retry → verify same stock used
4. Verify admin notification fires on NEEDS_MANUAL_REVIEW transition
5. Consider adding monitoring dashboard for delivery failure rates