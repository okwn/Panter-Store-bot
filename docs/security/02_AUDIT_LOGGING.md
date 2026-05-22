# Audit Logging

## Logged Actions

### Product
- `PRODUCT_CREATED` — New product added
- `PRODUCT_UPDATED` — Product details changed
- `PRODUCT_ACTIVATED` — Product published/made active
- `PRODUCT_PAUSED` — Product paused
- `PRODUCT_ARCHIVED` — Product archived

### Order
- `ORDER_CREATED` — New order placed
- `ORDER_PAID` — Order paid
- `ORDER_DELIVERED` — Order delivered
- `ORDER_FAILED` — Order failed
- `ORDER_EXPIRED` — Order expired

### Stock
- `STOCK_ADDED` — Stock items imported
- `STOCK_RESERVED` — Item reserved for order
- `STOCK_DELIVERED` — Item delivered to customer
- `STOCK_RELEASED` — Reserved item released

### Admin
- `ADMIN_CREATED` — New admin user added
- `ADMIN_ROLE_CHANGED` — Admin role changed
- `ADMIN_DEACTIVATED` — Admin deactivated

### Ad Campaign
- `AD_CAMPAIGN_CREATED`
- `AD_CAMPAIGN_UPDATED`
- `AD_CAMPAIGN_ACTIVATED` / `AD_CAMPAIGN_PAUSED`

### Payment
- `PAYMENT_APPROVED` — Manual crypto approval
- `PAYMENT_REJECTED` — Manual crypto rejection
- `CRYPTO_PAYMENT_REVIEW`

## Metadata

Each log includes:
- `actorAdminId`: Admin who performed the action (nullable for system actions)
- `entityType`: Type of entity (Product, Order, StockItem, AdminUser, etc.)
- `entityId`: UUID of the affected entity
- `metadata`: JSON object with action-specific details (e.g., old/new values, reason)

## Examples

```typescript
// Product status change
logAudit({
  actorAdminId: admin.id,
  action: 'PRODUCT_ACTIVATED',
  entityType: 'Product',
  entityId: product.id,
  metadata: { previousStatus: 'DRAFT' },
});

// Manual crypto approval
logAudit({
  actorAdminId: admin.id,
  action: 'PAYMENT_APPROVED',
  entityType: 'Payment',
  entityId: payment.id,
  metadata: { reason: 'Confirmed on-chain', transactionHash: '0x...' },
});
```