# Data Model — Phase 2

## Entity Relationship Diagram

```
AdminUser (1)──(N) Product
AdminUser (1)──(N) TelegramGroup
AdminUser (1)──(N) AuditLog

Customer (1)──(N) Order

Product (1)──(1) ProductDeliveryConfig
Product (1)──(N) StockItem
Product (1)──(N) Order
Product (1)──(N) AdCampaign

Order (1)──(N) Payment
Order (1)──(N) DeliveryLog

TelegramGroup (1)──(N) AdCampaign

StockItem (N)──(1) Order (reservedOrderId)
StockItem (N)──(1) Order (deliveredOrderId)
```

## Entities

### AdminUser
| Field | Type | Notes |
|-------|------|-------|
| id | UUID | PK |
| telegramUserId | String | Unique, Telegram user ID |
| username | String? | Telegram username |
| displayName | String | Admin display name |
| role | Enum | OWNER, ADMIN, STAFF |
| isActive | Boolean | Default true |
| createdAt | DateTime | |
| updatedAt | DateTime | |

### Customer
| Field | Type | Notes |
|-------|------|-------|
| id | UUID | PK |
| telegramUserId | String | Unique |
| username | String? | |
| firstName | String | |
| lastName | String? | |
| languageCode | String? | e.g. "tr", "en" |
| createdAt | DateTime | |
| updatedAt | DateTime | |

### Product
| Field | Type | Notes |
|-------|------|-------|
| id | UUID | PK |
| title | String | |
| slug | String | Unique, URL-safe |
| shortDescription | String | Max 500 chars |
| fullDescription | String? | Max 10000 chars |
| priceAmount | Decimal(12,2) | |
| currency | Enum | USD, EUR, TRY, USDT |
| imageFileId | String? | Telegram file_id |
| imageUrl | String? | External URL |
| status | Enum | DRAFT, ACTIVE, PAUSED, ARCHIVED |
| isFeatured | Boolean | Default false |
| deliveryType | Enum | SINGLE_TEXT, FILE_DELIVERY, STOCK_POOL |
| sortOrder | Int | For ordering |
| createdByAdminId | UUID? | FK → AdminUser |
| createdAt | DateTime | |
| updatedAt | DateTime | |

### ProductDeliveryConfig
| Field | Type | Notes |
|-------|------|-------|
| id | UUID | PK |
| productId | UUID | Unique FK → Product |
| singleTextContent | String? | For SINGLE_TEXT type |
| fileTelegramFileId | String? | For FILE_DELIVERY |
| fileName | String? | Original filename |
| fileMimeType | String? | e.g. text/plain |
| deliveryMessageTemplate | String? | Template with {CODE} placeholder |
| createdAt | DateTime | |
| updatedAt | DateTime | |

### StockItem
| Field | Type | Notes |
|-------|------|-------|
| id | UUID | PK |
| productId | UUID | FK → Product |
| content | String | Encrypted/stored code or key |
| status | Enum | AVAILABLE, RESERVED, DELIVERED, DISABLED |
| reservedOrderId | UUID? | FK → Order (when RESERVED) |
| deliveredOrderId | UUID? | FK → Order (when DELIVERED) |
| reservedAt | DateTime? | When reserved |
| deliveredAt | DateTime? | When delivered |
| createdAt | DateTime | |
| updatedAt | DateTime | |

**Constraint:** unique (productId, content)

### Order
| Field | Type | Notes |
|-------|------|-------|
| id | UUID | PK |
| publicOrderNo | String | Unique, human-readable (PP-XXXX) |
| customerId | UUID | FK → Customer |
| productId | UUID | FK → Product |
| quantity | Int | Default 1 |
| totalAmount | Decimal(12,2) | |
| currency | Enum | USD, EUR, TRY, USDT |
| status | Enum | CREATED, PENDING_PAYMENT, PAID, DELIVERED, FAILED, EXPIRED, REFUNDED, CANCELLED |
| paymentMethod | Enum? | STRIPE, CRYPTO_TRC20 |
| deliveryStatus | Enum | NOT_READY, READY, DELIVERED, FAILED |
| expiresAt | DateTime? | For payment timeout |
| createdAt | DateTime | |
| updatedAt | DateTime | |

### Payment
| Field | Type | Notes |
|-------|------|-------|
| id | UUID | PK |
| orderId | UUID | FK → Order |
| provider | Enum | STRIPE, CRYPTO_TRC20 |
| providerPaymentId | String? | Provider's transaction ID |
| expectedAmount | Decimal(12,2) | Amount expected |
| paidAmount | Decimal(12,2)? | Amount actually paid |
| currency | Enum | USD, EUR, TRY, USDT |
| network | String? | e.g. "TRC20" |
| destinationAddress | String? | Crypto address used |
| transactionHash | String? | Blockchain tx hash |
| status | Enum | PENDING, CONFIRMED, FAILED, EXPIRED, REFUNDED |
| rawPayload | JSON? | Full provider response |
| createdAt | DateTime | |
| updatedAt | DateTime | |

### DeliveryLog
| Field | Type | Notes |
|-------|------|-------|
| id | UUID | PK |
| orderId | UUID | FK → Order |
| productId | UUID | FK → Product |
| customerId | UUID | FK → Customer |
| deliveryType | Enum | SINGLE_TEXT, FILE_DELIVERY, STOCK_POOL |
| status | Enum | SUCCESS, FAILED |
| message | String | Log message |
| telegramMessageId | String? | Sent message ID |
| createdAt | DateTime | |

### TelegramGroup
| Field | Type | Notes |
|-------|------|-------|
| id | UUID | PK |
| chatId | String | Unique, Telegram chat ID |
| title | String | Group title |
| username | String? | |
| addedByAdminId | UUID? | FK → AdminUser |
| isActive | Boolean | Default true |
| createdAt | DateTime | |
| updatedAt | DateTime | |

### AdCampaign
| Field | Type | Notes |
|-------|------|-------|
| id | UUID | PK |
| name | String | Campaign name |
| groupId | UUID | FK → TelegramGroup |
| productId | UUID? | FK → Product (for SINGLE_PRODUCT mode) |
| mode | Enum | FEATURED_PRODUCTS, SINGLE_PRODUCT, CUSTOM |
| isActive | Boolean | Default true |
| intervalMinutes | Int | |
| messageTemplate | String | With {title}, {price} placeholders |
| buttonText | String | |
| imageMode | Enum | PRODUCT_IMAGE, CUSTOM_IMAGE, NONE |
| customImageFileId | String? | |
| lastRunAt | DateTime? | |
| nextRunAt | DateTime? | |
| createdAt | DateTime | |
| updatedAt | DateTime | |

### AuditLog
| Field | Type | Notes |
|-------|------|-------|
| id | UUID | PK |
| actorAdminId | UUID? | FK → AdminUser |
| action | String | e.g. PRODUCT_CREATED |
| entityType | String | e.g. "Product" |
| entityId | String | UUID of affected entity |
| metadata | JSON? | Extra context |
| createdAt | DateTime | |

## Indexes

- `Product`: (status, isFeatured, sortOrder)
- `StockItem`: (productId, status), unique (productId, content)
- `Order`: (customerId), (productId), (status), (publicOrderNo)
- `Payment`: (orderId), (providerPaymentId)
- `DeliveryLog`: (orderId)
- `AdCampaign`: (groupId, isActive)
- `AuditLog`: (actorAdminId), (entityType, entityId), (action)