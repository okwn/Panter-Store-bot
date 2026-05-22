# Group Ad Automation

## Overview

Automatic Telegram group advertising with campaign management, scheduling, and delivery logging.

## Architecture

```
Scheduler Loop (worker, every 60s)
  → GET /admin/ads/campaigns/due
  → BullMQ AD_POST queue for each due campaign

BullMQ AD_POST Worker
  → POST /admin/ads/campaigns/:id/execute
    → executeCampaign()
      → Check duplicate lock (last 60s)
      → Resolve product (SINGLE_PRODUCT | FEATURED_PRODUCTS)
      → sendTelegramMessage/SendPhoto/SendDocument
      → logAdDelivery()
      → Update lastRunAt, nextRunAt
```

## Campaign Modes

### SINGLE_PRODUCT
Always advertises the same product selected at campaign creation.

### FEATURED_PRODUCTS
Rotates through active featured products in round-robin (using `lastFeaturedIndex`).

### CUSTOM
Custom message template with optional product deep-link button.

## Template Variables

| Variable | Description |
|----------|-------------|
| `{{storeName}}` | STORE_NAME from env |
| `{{productTitle}}` | Product title |
| `{{shortDescription}}` | Product short description |
| `{{price}}` | Formatted price |
| `{{currency}}` | Currency code |
| `{{stockStatus}}` | "Stokta var" or "Tükendi" |
| `{{buyButtonText}}` | Button text from campaign |

## Buy Button

Inline keyboard button with deep link:
```
https://t.me/<BOT_USERNAME>?start=product_<productId>
```

Default button text: "Hemen Satın Al"

## Image Modes

- `PRODUCT_IMAGE`: Use product's `imageFileId` or `imageUrl`
- `CUSTOM_IMAGE`: Use campaign's `customImageFileId`
- `NONE`: Text only

## Rate Limiting

Minimum interval: 30 minutes (enforced server-side via `MIN_AD_INTERVAL_MINUTES`)
Duplicate lock: 60 second window prevents double-send

## Database

### AdCampaign
- `mode`: FEATURED_PRODUCTS | SINGLE_PRODUCT | CUSTOM
- `intervalMinutes`: Must be >= MIN_AD_INTERVAL_MINUTES
- `lastFeaturedIndex`: Round-robin pointer for FEATURED_PRODUCTS
- `nextRunAt`: Calculated after each delivery

### AdDeliveryLog
- Logs every send attempt (SUCCESS or FAILED)
- Includes `telegramMessageId` for reference

## Group Detection

Bot's `my_chat_member` update handler:
- **Added**: Upserts TelegramGroup, notifies admins
- **Removed**: Marks group inactive

## API

| Method | Path | Description |
|--------|------|-------------|
| GET | `/admin/ads/campaigns` | List campaigns |
| POST | `/admin/ads/campaigns` | Create campaign |
| GET | `/admin/ads/campaigns/due` | Get due campaigns |
| POST | `/admin/ads/campaigns/:id/execute` | Execute single campaign |
| POST | `/admin/ads/campaigns/:id/toggle` | Pause/resume |
| POST | `/admin/ads/campaigns/:id/test` | Test send |
| POST | `/admin/ads/preview` | Preview rendered ad |
| GET | `/admin/ads/logs` | Delivery logs |
| GET | `/admin/ads/groups` | List groups |
| POST | `/admin/ads/groups` | Add group |
| PATCH | `/admin/ads/groups/:id` | Update group |