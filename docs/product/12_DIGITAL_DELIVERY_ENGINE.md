# Digital Delivery Engine

## Overview

Automatic delivery of digital products after payment confirmation. Delivery is idempotent — a paid order cannot receive duplicate deliveries.

## Delivery Flow

```
Payment confirmed (Stripe webhook / Crypto scan)
  → BullMQ: delivery queue, job: { orderId }
  → Worker picks up job
  → Worker calls POST /api/v1/admin/delivery/:orderId/execute
  → DeliveryService.deliverOrder(orderId)
    → Validates PAID status + not already delivered
    → Routes by deliveryType
    → Sends Telegram message to customer
    → Updates order.deliveryStatus = DELIVERED
    → Creates DeliveryLog
```

## Delivery Types

### SINGLE_TEXT
- Reads `singleTextContent` from `ProductDeliveryConfig`
- Uses optional `deliveryMessageTemplate` with `{{productTitle}}`, `{{orderNo}}`, `{{deliveryContent}}`
- Sends HTML message via Telegram Bot API

### FILE_DELIVERY
- Reads `fileTelegramFileId` from `ProductDeliveryConfig`
- **IMPORTANT:** `fileTelegramFileId` is bot-specific. A file uploaded by one bot cannot be sent by another bot using the same file_id. When moving to production, re-upload files with the production bot.
- Sends document via `sendDocument` Bot API
- **Cannot be activated** without a valid `fileTelegramFileId` set in the product's delivery config

### STOCK_POOL
- Atomically reserves one `AVAILABLE` StockItem using `$transaction`
- Decrypts content if encrypted (via `STOCK_SECRET_KEY`)
- Sends content to customer via Telegram
- Marks StockItem `DELIVERED` on success, keeps `RESERVED` on failure (retryable)
- On retry, **reuses the previously reserved item** for the same order (never reserves a second item)
- On order cancellation before delivery: releases reserved item only if not yet DELIVERED

## Delivery Status State Machine

```
NOT_READY ──► READY
READY ──────► PROCESSING (auto, when worker picks up job)
READY ──────► FAILED (if Telegram send fails)
PROCESSING ─► DELIVERED (terminal, on success)
PROCESSING ─► FAILED (if Telegram send fails, under max retries)
PROCESSING ─► NEEDS_MANUAL_REVIEW (if max retries exceeded)
FAILED ─────► READY (on retry)
```

### Status Definitions

| Status | Description |
|--------|-------------|
| `NOT_READY` | Order created, not yet paid |
| `READY` | Order paid, ready for delivery processing |
| `PROCESSING` | Worker is actively attempting delivery |
| `DELIVERED` | Terminal: delivery completed successfully |
| `FAILED` | Telegram send failed; can be retried |
| `NEEDS_MANUAL_REVIEW` | Max retries exceeded; admin must intervene |

### State Transition Rules

- Only `PAID` orders can transition to `READY` or `PROCESSING`
- `DELIVERED` is terminal — only an OWNER can override
- `NEEDS_MANUAL_REVIEW` blocks automatic retry — admin must resolve first
- `FAILED` can be retried up to `MAX_DELIVERY_RETRIES` (5) times

## Retry Policy

### BullMQ Configuration

```typescript
{
  attempts: 5,
  backoff: { type: 'exponential', delay: 5000 }, // 5s, 10s, 20s, 40s, 80s
  removeOnComplete: true,
  removeOnFail: { count: 100 }, // keep last 100 failed for debugging
}
```

### Max Retry Limits

- BullMQ job-level retries: 5 (per job attempt)
- Order-level manual retries: 5 (tracked in `order.deliveryRetryCount`)
- After `deliveryRetryCount >= 5`, order transitions to `NEEDS_MANUAL_REVIEW`

## Security

- Stock content encrypted at rest using AES-256-GCM + PBKDF2
- Decryption only happens in memory at delivery time
- Delivery logs **redact sensitive content** from error messages:
  - API keys, tokens, bearer tokens → `[REDACTED]`
  - Stock content in delivery messages → first/last 3 chars only
  - Full content shown only in Telegram message to customer (not in logs)
- `STOCK_SECRET_KEY` env var enables encryption; without it, content stored plaintext
- Telegram `file_id`s are bot-specific — do not copy from test bot to production

## Error Handling

### Telegram Send Failure
- Order `status` stays `PAID` (not failed/cancelled)
- Order `deliveryStatus` → `FAILED` or `NEEDS_MANUAL_REVIEW` (if max retries hit)
- Stock item stays `RESERVED` (STOCK_POOL only) — **not marked DELIVERED**
- DeliveryLog records redacted error
- Admin notification sent if `ADMIN_TELEGRAM_IDS` is configured

### Admin Notification Format

```
⚠️ [Delivery Alert]
Order PP-ABC123 delivery failed permanently. Needs manual review.
Error: Telegram API 429: [REDACTED]
```

## API

| Method | Path | Description |
|--------|------|-------------|
| POST | `/admin/delivery/:orderId/execute` | Execute delivery |
| POST | `/admin/delivery/:orderId/retry` | Retry failed delivery |
| GET | `/admin/orders/:id` | Order detail with delivery logs |

## Database

### Order Fields
```
id | public_order_no | status | delivery_status | delivery_retry_count
```

### DeliveryLog Fields
```
orderId | productId | customerId | deliveryType | status | message | retry_count | last_error | telegram_message_id | created_at
```