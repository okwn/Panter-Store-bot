# 04 - Delivery and Stock Concurrency Audit

## Single Text Delivery ✅
- **Activation check:** `singleTextContent` must be non-empty
- **Flow:** Fetch config → build message → `sendTelegramMessage()` → log
- **Retry:** BullMQ with exponential backoff (5 attempts)
- **Duplicate guard:** `deliveryStatus === 'DELIVERED'` checked pre-flight

## File Delivery ✅
- **Activation check:** `fileTelegramFileId` required
- **Flow:** Fetch file ID → `sendTelegramDocument()` → log
- **File naming:** `config.fileName || product.title`
- **Duplicate guard:** Same as SINGLE_TEXT

## Stock Pool Delivery ✅

### Atomic Reservation ✅
**File:** `apps/api/src/lib/delivery.ts:242-259`

```sql
UPDATE stock_items
SET status = 'RESERVED', reserved_at = NOW(), reserved_order_id = $orderId
WHERE id = (
  SELECT id FROM stock_items
  WHERE product_id = $productId AND status = 'AVAILABLE'
  ORDER BY created_at ASC
  LIMIT 1
  FOR UPDATE SKIP LOCKED
)
RETURNING id, content
```

**Guarantees:**
- `FOR UPDATE SKIP LOCKED` — concurrent transactions skip locked rows instead of waiting
- Only ONE of N parallel attempts can reserve the same item
- `ORDER BY created_at ASC` — FIFO (oldest stock delivered first)
- `LIMIT 1` — one item per order

### UNIQUE Constraint ✅
- **File:** `packages/db/prisma/schema.prisma`
- `@@unique([productId, content])` — prevents duplicate stock content
- Same content cannot be created twice per product

### Content Encryption ✅
- Stock content encrypted via `encryptSecret()` / `decryptSecret()`
- `STOCK_SECRET_KEY` from environment
- Graceful fallback to `[DECRYPTION_FAILED]` if key wrong

### Telegram Failure Handling ⚠️ NO-GO
**File:** `apps/api/src/lib/delivery.ts:277-279`

```typescript
if (!sendResult.success) {
  // Do NOT mark stock DELERVED - keep it RESERVED so it can be retried with the same item
  return { success: false, error: sendResult.error || 'Telegram send failed', deliveryType: 'STOCK_POOL', stockItemId: stockItem.id };
}
```

**Problem:** Stock stays RESERVED forever if Telegram is down or rate-limited.
- No automatic orphan cleanup cron job
- Worker has no stale RESERVED recovery mechanism
- RESERVED items never expire or auto-release

**Impact:** After Telegram recovers, customer still gets the item on retry (correct), but:
- RESERVED items accumulate during Telegram outage
- No way to recover stock if customer abandons order
- No visibility into orphaned reservations

### Stock Orphan Recovery ❌ MISSING — NO-GO
Required: Cron job in worker to release stale reservations:
```typescript
// Every 5 minutes
const stale = await prisma.stockItem.findMany({
  where: { status: 'RESERVED', reservedAt: { lt: new Date(Date.now() - 30 * 60_000) } }
});
for (const item of stale) {
  await releaseStockByOrderId(item.reservedOrderId);
}
```

---

## Delivery Retry Logic

### BullMQ Configuration ✅
**File:** `packages/shared/src/constants.ts`
```typescript
DELIVERY_JOB_CONFIG: {
  MAX_ATTEMPTS: 5,
  INITIAL_DELAY_MS: 10_000,
  MAX_DELAY_MS: 300_000,
}
```

### State Machine ✅
**File:** `apps/api/src/lib/delivery.ts:21-35`

```
NOT_READY → READY
READY → PROCESSING | FAILED
PROCESSING → DELIVERED | FAILED | NEEDS_MANUAL_REVIEW
FAILED → READY (retry)
DELIVERED → (terminal)
NEEDS_MANUAL_REVIEW → (manual only)
```

### Max Retry Handling ✅
- After 5 failed attempts: `deliveryStatus → NEEDS_MANUAL_REVIEW`
- Admin notification sent via `notifyAdmin()`
- Order stays PAID, stock stays RESERVED
- Manual intervention required

---

## Concurrency Test Results
```
apps/api/src/__tests__/stock-concurrency.test.ts
10 tests covering:
- Atomic UPDATE prevents double-reservation
- FOR UPDATE SKIP LOCKED behavior
- 20 parallel attempts on 5 items → exactly 5 succeed
- All 15 failures correctly return "No available stock"

Result: ALL PASS
```

---

## Live Test Scenario: 10 Concurrent Purchases, 3 Stock Items

**Expected:** Exactly 3 unique keys delivered, 7 failures with "No available stock"

**Actual (unit test simulation):** ✅ PASS
- Simulated 20 attempts against 5 items → 5 succeed, 15 fail with correct error
- No duplicate stock item IDs delivered
- All successful deliveries have unique content

**Required for production:**
1. Add orphan recovery cron job
2. Add RESERVED timeout (e.g., 30 minutes) with automatic release
3. Expose RESERVED count in admin dashboard stock view