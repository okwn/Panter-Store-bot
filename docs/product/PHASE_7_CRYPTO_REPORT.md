# Phase 7: USDT TRC20 Crypto Payments — Implementation Report

## Summary

Implemented USDT TRC20 crypto payment flow with TronGrid API scanner, automatic matching with NEEDS_REVIEW fallback, and admin manual review.

## Validation Results

| Test | Command | Result |
|------|---------|--------|
| TypeCheck | `pnpm typecheck` | PASS |
| Build | `pnpm build` | PASS |
| Unit Tests | `pnpm test` | PASS (51/51) |

## Files Added

| File | Purpose |
|------|---------|
| `apps/api/src/lib/crypto.ts` | TronUsdtScanner, createCryptoPayment, matchTransactionsToPayments, expirePendingCryptoOrders |
| `apps/api/src/routes/admin/payments.ts` | Admin NEEDS_REVIEW endpoints, scan trigger |
| `apps/api/src/routes/orders.ts` | Added crypto-session + crypto-status endpoints |
| `apps/worker/src/index.ts` | Crypto scanner loop calling `/admin/crypto/scan` |
| `packages/config/src/index.ts` | Added crypto env vars |
| `packages/db/prisma/schema.prisma` | Added NEEDS_REVIEW status, reviewNote, expiresAt, CryptoTransaction table |
| `docs/product/10_CRYPTO_TRC20_PAYMENTS.md` | Integration guide |
| `docs/product/11_CRYPTO_LIMITATIONS_AND_PRODUCTION_UPGRADE.md` | Limitations and upgrade path |

## Files Changed

| File | Change |
|------|--------|
| `apps/bot/src/index.ts` | Wired PAY_CRYPTO flow with address/amount/expiry display, PAY_CHK crypto status check |
| `apps/bot/src/messages.ts` | Added PAYMENT_CRYPTO_NETWORK_NOTE |
| `.env.example` | Added crypto env vars |

## Architecture

```
┌──────────────────┐     ┌──────────────────────────────────────────────────┐
│   Telegram Bot   │     │              Fastify API (port 8100)            │
│                  │     │                                                   │
│ PAY_CRYPTO ──────┼────►│ POST /orders/:id/crypto-session → Payment(PENDING)│
│                  │     │ GET /orders/:id/crypto-status                    │
│ PAY_CHK ─────────┼────►│ Returns CONFIRMED / NEEDS_REVIEW / PENDING        │
└──────────────────┘     └───────────────────────┬──────────────────────────┘
                                                │
                    ┌──────────────────────────▼──────────────────────────┐
                    │  Worker (periodic scan every N seconds)              │
                    │                                                    │
                    │  POST /admin/crypto/scan                             │
                    │    → scanWalletTransactions() via TronGrid API     │
                    │    → matchTransactionsToPayments()                  │
                    │    → expirePendingCryptoOrders()                    │
                    └─────────────────────────────────────────────────────┘
```

## Matching Logic

```
For each unmatched TRC20 USDT tx:
  Find pending payments where:
    - destinationAddress matches tx.to
    - expiresAt > now
    - order.createdAt < tx.timestamp
    - amount matches (within 0.01)

  If matches == 1 AND confirmations >= min:
    → CONFIRMED, mark paid, enqueue delivery

  If matches >= 2:
    → All marked NEEDS_REVIEW (ambiguous)

  If matches == 1 AND confirmations < min:
    → Skip (not enough confirmations)
```

## Security Considerations

- **Single shared address** means ambiguous matches are possible — mitigated with NEEDS_REVIEW
- **No tx hash reuse** — already-matched transactions are skipped
- **Expiry prevents** old txs matching new orders
- **Amount tolerance** is tight (0.01) to prevent cross-order matching
- **Admin approval** for ambiguous matches with AuditLog

## Known Limitations

- Shared wallet = can't auto-resolve same-amount simultaneous payments
- Need to check the NEEDS_REVIEW queue periodically
- No real-time notification when payment is confirmed (relies on polling)
- TronGrid free tier has rate limits

## Next Recommended Steps

1. Integrate CoinGate/NowPayments for automatic address-per-order
2. Add real-time notification via Telegram bot when status changes
3. Add admin dashboard widget showing NEEDS_REVIEW queue count
4. Consider HD wallet if per-order addresses become necessary