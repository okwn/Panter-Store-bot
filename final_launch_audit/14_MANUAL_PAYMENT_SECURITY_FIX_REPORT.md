# 14 - Manual Payment Security Fix Report

## Summary

All 4 security gaps from the final launch audit have been resolved.

---

## Fixes Applied

### 1. markOrderPaid — Permission + Audit + Idempotency

**File:** `apps/api/src/routes/admin/orders.ts`

**Before:**
- No permission check (STAFF could call it)
- No reason required
- No audit log created
- No idempotency

**After:**
- `preHandler` checks `admin.permissions.includes(PERMISSIONS.ORDER_MANUAL_MARK_PAID)` — only OWNER/ADMIN allowed
- `reason` field required (400 if missing)
- `MANUAL_PAYMENT_MARKED` audit log created with: actorAdminId, orderId, publicOrderNo, amount, currency, reason, previousStatus, newStatus
- Idempotent: if order already PAID with CONFIRMED payment, returns success without creating duplicate

### 2. PaymentProvider — MANUAL Added

**File:** `packages/db/prisma/schema.prisma`

Added `MANUAL` to `PaymentProvider` enum for manual admin payments.

### 3. Product Audit Logs

**File:** `apps/api/src/routes/admin/products.ts`

Added audit logs for:
- `PRODUCT_CREATED` — on POST /admin/products
- `PRODUCT_UPDATED` — on PATCH /admin/products/:id
- `PRODUCT_ACTIVATED` — on POST /admin/products/:id/activate
- `PRODUCT_PAUSED` — on POST /admin/products/:id/pause
- `PRODUCT_ARCHIVED` — on POST /admin/products/:id/archive

### 4. Stock Audit Logs

**File:** `apps/api/src/routes/admin/stock.ts`

Added audit logs for:
- `STOCK_BULK_ADDED` — on POST /admin/products/:id/stock
- `STOCK_ITEM_DISABLED` — on PATCH /admin/stock/:itemId

---

## Validation Results

| Check | Result |
|-------|--------|
| `pnpm db:generate` | ✅ Prisma Client generated |
| `pnpm typecheck` | ✅ 7/7 packages pass |
| `pnpm test` | ✅ 342/342 tests pass |
| `pnpm build` | ✅ All apps build |

---

## Security Model Changes

### markOrderPaid Access Control

**Before:** Any admin with valid token could call mark-paid (including STAFF).

**After:** Only OWNER and ADMIN roles (which have `ORDER_MANUAL_MARK_PAID` in ROLE_PERMISSIONS) can call this endpoint.

```typescript
// From ROLE_PERMISSIONS in constants.ts
ADMIN: [ ..., PERMISSIONS.ORDER_MANUAL_MARK_PAID, ... ]
STAFF: [ PERMISSIONS.ORDER_VIEW, PERMISSIONS.ORDER_RETRY_DELIVERY ]  // No ORDER_MANUAL_MARK_PAID
```

STAFF role explicitly CANNOT mark orders as paid.

---

## Remaining Security Notes

- `MANUAL_PAYMENT_MARKED` audit logs include `actorAdminId` from authenticated admin context (not from raw header)
- No secrets or stock content in audit metadata
- Duplicate manual payments idempotent — no double-payment records