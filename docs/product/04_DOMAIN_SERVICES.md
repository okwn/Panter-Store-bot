# Domain Services — Phase 2

## ProductService

```typescript
// packages/db/src/services/product.service.ts
import { PrismaClient, Product } from '@prisma/client';

const prisma = new PrismaClient();

// ── CRUD ──────────────────────────────────────────────────────────────────

createProduct(data: CreateProductInput): Promise<Product>
  → Inserts product with slug, price, currency, deliveryType
  → No transaction needed (single entity)

updateProduct(id: string, data: UpdateProductInput): Promise<Product>
  → Updates only provided fields

// ── Status transitions ────────────────────────────────────────────────────

activateProduct(id): Promise<Product>    → status = 'ACTIVE'
pauseProduct(id): Promise<Product>       → status = 'PAUSED'
archiveProduct(id): Promise<Product>      → status = 'ARCHIVED'

// ── Queries ────────────────────────────────────────────────────────────────

listActiveProducts(): Promise<Product[]>
  → WHERE status = 'ACTIVE'
  → ORDER BY isFeatured DESC, sortOrder ASC, createdAt DESC

listFeaturedProducts(): Promise<Product[]>
  → WHERE status = 'ACTIVE' AND isFeatured = true
  → ORDER BY sortOrder ASC, createdAt DESC

getProductById(id: string): Promise<Product | null>
getProductBySlug(slug: string): Promise<Product | null>
listAllProducts(): Promise<Product[]>
```

## StockService

```typescript
// packages/db/src/services/stock.service.ts

// ── Bulk operations ────────────────────────────────────────────────────────

addStockItems(productId: string, items: {content: string}[]): Promise<StockItem[]>
  → $transaction: insert all items, update product stock count
  → Idempotent: primary key collision → skip (upsert semantics)

countStockByProductId(productId): Promise<{available, reserved, delivered}>

// ── Atomic reservation (key for stock pool delivery) ─────────────────────

reserveStockItemForOrder(productId: string, orderId: string): Promise<StockItem | null>
  → SELECT first AVAILABLE item ORDER BY createdAt ASC FOR UPDATE
  → UPDATE status='RESERVED', reservedOrderId, reservedAt
  → Returns null if no stock available
  → Called inside $transaction by OrderService

markStockDelivered(itemId: string, orderId: string): Promise<StockItem>
  → UPDATE status='DELIVERED', deliveredOrderId, deliveredAt

releaseStockReservation(itemId: string): Promise<StockItem>
  → UPDATE status='AVAILABLE', reservedOrderId=null, reservedAt=null

releaseExpiredReservations(orderId: string): Promise<void>
  → UPDATE many WHERE reservedOrderId=orderId AND status='RESERVED'
  → Called when order expires

getAvailableStockForProduct(productId: string): Promise<StockItem[]>
```

## OrderService

```typescript
// packages/db/src/services/order.service.ts

// ── Order lifecycle ─────────────────────────────────────────────────────────

createOrder(data: {customerId, productId, quantity, paymentMethod}): Promise<Order>
  → $transaction:
    1. Insert order with generated publicOrderNo (PP-XXXXXX format)
    2. Fetch product price, update order.totalAmount
  → Sets deliveryStatus = 'NOT_READY', status = 'CREATED'

setOrderPaymentMethod(orderId, method): Promise<Order>
  → Sets paymentMethod, status = 'PENDING_PAYMENT'

markOrderPaid(orderId): Promise<Order>
  → Sets status = 'PAID', deliveryStatus = 'READY'

markOrderDelivered(orderId): Promise<Order>
  → Sets status = 'DELIVERED', deliveryStatus = 'DELIVERED'

expireOrder(orderId): Promise<Order>
  → Sets status = 'EXPIRED'
  → Calls StockService.releaseExpiredReservations(orderId)

updateDeliveryStatus(orderId, status): Promise<Order>

// ── Queries ────────────────────────────────────────────────────────────────

getOrderById(id): Promise<Order with product, customer>
getOrderByPublicNo(no): Promise<Order>
getOrdersByCustomer(customerId): Promise<Order[]>
```

## AdCampaignService

```typescript
// packages/db/src/services/ad-campaign.service.ts

createAdCampaign(data): Promise<AdCampaign>
getActiveCampaigns(): Promise<AdCampaign with product, group>
updateCampaignLastRun(id): Promise<AdCampaign>
  → Sets lastRunAt = now, nextRunAt = now + intervalMinutes
pauseCampaign(id): Promise<AdCampaign>
resumeCampaign(id): Promise<AdCampaign>
```

## AuditLogService

```typescript
// packages/db/src/services/audit-log.service.ts

logAudit(data: {actorAdminId, action, entityType, entityId, metadata}): Promise<AuditLog>
  → Always writes to DB, never throws
getAuditLogs(entityType?, entityId?): Promise<AuditLog[]>
  → Returns last 100 entries matching filter
```

## PaymentService (interface only — Phase 2)

```typescript
// packages/db/src/services/payment.service.ts (stub)

interface PaymentProvider {
  createPayment(orderId: string, amount: number, currency: string): Promise<PaymentIntent>;
  verifyPayment(paymentId: string): Promise<boolean>;
  refundPayment(paymentId: string): Promise<void>;
}
```

## DeliveryService (interface only — Phase 2)

```typescript
// packages/db/src/services/delivery.service.ts (stub)

interface DeliveryHandler {
  deliverSingleText(orderId: string, content: string, template?: string): Promise<void>;
  deliverFile(orderId: string, fileId: string, fileName: string): Promise<void>;
  deliverStockItem(orderId: string, stockItemId: string): Promise<void>;
}
```

## Transactions

| Operation | Transaction |
|----------|-------------|
| `createOrder` | Full $transaction (order + price fetch) |
| `addStockItems` | Full $transaction (bulk insert + product update) |
| `reserveStockItemForOrder` | Full $transaction (FOR UPDATE lock + update) |
| Other services | No transaction (single-row operations) |