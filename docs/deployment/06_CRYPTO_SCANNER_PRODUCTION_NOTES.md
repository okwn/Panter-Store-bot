# Crypto Scanner Production Notes

> Production considerations for the USDT TRC20 crypto payment scanner.

---

## Overview

The worker service scans the TRON blockchain for incoming USDT TRC20 payments. When a matching payment is detected:
1. Payment is marked as CONFIRMED
2. Order is marked as PAID
3. Delivery job is queued

---

## Configuration Requirements

### Required Variables

```env
# Wallet address to monitor (TRC20 USDT contract)
CRYPTO_TRC20_USDT_ADDRESS=TX...  # TRON Base58 address

# TronGrid API (free tier available)
TRON_API_BASE_URL=https://api.trongrid.io
TRON_API_KEY=your_trongrid_api_key

# Optional
CRYPTO_MIN_CONFIRMATIONS=19      # Default: 19 (~1 min on TRON)
CRYPTO_PAYMENT_EXPIRY_MINUTES=60 # Default: 60
CRYPTO_SCAN_INTERVAL_SECONDS=30  # Default: 30
```

### How It Works

1. Worker makes HTTP request to TronGrid API every `CRYPTO_SCAN_INTERVAL_SECONDS`
2. API returns transactions to/from the wallet address
3. Worker filters for TRC20 USDT transactions (contract: `TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t`)
4. Worker checks if transaction matches any pending crypto order:
   - Same amount (within tolerance)
   - Within expiry window
   - Not already processed
5. On match: marks order PAID, triggers delivery

---

## TronGrid API Rate Limits

### Free Tier

| Endpoint | Limit |
|----------|-------|
| `/v1/accounts/{address}/transactions` | 100 requests/second |
| /v1/transactions | 100 requests/second |

### With API Key

| Endpoint | Limit |
|----------|-------|
| All endpoints | 9,000 requests/second |

**Recommendation:** Always use an API key in production. Free tier is fine for testing.

### Getting an API Key

1. Go to https://trongrid.io
2. Sign up / Login
3. Dashboard → API Key → Create new key
4. Add to `.env.production`:
   ```
   TRON_API_KEY=your_key_here
   ```

---

## Production Considerations

### 1. API Reliability

The worker logs every scan cycle:

```
[CryptoScanner] Scanning wallet...
[CryptoScanner] Scanned: 5, Matched: 1, Expired: 0
```

If TronGrid is down or rate-limited, the scan logs a warning and retries next cycle.

### 2. Duplicate Prevention

The system tracks processed transactions by hash to prevent double-crediting. Each transaction hash is recorded in the database.

### 3. Expiry Handling

Orders with crypto payment method expire after `CRYPTO_PAYMENT_EXPIRY_MINUTES`. Expired orders:
- Release reserved stock
- Are marked CANCELLED

### 4. Confirmation Requirements

`CRYPTO_MIN_CONFIRMATIONS=19` means ~19 blocks must confirm before payment is accepted (~1 minute on TRON). This is a safety margin.

### 5. Amount Matching

The system matches by exact amount. If customer sends wrong amount:
- Overpayment: Not automatically refunded, admin must manually handle
- Underpayment: Not confirmed, customer must send remaining

---

## Monitoring

### Check Worker Logs

```bash
docker logs -f parapanteri_worker 2>&1 | grep CryptoScanner
```

### Check Recent Scans

```bash
docker logs parapanteri_worker 2>&1 | grep -E "Scanned|Matched|Expired"
```

### Manual Trigger Scan

The admin API allows manual trigger of a scan:

```bash
# Via API
curl -X POST http://localhost:8100/api/v1/admin/crypto/scan

# Or in Docker
docker exec parapanteri_api wget -qO- -X POST http://localhost:8100/api/v1/admin/crypto/scan
```

---

## Wallet Requirements

### TRC20 USDT Contract Address

```
TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t
```

This is the official TRC20 USDT contract on TRON mainnet. **Do not use a custom token.**

### Wallet Setup

1. Create a dedicated wallet for receiving payments
2. The private key is NOT needed by the scanner
3. Only the **watch address** (public address) is needed
4. The wallet must have enough TRX for:
   - Transaction fees (bandwidth points)
   - Storage fees (energy)

**Minimum TRX balance:** ~10-50 TRX per month depending on volume.

---

## Known Limitations

### 1. No Automatic Refunds

The system does not automatically refund overpayments. Admin must manually process.

### 2. Single Currency

Only USDT TRC20 is supported. Other TRC20 tokens or TRX payments are not recognized.

### 3. No Lightning/On-Chain Scaling

For very high volume (>1000 tx/day), the TronGrid API rate limits may become an issue. Options:
- Use a paid TronGrid enterprise plan
- Run your own TRON full node
- Use a blockchain indexer service

### 4. Testnet Differences

Testing with TRON testnet requires:
- A separate testnet wallet address
- Testnet TRX from https://www.trongrid.io/shasta/

The scanner only monitors the mainnet address configured.

---

## Security Notes

### 1. Watch-Only Wallet

The system only needs a **watch-only** wallet address. Never put the private key in environment variables.

### 2. API Key Protection

`TRON_API_KEY` should be kept confidential. If leaked, someone could use your quota.

### 3. Transaction Verification

The system verifies transactions are to the correct contract address and have sufficient confirmations before crediting.

---

## Troubleshooting

### Scanner not running

```bash
# Check worker container
docker ps | grep worker

# Check worker logs
docker logs parapanteri_worker 2>&1 | tail -20
```

### "Wallet not configured"

```bash
# Verify CRYPTO_TRC20_USDT_ADDRESS is set
grep CRYPTO_TRC20_USDT_ADDRESS .env.production
```

### "Scan error" or "API returned 429"

- Rate limited by TronGrid
- Wait for next scan cycle (30 seconds by default)
- Consider adding API key

### Payment not detected

1. Check order is using CRYPTO payment method
2. Verify customer sent exact amount
3. Check transaction appears in TronScan: https://tronscan.org
4. Check worker logs for scan results

---

## Related Documentation

- [03_ENVIRONMENT_VARIABLES.md](./03_ENVIRONMENT_VARIABLES.md) - All crypto variables
- [PRODUCTION_CHECKLIST.md](./PRODUCTION_CHECKLIST.md) - Verification steps