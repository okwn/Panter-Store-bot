# Phase 9: Group Ad Automation — Implementation Report

## Summary

Implemented complete Telegram group advertising system with campaign management, BullMQ scheduling, group auto-detection, and admin web UI.

## Validation Results

| Test | Command | Result |
|------|---------|--------|
| TypeCheck | `pnpm typecheck` | PASS |
| Unit Tests | `pnpm test` | PASS (52 API + 36 bot) |
| Build | `pnpm build` | PASS |

## Files Added

| File | Purpose |
|------|---------|
| `apps/api/src/lib/ad-campaign.ts` | Campaign execution: renderTemplate, executeCampaign, sendAdToGroup, logAdDelivery |
| `apps/api/src/routes/admin/ads.ts` | Ad API routes: campaigns CRUD, groups CRUD, logs, preview, execute, due |
| `apps/api/src/__tests__/ad-campaign.test.ts` | 13 tests: template, rotation, lock, intervals |
| `apps/admin-web/src/pages/AdLogsPage.tsx` | Ad delivery log viewer with filters |
| `docs/product/13_GROUP_AD_AUTOMATION.md` | Integration guide |

## Files Changed

| File | Change |
|------|--------|
| `packages/db/prisma/schema.prisma` | Added AdDeliveryLog model, lastFeaturedIndex on AdCampaign |
| `packages/db/src/index.ts` | Exported AdDeliveryLog, AdDeliveryStatus |
| `packages/shared/src/constants.ts` | Added DEFAULT_AD_TEMPLATE, DEFAULT_BUY_BUTTON_TEXT, MIN_AD_INTERVAL_MINUTES |
| `packages/config/src/index.ts` | Added BOT_USERNAME, STORE_NAME, MIN_AD_INTERVAL_MINUTES |
| `apps/api/src/index.ts` | Registered adminAdRoutes |
| `apps/api/src/routes/admin/orders.ts` | Added delivery queue integration for retry |
| `apps/worker/src/index.ts` | AdPostWorker calls execute API, AdScheduler loop |
| `apps/bot/src/index.ts` | my_chat_member handler for group add/remove detection |
| `apps/admin-web/src/App.tsx` | Added /ad-logs route |
| `apps/admin-web/src/components/Layout.tsx` | Added "Reklam Logları" nav link |
| `apps/admin-web/src/lib/api.ts` | Added ads.logs(), campaigns.toggle/test/preview |

## Architecture

```
Worker Scheduler (60s loop)
  → GET /admin/ads/campaigns/due
  → BullMQ ad-post queue → AdPostWorker
    → POST /admin/ads/campaigns/:id/execute
      → executeCampaign()
        → Duplicate lock check (60s window)
        → Resolve product (SINGLE_PRODUCT | FEATURED_PRODUCTS)
        → Render ad text + button
        → sendTelegramMessage/SendPhoto/SendDocument
        → logAdDelivery()
        → Update lastRunAt, nextRunAt, lastFeaturedIndex
```

## Key Design Decisions

### Idempotency / Duplicate Lock
- Check for existing AdDeliveryLog within 60 seconds before sending
- Prevents rapid duplicate posts if scheduler runs overlap

### Featured Product Rotation
- `lastFeaturedIndex` cycles through active featured products
- Stored in AdCampaign so rotation state survives restarts
- `advanceFeaturedIndex()` updates atomically after successful send

### Rate Limiting
- Minimum interval enforced server-side (30 min default)
- Admin API validates `intervalMinutes >= MIN_AD_INTERVAL_MINUTES`
- High-frequency campaigns require deliberate override

### Group Auto-Detection
- `my_chat_member` webhook fires when bot is added/removed
- Upserts TelegramGroup on add, marks inactive on remove
- Notifies configured admin Telegram IDs on group join

### Admin Retry Flow
- `POST /admin/orders/:id/retry-delivery` now adds job to BullMQ
- Sets `deliveryStatus: READY`, creates DeliveryLog, queues delivery job
