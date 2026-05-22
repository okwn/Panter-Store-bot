# 05 - Payment and Delivery Audit

## Stripe Payment Flow

### Flow Verified

```
Customer clicks BUY → createOrder() → POST /orders/:id/stripe-session
  → createStripeSession() → Stripe Checkout Session created
  → Customer redirected to Stripe Checkout
  → Customer pays on Stripe
  → Stripe POSTs to /webhooks/stripe
  → handleStripeWebhook() validates signature
  → Payment confirmed → Order PAID → Delivery enqueued
  → deliveryWorker picks up → deliverOrder() → Telegram message
```

### Stripe Configuration

```typescript
const stripe = new Stripe(env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2025-04-30.basil'
});
```

- Uses `env.STRIPE_WEBHOOK_SECRET` for signature validation ✅
- Metadata includes `orderId`, `publicOrderNo`, `customerTelegramId` ✅
- `success_url` = `${baseUrl}/success?session_id={CHECKOUT_SESSION_ID}` ✅
- `cancel_url` = `${baseUrl}/cancel` ✅

### Stripe Webhook Security

```typescript
const event = stripe.webhooks.constructEvent(payload, signature, env.STRIPE_WEBHOOK_SECRET || '');
```

✅ Signature validation using Stripe SDK.
⚠️ Falls back to empty string if `STRIPE_WEBHOOK_SECRET` not set — webhook validation would fail. Must be set in production.

### Stripe Idempotency

```typescript
const existing = await prisma.paymentWebhookEvent.findUnique({ where: { stripeEventId: event.id } });
if (existing) return; // Already processed
// ... process ...
await prisma.paymentWebhookEvent.create({ data: { stripeEventId: event.id, eventType: event.type } });
```

✅ `stripeEventId` is UNIQUE — prevents double processing of same webhook event.

### Webhook Event Types Handled

| Event Type | Handler | Status |
|------------|---------|--------|
| `checkout.session.completed` | Find payment → CONFIRMED → Order PAID → enqueue delivery | ✅ |
| `payment_intent.succeeded` | Same as above | ✅ |

---

## Crypto USDT TRC20 Payment Flow

### Flow Verified

```
Customer clicks CRYPTO → createOrder() → POST /orders/:id/crypto-session
  → createCryptoPayment() → Payment PENDING record + order.expiresAt set
  → Worker scans TronGrid every 30s (if configured)
  → POST /admin/crypto/scan
  → scanWalletTransactions() → fetch TronGrid API
  → matchTransactionsToPayments() → exact amount match
  → Payment CONFIRMED → Order PAID → delivery enqueued
  → Worker expires stale orders every 60s
```

### TronGrid API

```typescript
const url = `${apiBase}/v1/accounts/${destinationAddress}/transactions?only_confirmed=true&limit=200`;
const headers = { 'TRON-PRO-API-KEY': env.TRON_API_KEY };
const usdtTxs = data.data.filter(
  (tx) => tx.to === destinationAddress && tx.token_info?.contract_address === USDT_TRC20_CONTRACT
);
```

✅ Filters for USDT TRC20 only (`TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t`).

### Crypto Payment Matching

```typescript
const matchingPayments = pendingPayments.filter((p) => {
  if (p.destinationAddress !== tx.toAddress) return false;
  if (!p.expiresAt || new Date(p.expiresAt) < new Date()) return false;
  if (p.order.createdAt > tx.timestamp) return false;
  return Math.abs(expectedAmt - txAmt) < 0.01; // 0.01 USDT tolerance
});
```

✅ Match criteria: destination address, not expired, tx after order, exact amount.

### Confirmation Requirement

```typescript
const minConfs = env.CRYPTO_MIN_CONFIRMATIONS ?? 19;
if (tx.confirmations !== null && tx.confirmations < minConfs) {
  results.push({ type: 'NO_MATCH', note: `Insufficient confirmations: ${tx.confirmations}/${minConfs}` });
  continue;
}
```

⚠️ **19 confirmations** — This is conservative. TronMainSite recommends 19 for USDT. Could mean 5-10 minutes wait time.

### Crypto Scan Interval

```typescript
const intervalSecs = env.CRYPTO_SCAN_INTERVAL_SECONDS || 30; // Default 30 seconds
```

✅ Configurable. 30s is aggressive for TronGrid free tier — may hit rate limits.

### Crypto Expiry

```typescript
// expirePendingCryptoOrders() — called every 60s by worker
const expiredPayments = await prisma.payment.findMany({
  where: { provider: 'CRYPTO_TRC20', status: 'PENDING', expiresAt: { lt: now } }
});
// → Payment EXPIRED, stock released, order EXPIRED
```

✅ Expiry releases stock reservations via `releaseStockByOrderId()`.

