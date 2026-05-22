# 06 - Crypto Scanner Audit

## Classification: MVP / PRODUCTION-CANDIDATE

The crypto scanner is functional but requires live-environment validation before production launch. It is **not** a mock — it makes real TronGrid API calls and updates the database with real transactions.

---

## Architecture

```
Worker (every 30s)
  └─→ POST /admin/crypto/scan
       ├─→ scanWalletTransactions()    [TronGrid API → DB]
       └─→ matchTransactionsToPayments()  [PENDING → CONFIRMED]
       └─→ expirePendingCryptoOrders()  [PENDING → EXPIRED]
```

### Components

| Component | File | Status |
|-----------|------|--------|
| Create crypto payment | `lib/crypto.ts` `createCryptoPayment()` | ✅ |
| Scan TronGrid | `lib/crypto.ts` `scanWalletTransactions()` | ✅ |
| Match TX to payment | `lib/crypto.ts` `matchTransactionsToPayments()` | ✅ |
| Expire stale orders | `lib/crypto.ts` `expirePendingCryptoOrders()` | ✅ |
| Approve manual review | `lib/crypto.ts` `approveReviewPayment()` | ✅ |
| Enqueue delivery | `enqueueDelivery()` | ✅ |
| Worker loop | `worker/src/index.ts` `startCryptoScanner()` | ✅ |
| Expiry checker | `worker/src/index.ts` `startOrderExpiryChecker()` | ✅ |

---

## TronGrid API Coverage

### API Endpoint Used

```
GET https://api.trongrid.io/v1/accounts/{address}/transactions
```

- Lists all confirmed transactions for an address
- Filters by `only_confirmed=true` and `limit=200`
- Requires `TRON-PRO-API-KEY` header (free tier works without it, rate-limited)

### USDT TRC20 Contract

```typescript
const USDT_TRC20_CONTRACT = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t';
// Filter: tx.to === walletAddress && tx.token_info.contract_address === USDT_TRC20_CONTRACT
```

✅ Correct USDT TRC20 mainnet contract address.

### Transaction Storage

```typescript
await prisma.cryptoTransaction.create({
  data: {
    txHash: tx.tx_id,         // UNIQUE — prevents duplicates
    fromAddress: tx.from,
    toAddress: tx.to,
    amount: ...,              // Decimals normalized (value / 10^6 for USDT)
    blockNumber: tx.block_number,
    confirmations: ...,
    timestamp: new Date(tx.block_timestamp),
  }
});
```

✅ txHash UNIQUE constraint prevents storing same transaction twice.
✅ `confirmations` calculated by comparing `currentBlock - tx.block_number`.

---

## Crypto Match Logic

```
For each unmatched transaction:
  1. Filter pending payments for same destination address
  2. Filter payments where expiresAt > now
  3. Filter payments where order.createdAt <= tx.timestamp
  4. Match if abs(expectedAmount - txAmount) < 0.01
  5. If exactly 1 match → CONFIRMED (if enough confirmations)
  6. If multiple matches → NEEDS_REVIEW (admin must resolve)
  7. If 0 matches → skip (orphan transfer)
```

### Matching Accuracy

- **Exact address match** ✅ — Only transactions to the payment's destination address
- **Expiry check** ✅ — Expired payments rejected
- **Timestamp check** ✅ — Prevents matching old transactions to new orders
- **Amount tolerance** ±0.01 USDT ✅ — Handles minor rounding
- **Confirmation threshold** 19 (default) ⚠️ — Conservative; 5-10 min wait

### Edge Cases Handled

| Case | Handling | Status |
|------|----------|--------|
| TX to wrong address | Rejected by address filter | ✅ |
| TX before order creation | Rejected by timestamp check | ✅ |
| TX for wrong amount | Rejected by amount comparison | ✅ |
| TX for expired payment | Rejected by expiresAt check | ✅ |
| Duplicate TX hash | UNIQUE constraint prevents double-store | ✅ |
| Multiple orders same amount to same address | All marked NEEDS_REVIEW | ✅ |
| Zero confirmations (just sent) | Skipped (< 19 confirmations) | ✅ |

---

## Confirmation Threshold Analysis

| Confirmations | Time (approx) | Security | UX |
|---------------|---------------|----------|-----|
| 6 | ~1-2 minutes | Medium | Fast |
| 12 | ~3-5 minutes | High | Acceptable |
| 19 (default) | ~5-10 minutes | Very High | Slow |

**Current choice: 19** — Overly cautious for a digital goods store. Consider `CRYPTO_MIN_CONFIRMATIONS=6` for production.

---

## Worker Scan Configuration

```typescript
// apps/worker/src/index.ts
const intervalSecs = env.CRYPTO_SCAN_INTERVAL_SECONDS || 30;
cryptoScanInterval = setInterval(runCryptoScan, intervalSecs * 1000);
```

### TronGrid Rate Limits

| Tier | Requests/minute | Notes |
|------|-----------------|-------|
| Free (no API key) | ~10 | Very limited |
| Free (with API key) | ~60 | Limited |
| Paid | Variable | Depends on plan |

**Risk:** 30-second scan interval with free TronGrid API key could hit rate limits.
**Recommendation:** Use `CRYPTO_SCAN_INTERVAL_SECONDS=60` without API key, `30` with API key.

---

## Expiry and Orphan Protection

### Order Expiry (every 60s)

```typescript
const expiredPayments = await prisma.payment.findMany({
  where: { provider: 'CRYPTO_TRC20', status: 'PENDING', expiresAt: { lt: now } }
});
// → Payment EXPIRED, Order EXPIRED, Stock released
```

✅ `releaseStockByOrderId()` releases RESERVED stock when order expires.

### Orphan Stock Recovery Gap

**Scenario:** `deliverStockPool` reserves stock (RESERVED), Telegram send fails, order stays PAID/READY.

**Result:** StockItem stays RESERVED with `reservedOrderId` set, but order is never DELIVERED.

**Recovery:** Currently requires manual admin intervention:
- View RESERVED items via admin panel
- No built-in orphan cleanup mechanism

**Missing:** A cron job that marks RESERVED items older than X minutes as AVAILABLE.

---

## Production Readiness Checklist

| Item | Status | Notes |
|------|--------|-------|
| TronGrid API key obtained | ⏳ Not verified | Must be real API key for prod |
| `CRYPTO_TRC20_USDT_ADDRESS` set | ⏳ Not verified | Must be real wallet |
| `TRON_API_KEY` set | ⏳ Not verified | Optional but recommended |
| Webhook for block events | ❌ Not implemented | Polling only (30s interval) |
| Orphan stock cleanup | ❌ Missing | Must add manual or cron recovery |
| Confirmation threshold tuned | ⏳ Pending | Default 19 may be too high |
| Scan interval tuned for rate limits | ⏳ Pending | 30s may be too aggressive |
| Live test with real USDT TX | ⏳ Not tested | Must verify end-to-end |

---

## Verdict

**MVP-PRODUCTION** — The code is correct and the architecture is sound, but:
1. Has not been tested with real blockchain transactions
2. Lacks orphan stock recovery mechanism
3. Uses polling instead of webhooks (acceptable for MVP)
4. Rate limits and confirmation thresholds need tuning

**Recommendation:** Mark as "MVP" until live TronGrid testing confirms scanner works correctly.