# Telegram Customer UX Specification

## Overview

The customer-facing bot provides a fast, mobile-friendly shopping experience inside Telegram. It emphasizes simplicity and speed with minimal navigation depth.

## Architecture

### File Structure

```
apps/bot/src/
├── index.ts          # Main bot entry point
├── messages.ts       # Centralized Turkish messages (i18n structure)
├── callback-data.ts  # Callback data format utilities
└── __tests__/
    ├── callback-data.test.ts
    ├── messages.test.ts
    └── formatters.test.ts
```

### Dependencies

- Uses domain services from `@parapanteri/db` (Phase 2)
- Uses env config from `@parapanteri/config`
- Uses `grammy` for Telegram bot framework

## Feature Specifications

### 1. Main Menu (`/start`)

**Welcome message:**
```
🐆 Para Panteri Mağaza Bot'a hoş geldin

Dijital ürünler için güvenli ve hızlı alışveriş
```

**Buttons:**
| Button | Action | Description |
|--------|--------|-------------|
| 🛍 Ürünleri Gör | `p:list` | Browse all active products |
| ⭐ Öne Çıkanlar | `featured` | View featured products |
| 📦 Siparişlerim | `o:list` | View order history |
| 🆘 Destek | `support` | Contact support |

**Behavior:**
- On `/start`, upsert Customer by telegram user id
- Save username, firstName, lastName, languageCode
- Show admin menu only if user is in `ADMIN_TELEGRAM_IDS`

### 2. Product Listing (`p:list`)

**Layout:**
- Show active products with pagination (5 items per page)
- Each item displays: title and price
- Format: `📦 {title} — {price}`

**Navigation:**
- Page indicator: "Sayfa {page} / {total}"
- Forward navigation: `▶️ İleri` button
- Home button: `🏠 Ana Menü`

### 3. Product Detail (`p:{productId}`)

**Content:**
- **Title**: Bold product name
- **Short Description**: Product summary
- **Price**: Formatted with currency (e.g., "9.99 USD")
- **Delivery Type Label**:
  - `SINGLE_TEXT` → "⚡ Anında dijital teslimat"
  - `FILE_DELIVERY` → "📁 Dosya teslimatı"
  - `STOCK_POOL` → "🎫 Stoklu dijital kod"

**Buttons:**
- `💳 Satın Al` → triggers buy flow
- `◀️ Geri` → returns to product list

**Image:** If `imageUrl` is set, display after text (future: use Telegram media).

### 4. Buy Flow (`buy:{productId}`)

**Steps:**
1. User clicks "Satın Al"
2. Create order with `PENDING_PAYMENT` status
3. Show payment method selection

**Payment Method Selection:**
```
🛒 Sipariş Oluşturuldu

Ürün: {product}
Fiyat: {price}

Sipariş No: {orderNo}

Ödeme yöntemi seçin:
```

**Buttons:**
| Button | Action | Description |
|--------|--------|-------------|
| 💳 Kart ile Öde | `pay:s:{orderId}` | Stripe payment |
| 🪙 Kripto ile Öde | `pay:c:{orderId}` | USDT TRC20 payment |
| ◀️ İptal | `home` | Cancel and go home |

### 5. Payment Placeholder Flows

#### Stripe (`pay:s:{orderId}`)

**Behavior:**
1. Update order payment method to `STRIPE`
2. Show placeholder checkout info

**Display:**
```
💳 Kart ile Ödeme

Sipariş No: {orderNo}
Toplam: {amount} {currency}

⏳ Ödeme sistemi henüz bağlanmadı
```

**Button:** `Ödemeyi Kontrol Et` → `pay:chk:{orderId}` (shows pending message)

#### Crypto (`pay:c:{orderId}`)

**Behavior:**
1. Update order payment method to `CRYPTO_TRC20`
2. Show wallet address from `CRYPTO_WALLET_ADDRESS` env

**Display:**
```
🪙 Kripto ile Ödeme (USDT TRC20)

Sipariş No: {orderNo}
Beklenen Tutar: {amount} {currency}

Cüzdan Adresi:
{walletAddress}

USDT TRC20 ağı üzerinden gönderim yapın.

⏳ Ödeme sistemi henüz bağlanmadı
```

**Button:** `Ödemeyi Kontrol Et` → `pay:chk:{orderId}` (shows pending message)

### 6. My Orders (`o:list`)

**Display:**
- Title: "📦 Siparişlerim"
- List last 10 orders
- For each order show:
  - Order number (`PP-XXXXXXXX`)
  - Product title
  - Status (translated)
  - Payment method (Stripe/Crypto)

