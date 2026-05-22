# 08 - Database and Stock Audit

## Prisma Schema

### StockItem Uniqueness Constraint

```prisma
model StockItem {
  @@unique([productId, content])
}
```

✅ Composite unique on `(productId, content)` — prevents duplicate codes per product.

### DeliveryStatus Enum

```prisma
enum DeliveryStatus {
  NOT_READY
  READY
  DELIVERED
  FAILED
}
```

✅ Order delivery tracked through these states.

### PaymentStatus Enum

```prisma
enum PaymentStatus {
  PENDING
  CONFIRMED
  FAILED
  EXPIRED
  REFUNDED
  NEEDS_REVIEW
}
```

✅ Full payment lifecycle tracked.

---

## Atomic Stock Reservation in STOCK_POOL

```typescript
// lib/delivery.ts - deliverStockPool()
const stockItem = await prisma.$transaction(async (tx) => {
  const item = await tx.stockItem.findFirst({
    where: { productId: order.productId, status: 'AVAILABLE' },
    orderBy: { createdAt: 'asc' },  // FIFO
  });
  if (!item) return null;
  await tx.stockItem.update({
    where: { id: item.id },
    data: { status: 'RESERVED', reservedOrderId: orderId, reservedAt: new Date() },
  });
  return item;
});
```

✅ Single atomic transaction:
1. Finds first AVAILABLE item
2. Immediately marks RESERVED
3. No gap between find and update — race condition prevented

### RESERVED → DELIVERED Transition

```typescript
const sent = await sendTelegramMessage(customerTgId, message);
if (!sent) {
  return { success: false, error: 'Telegram send failed', stockItemId: stockItem.id };
}
await prisma.stockItem.update({ where: { id: stockItem.id }, data: { status: 'DELIVERED' } });
```

✅ Only marked DELIVERED after Telegram send succeeds.
✅ If Telegram fails, stock stays RESERVED (not DELIVERED) — prevents double-send.

### RESERVED Orphan Recovery

When order expires or is cancelled:

```typescript
// releaseStockByOrderId (stock.service.ts)
await prisma.stockItem.updateMany({
  where: { reservedOrderId: orderId, status: 'RESERVED' },
  data: { status: 'AVAILABLE', reservedOrderId: null, reservedAt: null },
});
```

✅ `releaseStockByOrderId()` called on order expiry and payment rejection.

**Missing:** No cron to auto-release RESERVED items stuck for >X minutes due to Telegram failure.

---

## Order Status Transitions

| From | To | Trigger |
|------|---|---------|
| CREATED | PENDING_PAYMENT | `setOrderPaymentMethod()` |
| PENDING_PAYMENT | PAID | Webhook or crypto scanner |
| PENDING_PAYMENT | EXPIRED | `expirePendingCryptoOrders()` |
| PENDING_PAYMENT | CANCELLED | Admin cancel |
| PENDING_PAYMENT | FAILED | Admin reject |
| PAID | DELIVERED | `deliverOrder()` |

✅ Valid state machine enforced by business logic (not DB constraints).

---

## Indexes

| Index | Table | Purpose |
|-------|-------|---------|
| `[status, isFeatured, sortOrder]` | products | Featured product listing |
| `[productId, status]` | stock_items | Stock pool queries |
| `[productId, content]` | stock_items | UNIQUE constraint |
| `[customerId]` | orders | Customer order history |
| `[status]` | orders | Admin order filtering |
| `[publicOrderNo]` | orders | Order lookup |
| `[orderId]` | payments | Payment lookup |
| `[providerPaymentId]` | payments | Stripe lookup |
| `[status]` | payments | Pending payment scans |
| `[stripeEventId]` | payment_webhook_events | Idempotency |
| `[toAddress]` | crypto_transactions | TX lookup |
| `[txHash]` | crypto_transactions | UNIQUE + lookup |
| `[actorAdminId]` | audit_logs | Admin action history |
| `[entityType, entityId]` | audit_logs | Entity audit trail |

✅ All critical query paths are indexed.

---

## Audit Log Coverage

| Action | Entity | Logged |
|--------|--------|--------|
| Product created | Product | ✅ `PRODUCT_CREATED` |
| Product activated | Product | ✅ `PRODUCT_ACTIVATED` |
| Product archived | Product | ✅ `PRODUCT_ARCHIVED` |
| Order marked paid (admin) | Order | ✅ `ORDER_MARKED_PAID` |
| Crypto payment approved | Payment | ✅ `CRYPTO_PAYMENT_APPROVED` |
| Crypto payment rejected | Payment | ✅ `CRYPTO_PAYMENT_REJECTED` |
| Ad campaign executed | AdCampaign | ✅ via `logAdDelivery()` |

### Audit Log Schema

```prisma
model AuditLog {
  actorAdminId  String?
  action        String    // e.g. "PRODUCT_CREATED"
  entityType    String    // e.g. "Product"
  entityId      String    // e.g. product UUID
  metadata      Json?     // Additional context
  createdAt     DateTime
}
```

✅ Admin ID tracked, action name, entity, metadata JSON.

---

## Database Findings

| Finding | Severity | Notes |
|---------|----------|-------|
| No DB-level constraint on order status transitions | LOW | Business logic enforces valid states |
| No foreign key on `reservedOrderId` → `orders.id` | INFO | Could be orphaned; acceptable |
| No periodic cleanup for stale RESERVED items | HIGH | Orphaned RESERVED stock needs rescue cron |
| No unique constraint on `stock_items.content` alone | ✅ | Composite `@@unique([productId, content])` correct |
| Prisma singleton pattern used correctly | ✅ | `globalThis.__prisma` prevents connection exhaustion |