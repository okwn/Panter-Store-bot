# Telegram Admin UX Specification

## Overview

Admin management flows for Telegram - owners/admins can manage products, stock, ads, and orders directly from Telegram.

## Architecture

### File Structure

```
apps/bot/src/
├── index.ts              # Main bot (customer + admin combined)
├── messages.ts           # Customer Turkish messages
├── callback-data.ts      # Customer callback utilities
├── admin/
│   ├── messages.ts       # Admin Turkish messages
│   ├── callback-data.ts  # Admin callback utilities
│   ├── auth.ts          # Admin authorization middleware
│   ├── session.ts        # Redis session management
│   └── audit.ts          # Audit logging functions
```

## Admin Authorization

### Levels
- **OWNER**: `OWNER_TELEGRAM_ID` from env - full access
- **ADMIN**: Users in `ADMIN_TELEGRAM_IDS` env or database
- **STAFF**: Database-only admins with limited access

### Middleware
```typescript
async function requireAdmin(ctx): Promise<boolean>
```
- Checks `OWNER_TELEGRAM_ID` first
- Falls back to `ADMIN_TELEGRAM_IDS` list
- Falls back to database admin lookup

### Denied Access
Non-admins see: `⛔ Bu işlem için admin yetkisi gereklidir.`

## Dashboard (`/admin`)

```
🐆 Para Panteri Admin Paneli

[📦 Ürünler] [🆕 Yeni Ürün]
[🧾 Siparişler]
[🔑 Stok Yönetimi]
[📢 Reklam Kampanyaları] [👥 Gruplar]
[⚙️ Ayarlar]
```

## Product Management

### List Products
- Filter by: All / Active / Draft / Archived
- Each product shows status badge
- Click to view detail

### Product Detail
- Title, price, description
- Delivery type badge
- Featured status
- Actions: Edit, Activate, Archive

### Create Product (Step-by-step)
1. Title
2. Short description
3. Full description (optional)
4. Price amount
5. Currency (USD/TRY/USDT)
6. Delivery type (Anında Dijital / Dosya / Stoklu Kod)
7. Delivery content
8. Save as Draft or Activate

### Edit/Archive
- Products are archived (soft delete), not hard deleted
- Archive sets status to `ARCHIVED`

## Stock Management

### List STOCK_POOL Products
Only products with `deliveryType: STOCK_POOL` are shown.

### Stock View
Shows counts:
- 🟢 Available
- 🟡 Reserved
- 🔵 Delivered
- ⚫ Disabled

### Add Stock
- **Single**: Enter one code
- **Bulk**: Paste codes (one per line)

### Duplicate Prevention
Codes are checked for duplicates before insertion.

## Order Management

### List Orders
Filter by: All / Pending / Paid / Delivered

### Order Detail
Shows:
- Order number
- Product
- Status
- Payment method (Stripe/Crypto)
- Date
- Total amount
- Delivery status

### Actions
- **Mark Paid** (ADMIN/OWNER only)
- **Retry Delivery** (PAID orders)
- **Cancel** (PENDING_PAYMENT only)

## Group Management

### List Groups
Shows: active/inactive status, title, campaign count

### Activate/Deactivate
Toggles `isActive` flag.

## Ad Campaign Management

### Create Campaign (Step-by-step)
1. Select group
2. Mode (Featured/Single/Custom)
3. Product (if single mode)
4. Interval (minutes)
5. Message template
6. Button text
7. Image mode
8. Save as Draft or Activate

### Modes
- `FEATURED_PRODUCTS`: Shows featured products
- `SINGLE_PRODUCT`: Shows specific product
- `CUSTOM`: Uses custom message template

## Session Management

### Redis Storage
Admin session state stored in Redis with 30-minute TTL.

### Session Steps
```typescript
PRODUCT_CREATE_STEPS = {
  TITLE: 'product_create_title',
  SHORT_DESC: 'product_create_short_desc',
  FULL_DESC: 'product_create_full_desc',
  PRICE: 'product_create_price',
  CURRENCY: 'product_create_currency',
  DELIVERY_TYPE: 'product_create_delivery_type',
  DELIVERY_CONFIG: 'product_create_delivery_config',
  SAVE: 'product_create_save',
}
```

### Cancel Command
`/iptal` cancels any admin session and returns to admin home.

## Audit Logging

Every admin action creates an AuditLog record:

| Action | Entity |
|--------|--------|
| PRODUCT_CREATED | Product |
| PRODUCT_ACTIVATED | Product |
| PRODUCT_ARCHIVED | Product |
| STOCK_ADDED | Stock |
| STOCK_BULK_ADDED | Stock |
| ORDER_MARKED_PAID | Order |
| ORDER_DELIVERY_RETRIED | Order |
| ORDER_CANCELLED | Order |
| GROUP_ACTIVATED | Group |
| GROUP_DEACTIVATED | Group |
| AD_CAMPAIGN_CREATED | AdCampaign |
| AD_CAMPAIGN_ACTIVATED | AdCampaign |

## Safety

- **Soft Delete**: Products are archived, not deleted
- **No Order Deletion**: Completed orders cannot be deleted
- **Confirmation**: Destructive actions show confirmation
- **Stock Protection**: Delivered stock cannot be modified

## Environment Variables

| Variable | Description |
|----------|-------------|
| `OWNER_TELEGRAM_ID` | Owner user ID (always admin) |
| `ADMIN_TELEGRAM_IDS` | Additional admin IDs (comma-separated) |
| `STORE_DISPLAY_NAME` | Store name for settings |
| `SUPPORT_CONTACT_URL` | Support contact URL |

## Testing

```bash
pnpm typecheck  # All packages
pnpm test       # Unit tests
pnpm build      # Build all packages
```