**Format:**
```
#PP-ABC123 — Test Ürün
   Ödeme Bekliyor • Kart (Stripe)

#PP-XYZ789 — Dijital Kod
   Ödendi • Kripto (USDT)
```

**Buttons:**
- Each order number is clickable → `o:{orderId}`
- Home: `🏠 Ana Menü`

### 7. Order Detail (`o:{orderId}`)

**Display:**
```
Sipariş Detayı

Sipariş No: PP-ABC123
Ürün: Test Ürün
Durum: Ödeme Bekliyor
Ödeme: Kart (Stripe)
Tarih: 22.05.2026
Toplam: 9.99 USD
```

**Buttons:** `🏠 Ana Menü`

### 8. Support (`support`)

**Display:**
- Title: "🆘 Destek"
- Message: "Bir sorununuz mu var? Bize ulaşın:"
- If `SUPPORT_CONTACT_URL` is configured, show clickable link

**Format:**
```
🆘 Destek

Bir sorununuz mu var? Bize ulaşın:

📱 Destek Al (clickable URL)
```

**Button:** `🏠 Ana Menü`

### 9. Featured Products (`featured`)

**Display:**
- Title: "⭐ Öne Çıkanlar"
- Show only products where `isFeatured: true` and `status: ACTIVE`
- Same card format as product list

## Callback Data Format

### Format Structure

```
action:id or action:sub:id
```

### Action Prefixes

| Prefix | Action | Description |
|--------|--------|-------------|
| `p:list` | Product list | Browse products |
| `p` | Product detail | View product (p:productId) |
| `buy` | Buy product | Initiate buy (buy:productId) |
| `pay:s` | Stripe payment | Select stripe (pay:s:orderId) |
| `pay:c` | Crypto payment | Select crypto (pay:c:orderId) |
| `pay:chk` | Check payment | Check payment status |
| `o:list` | Order list | View orders |
| `o` | Order detail | View order (o:orderId) |
| `home` | Home menu | Return to main menu |
| `featured` | Featured products | View featured |
| `support` | Support | Contact support |

### Parser Utilities

Located in `callback-data.ts`:
- `cb(action, id?)` → Build callback string
- `parseCallback(data)` → Parse into {action, ids[]}
- `getAction(data)` → Get action part
- `getId(data)` → Get first ID
- `getId2(data)` → Get second ID (for nested callbacks)

## Error Handling

### User-Facing Errors
- Generic friendly message: "Bir hata oluştu. Lütfen tekrar deneyin."
- Product not found: "Ürün bulunamadı."
- Order not found: "Sipariş bulunamadı."
- Stock empty: "Bu ürün şu anda tükenmiştir."

### Logging
- All errors logged to console with stack trace
- Never expose stack traces to users
- All operations wrapped in try-catch

## Localization Structure

### Messages File (`messages.ts`)

```typescript
export const TR = {
  // General
  BOT_NAME: 'Para Panteri Mağaza',
  ERROR_GENERIC: 'Bir hata oluştu...',

  // Menu
  MENU_PRODUCTS: '🛍 Ürünleri Gör',
  // ...

  // Order Status
  STATUS_CREATED: 'Oluşturuldu',
  STATUS_PENDING_PAYMENT: 'Ödeme Bekliyor',
  // ...
} as const;
```

### Adding New Languages

```typescript
export const EN = { /* English translations */ };

export function t(key: keyof Messages): string {
  // Future: language detection and lookup
  return TR[key] ?? key;
}
```

## Validation Rules

1. **Customer Registration**: Always upsert on `/start`
2. **Product Access**: Only show `ACTIVE` products to customers
3. **Order Access**: Customers can only view their own orders
4. **Admin Detection**: Check `ADMIN_TELEGRAM_IDS` for admin features

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `BOT_TOKEN` | Telegram bot token | Yes |
| `CRYPTO_WALLET_ADDRESS` | USDT TRC20 wallet for crypto payments | No |
| `SUPPORT_CONTACT_URL` | URL for support contact | No |
| `ADMIN_TELEGRAM_IDS` | Comma-separated admin user IDs | Yes |

## Security Considerations

1. Admin-only flows protected by `ADMIN_TELEGRAM_IDS` check
2. Customers can only view their own orders
3. Order payment method selection validates the customer owns the order
4. No sensitive data exposed in error messages

## Testing Strategy

### Unit Tests
- `callback-data.test.ts`: Parser and builder functions
- `messages.test.ts`: Translation and formatting functions
- `formatters.test.ts`: Order and product display formatters

### Coverage
- Callback data parsing: 100%
- Message formatting: 100%
- Order status mapping: 100%