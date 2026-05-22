# Crypto Limitations and Production Upgrade Path

## MVP Limitations

This implementation uses a **shared wallet address** for all crypto payments. This creates inherent ambiguities:

### The Problem

When multiple customers pay the same amount to the same address at similar times, the system cannot automatically determine which payment belongs to which order. The scanner marks such ambiguous cases as `NEEDS_REVIEW`.

**Scenario:**
1. Customer A orders $50 product, gets shown address + amount
2. Customer B orders $50 product, same amount, same address
3. Both send payment at ~same time
4. Blockchain sees one transaction for $50
5. System cannot know which customer → NEEDS_REVIEW

### Current Mitigations

1. **Expiry deadline** — Each order has a 60-minute window. Transactions are only matched if `tx.timestamp > order.createdAt`.
2. **Exact amount matching** — Within 0.01 tolerance. Different amounts don't conflict.
3. **NEEDS_REVIEW queue** — Admin manually reviews and approves ambiguous matches.
4. **Audit logging** — All manual approvals are logged.

### Manual Review Flow

1. Admin sees payments in `/admin/payments/needs-review`
2. Views transaction hash and amount
3. Contacts customer if needed
4. Clicks "Approve" or "Reject"
5. System marks confirmed/rejected, enqueues delivery or releases stock

## Production Upgrade Options

### Option 1: Per-Order Deposit Addresses (Recommended)

**How it works:** Each order gets a unique deposit address generated from a master seed.

**Benefits:**
- No ambiguity — each payment goes to unique address
- Instant matching — no background scanning needed
- Perfect reconciliation

**Implementation:**
- Use HD wallet (BIP44) with TRON
- Generate unique address per order
- Scan for deposits to each address
- Return address to customer

**Providers:** TRON's TronGrid doesn't support address generation. Consider:
- Trust Wallet / WalletConnect for per-user addresses
- Third-party crypto payment providers (see below)

### Option 2: Crypto Payment Provider (easiest)

Use an existing provider that handles address management, blockchain confirmations, and webhooks:

| Provider | TRC20 Support | Notes |
|----------|---------------|-------|
| **CoinGate** | Yes | Good for EU/US merchants |
| **NowPayments** | Yes | Supports many tokens |
| **TripleA** | Yes | Enterprise grade |
| **Btcpay Server** | Partial | Self-hosted, complex setup |

**Benefits:**
- Handles address generation
- Provides webhook for confirmed payments
- Manages confirmations
- No need for wallet scanning

**Migration path:** Keep current Stripe + crypto provider as fallback.

### Option 3: Payment Processor with TRC20 Support

Consider adding **multiple crypto chains** properly via:
- **Binance Pay** — Good for USDT on multiple chains
- **OKX Pay** — Similar to Binance
- **P2P platforms** — Highest security but operational complexity

## Decision Matrix

| Approach | Setup Complexity | Ambiguity Risk | Operational Overhead | Cost |
|----------|-----------------|----------------|----------------------|------|
| Current MVP (shared address) | Low | High | Manual review | Free |
| HD Wallet (per-order addresses) | High | None | Low | Free |
| Crypto Payment Provider | Medium | None | Very Low | 1-2% fee |
| Self-hosted full node | Very High | None | High | Infrastructure |

## Recommended Next Steps

1. **Short term:** Use current MVP, monitor NEEDS_REVIEW queue volume
2. **Medium term:** Integrate CoinGate or NowPayments for automatic processing
3. **Long term:** Consider HD wallet if volume justifies development effort