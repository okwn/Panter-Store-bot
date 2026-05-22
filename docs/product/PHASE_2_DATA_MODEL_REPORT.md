# Phase 2 — Data Model & Domain Services Report

**Date:** 2026-05-22
**Project:** Para Panteri Mağaza Bot

---

## Summary

Full Prisma schema redesign with 11 entities, complete domain services, Zod schemas, and seed script. Core packages (`shared`, `config`, `db`) typecheck and build cleanly.

---

## Prisma Schema — 11 Entities

| Model | Key Fields |
|-------|-----------|
| `AdminUser` | id, telegramUserId, displayName, role (OWNER/ADMIN/STAFF), isActive |
| `Customer` | id, telegramUserId, firstName, lastName, languageCode |
| `Product` | id, slug, title, priceAmount, currency, status (DRAFT/ACTIVE/PAUSED/ARCHIVED), deliveryType (SINGLE_TEXT/FILE_DELIVERY/STOCK_POOL), isFeatured, sortOrder |
| `ProductDeliveryConfig` | id, productId (1:1), singleTextContent, fileTelegramFileId, fileName, deliveryMessageTemplate |
| `StockItem` | id, productId, content, status (AVAILABLE/RESERVED/DELIVERED/DISABLED), reservedOrderId, deliveredOrderId |
| `Order` | id, publicOrderNo (unique PP-XXXX), customerId, status (CREATED/PENDING_PAYMENT/PAID/DELIVERED/...), paymentMethod (STRIPE/CRYPTO_TRC20), deliveryStatus |
| `Payment` | id, orderId, provider, expectedAmount, paidAmount, network, destinationAddress, transactionHash, status |
| `DeliveryLog` | id, orderId, productId, customerId, status (SUCCESS/FAILED), telegramMessageId |
| `TelegramGroup` | id, chatId (unique), title, isActive |
| `AdCampaign` | id, groupId, productId, mode (FEATURED_PRODUCTS/SINGLE_PRODUCT/CUSTOM), intervalMinutes, messageTemplate, imageMode |
| `AuditLog` | id, actorAdminId, action, entityType, entityId, metadata (JSON) |

---

## Domain Services

| Service | File | Transactions |
|---------|------|-------------|
| `ProductService` | `services/product.service.ts` | None needed |
| `StockService` | `services/stock.service.ts` | `addStockItems`, `reserveStockItemForOrder` use `$transaction` |
| `OrderService` | `services/order.service.ts` | `createOrder` uses `$transaction` |
| `AdCampaignService` | `services/ad-campaign.service.ts` | None needed |
| `AuditLogService` | `services/audit-log.service.ts` | None needed |
| `PaymentService` | Interface only (Phase 3) | — |
| `DeliveryService` | Interface only (Phase 3) | — |

---

## Shared Schemas

All Zod schemas exported from `packages/shared/src/schemas.ts`:
- AdminUser, Customer, Product, DeliveryConfig, StockItem, Order, Payment, AdCampaign, AuditLog
- All enums: AdminRole, ProductStatus, DeliveryType, Currency, StockStatus, OrderStatus, DeliveryStatus, PaymentProvider, PaymentStatus, AdMode, AdImageMode

---

## Seed Script

- Owner admin created from `OWNER_TELEGRAM_ID` env var
- 3 sample products:
  1. Premium Hesap (SINGLE_TEXT, $9.99)
  2. Steam Cüzdan Kodu (FILE_DELIVERY, 100 TRY)
  3. Spotify Premium (STOCK_POOL, $24.99) with 5 demo keys

---

## Validation Results

| Package | `pnpm typecheck` | `pnpm build` |
|---------|-----------------|--------------|
| `@parapanteri/shared` | ✅ PASS | ✅ PASS |
| `@parapanteri/config` | ✅ PASS | ✅ PASS |
| `@parapanteri/db` | ✅ PASS | ✅ PASS |
| `@parapanteri/api` | ✅ PASS | ✅ PASS |
| `@parapanteri/worker` | ✅ PASS | ✅ PASS |
| `@parapanteri/admin-web` | ✅ PASS | ✅ PASS |
| `@parapanteri/bot` | ⚠️ Phase 1 bot uses old schema (expected — Phase 3 will update) | ✅ PASS |

---

## Known Issues

- Bot (`apps/bot`) has compile errors because it was built for Phase 1 schema (old `User` model, `orderStatus`, `priceCurrency` fields). These will be fixed in Phase 3 when bot is updated to use new Customer/Order models.
- No unit/integration tests yet (Phase 3 or test phase)
- No Stripe/crypto implementation (Phase 3)

---

## Next Steps (Phase 3)

1. Update bot to use new `Customer` model instead of `User`
2. Implement API routes for all new entities
3. Add `PaymentService` + `DeliveryService` interfaces with Stripe/stub implementations
4. Add unit tests for `StockService.reserveStockItemForOrder` (idempotency), `OrderService.createOrder`
5. Run `pnpm db:migrate` to apply schema to PostgreSQL