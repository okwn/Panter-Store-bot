# Para Panteri Mağaza Bot - Product Overview

## Vision

Para Panteri Mağaza Bot is a Turkish-language Telegram digital commerce platform enabling admins to sell digital products (codes, files, text) with automatic delivery after payment. Customers browse and purchase within Telegram using Stripe cards or USDT TRC20 crypto, with zero manual fulfillment.

**Tagline:** "Dijital ürünleriniz, anında teslim."

---

## Core User Flows

### Customer Flow

1. User finds bot via Telegram search or group link
2. User sends `/start` → registered as customer
3. User browses products via `/products` or inline menu
4. User selects product → sees details (image, description, price)
5. User taps "Buy Now" → selects payment method (Stripe or Crypto)
6. **Stripe:** Redirected to Stripe Checkout → pays → webhook confirms → product delivered
7. **Crypto:** User sends USDT to address → bot monitors blockchain → confirms → delivers
8. Product delivered automatically (code/text/file) in Telegram chat
9. User views order history via `/orders`

### Admin Flow

1. Admin identified by `ADMIN_TELEGRAM_IDS` env var
2. Admin accesses admin web panel (port 4100)
3. Manages products (create, edit, upload image, set price, delivery type)
4. Manages stock (add codes for `stock_pool` products)
5. Configures group ads (select product, group, interval, message template)
6. Views orders, payments, customers, delivery logs

---

## Product Types (Delivery Types)

| Type | Description | Delivery Mechanism |
|------|-------------|-------------------|
| `single_text` | Same content for all buyers | Sends configured text to buyer |
| `file_delivery` | File/document | Sends Telegram document to buyer |
| `stock_pool` | Unique codes/keys | Pops one unsold code from stock and sends |

---

## Payment Methods

| Method | Implementation | Status |
|--------|---------------|--------|
| Stripe Checkout | Web-based card payment | Phase 1 placeholder |
| USDT TRC20 | Crypto transfer to wallet | Phase 1 placeholder |

Payment provider interface is designed to be extensible for adding more providers (e.g., Coinbase Commerce, NOWPayments).

---

## Group Ad Automation

- Admin connects bot to Telegram group(s)
- Admin creates ads: selects product, writes message template with `{title}`, `{price}` placeholders
- Bot periodically posts ad with inline "Buy Now" button
- Schedule: `intervalMinutes` setting per ad

---

## Data Privacy

- Telegram user data stored locally (not shared)
- No third-party analytics
- Payment data handled by Stripe/crypto networks only

---

## Terminology

| Term | Definition |
|------|------------|
| SKU | Unique identifier for a product |
| Stock | Pool of sellable codes for `stock_pool` products |
| Delivery | Automated sending of digital product after payment |
| Ad | Scheduled promotional message in Telegram groups |

---

## Future Considerations (Out of Scope for Phase 1)

- Multi-language support (Turkish only for Phase 1)
- Physical goods
- Subscription products
- Affiliate system
- Refund workflow (manual for Phase 1)
- Email notifications