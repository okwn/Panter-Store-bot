# USDT TRC20 Crypto Payments

## Overview

Accept USDT (TRC20) payments on the TRON network. The system uses a shared wallet address with a background scanner that matches incoming transactions to orders.

## Flow

```
Customer selects "Kripto ile Öde"
  → API creates Payment record (status: PENDING, expiresAt: now + 60min)
  → Bot shows:
      - Wallet address (CRYPTO_TRC20_USDT_ADDRESS)
      - Expected amount in USDT
      - Expiry countdown
      - Warning: "Only USDT TRC20"
  → Customer sends USDT to the wallet
  → Worker scans wallet every CRYPTO_SCAN_INTERVAL_SECONDS
  → On matching transfer found:
      - If unique match + enough confirmations → CONFIRMED, enqueue delivery
      - If ambiguous (multiple pending orders match) → NEEDS_REVIEW
  → Customer clicks "Ödemeyi Kontrol Et" → sees confirmed status
```

## Configuration

```env
CRYPTO_TRC20_USDT_ADDRESS=TX...        # Your TRON wallet address
TRON_API_BASE_URL=https://api.trongrid.io  # TronGrid API
TRON_API_KEY=...                        # Optional, for higher rate limits
CRYPTO_MIN_CONFIRMATIONS=19             # Blocks before marking confirmed
CRYPTO_PAYMENT_EXPIRY_MINUTES=60       # Order expiry time
CRYPTO_SCAN_INTERVAL_SECONDS=30         # Scan frequency
```

## Matching Rules

A transaction is matched when ALL of these are true:
1. Token is USDT on TRC20 (contract `TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t`)
2. `toAddress` equals `CRYPTO_TRC20_USDT_ADDRESS`
3. Transaction timestamp is after order creation
4. Transaction is not already matched to another payment
5. Amount >= expected amount (within 0.01 tolerance)

If multiple pending orders match the same transaction, all are marked `NEEDS_REVIEW`.

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/v1/orders/:id/crypto-session` | Create crypto payment, returns address + amount |
| GET | `/api/v1/orders/:id/crypto-status` | Check payment status |
| GET | `/admin/payments/needs-review` | List NEEDS_REVIEW payments |
| POST | `/admin/payments/:id/approve` | Admin approves manual match |
| POST | `/admin/payments/:id/reject` | Admin rejects payment |
| GET | `/admin/payments/transactions` | List recent transactions |
| POST | `/admin/crypto/scan` | Trigger wallet scan (worker use) |

## Database

### Payment (CRYPTO_TRC20)
- `status`: PENDING → CONFIRMED | NEEDS_REVIEW | EXPIRED | FAILED
- `expiresAt`: Order deadline
- `transactionHash`: Set when match found

### CryptoTransaction
```
txHash (unique) | fromAddress | toAddress | amount | timestamp | confirmations | matchedPaymentId
```