### Needs Review Path (Ambiguous Match)

When multiple orders match the same transaction amount:

```typescript
if (matchingPayments.length === 1) { /* CONFIRMED */ }
else {
  for (const payment of matchingPayments) {
    await prisma.payment.update({ data: { status: 'NEEDS_REVIEW' } });
  }
}
```

✅ Admin must manually approve via `POST /admin/payments/:id/approve`.

---

## Delivery Engine

### `deliverOrder()` Signature

```typescript
export async function deliverOrder(orderId: string): Promise<DeliveryResult>
```

### Guard Against Double Delivery

```typescript
if (order.deliveryStatus === 'DELIVERED') {
  return { success: false, error: 'Already delivered', deliveryType };
}
```

✅ `deliveryStatus = 'DELIVERED'` checked before any delivery action.

### SINGLE_TEXT Delivery

```typescript
async function deliverSingleText(order): Promise<DeliveryResult> {
  const content = order.product.deliveryConfig?.singleTextContent || '';
  // sendTelegramMessage → direct Telegram Bot API call
  return { success: true, deliveredContent: content, deliveryType: 'SINGLE_TEXT' };
}
```

✅ Uses `sendTelegramMessage()` which calls `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`.

### FILE_DELIVERY

```typescript
async function deliverFile(order): Promise<DeliveryResult> {
  const config = order.product.deliveryConfig;
  await sendTelegramFile(order.customer.telegramUserId, config.fileTelegramFileId, filename, caption);
  return { success: true, deliveryType: 'FILE_DELIVERY' };
}
```

✅ Uses `sendTelegramFile()` which calls `sendDocument` Telegram API.
⚠️ If `fileTelegramFileId` is wrong or file deleted from Telegram, delivery silently fails.

### STOCK_POOL Delivery (Critical Path)

```typescript
async function deliverStockPool(order): Promise<DeliveryResult> {
  const stockItem = await prisma.$transaction(async (tx) => {
    const item = await tx.stockItem.findFirst({
      where: { productId: order.productId, status: 'AVAILABLE' },
      orderBy: { createdAt: 'asc' },
    });
    if (!item) return null;
    await tx.stockItem.update({ where: { id: item.id }, data: { status: 'RESERVED' } });
    return item;
  });
  if (!stockItem) return { success: false, error: 'No available stock', deliveryType: 'STOCK_POOL' };

  // Send Telegram message with code
  const sent = await sendTelegramMessage(order.customer.telegramUserId, message);
  if (!sent) return { success: false, error: 'Telegram send failed', ..., stockItemId: stockItem.id };

  // Mark as DELIVERED only after successful Telegram send
  await prisma.stockItem.update({ where: { id: stockItem.id }, data: { status: 'DELIVERED' } });
  return { success: true, deliveredContent: content, stockItemId: stockItem.id, deliveryType: 'STOCK_POOL' };
}
```

**Critical Analysis:**
1. `findFirst AVAILABLE` + `update RESERVED` in single `$transaction` — ✅ atomic
2. `status = 'RESERVED'` prevents same item being given to another customer
3. If Telegram fails after reserve: stock is RESERVED but not DELIVERED → orphan
4. No scheduled cleanup for RESERVED-but-not-DELIVERED items (orphan rescue)

### Telegram Send Failure Recovery

When `sendTelegramMessage` returns `false`:
- `deliverOrder` returns `{ success: false, error: 'Telegram send failed' }`
- Stock remains in `RESERVED` state
- Order `deliveryStatus` is NOT updated (remains `READY`)
- Worker can retry via `/admin/delivery/:orderId/retry` or `retryDelivery()`
- On retry, stock is still RESERVED → `findFirst AVAILABLE` skips it → same code not sent twice ✅

### Delivery Logging

```typescript
await logDeliveryResult({ orderId, productId, customerId, deliveryType, status: 'SUCCESS' | 'FAILED', message });
```

✅ `DeliveryLog` record created for every delivery attempt.

---

## Findings

| Finding | Severity | Notes |
|---------|----------|-------|
| Stock orphaned if Telegram fails after reserve | HIGH | RESERVED items need orphan cleanup cron (e.g., 1h timeout) |
| 19 confirmations for crypto — very slow | MEDIUM | Consider 6-12 for faster confirmation in production |
| TronGrid free tier rate limits apply | MEDIUM | 30s scan interval may exceed limits; get API key |
| Stripe Webhook Secret must be set | HIGH | Without it, webhook validation fails silently |
| No delivery timeout / retry limit | MEDIUM | Failed deliveries can be retried indefinitely |
| `fileTelegramFileId` — no validation | MEDIUM | Invalid file ID fails silently; consider pre-validation |