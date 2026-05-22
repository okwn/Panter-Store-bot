# Final System Architecture Map

This document provides a complete technical overview of the Para Panteri store bot system. All services, data flows, schemas, and configurations are documented here.

---

## 1. Service Overview

The system consists of 5 Docker services and 4 application services:

```
+-------------------+     +-------------------+     +------------------+
|   admin-web       |     |       bot         |     |      api         |
|   (Port 4173)     |     |   (Telegram)      |     |   (Port 8100)    |
+-------------------+     +-------------------+     +------------------+
                                                          |
                                                          v
+-------------------+     +-------------------+     +------------------+
|   postgres        |     |      redis        |     |     worker       |
|   (Port 5433)     |     |   (Port 6380)     |     | (Background jobs)|
+-------------------+     +-------------------+     +------------------+
```

### Service Responsibilities

| Service | Container Name | Responsibility |
|---------|---------------|----------------|
| `api` | `parapanteri_api` | REST API server. Handles all HTTP requests: payments, webhooks, admin operations. |
| `bot` | `parapanteri_bot` | Telegram bot. Customer and admin interface via Telegram. |
| `worker` | `parapanteri_worker` | Background job processor. Crypto scanning, order expiry, ad scheduling. |
| `admin-web` | `parapanteri_admin_web` | Admin web panel (React). Dashboard, product management, reports. |
| `postgres` | `parapanteri_postgres` | Primary database. All persistent data. |
| `redis` | `parapanteri_redis` | Cache and job queue backend. BullMQ uses this for job processing. |

---

## 2. Data Flow Diagrams

### 2.1 Customer Purchase Flow

```
Customer (Telegram)
     |
     | /start command
     v
Bot (Telegram Bot)
     |
     | list_products -> api
     v
API (Fastify) --> PrismaClient --> PostgreSQL
     |
     | product_detail
     v
Bot displays product to customer
     |
     | buy_click -> create_order -> api
     v
API --> PostgreSQL (order created, status=PENDING_PAYMENT)
     |
     | [if STRIPE selected]
     | POST /api/v1/orders/{id}/stripe-session
     v
API --> Stripe (create checkout session)
     |
     | checkout URL returned
     v
Bot sends payment link to customer
     |
     | Customer pays on Stripe
     |
     | Stripe webhook -> POST /api/v1/webhooks/stripe
     v
API updates order status -> PAID
     |
     | Queue delivery job -> Redis (BullMQ)
     v
Worker picks up delivery job
     |
     | execute_delivery -> api
     v
API delivers product (Telegram message with content/code)
     |
     | Order status -> DELIVERED
     v
Customer receives product
```

### 2.2 Crypto Payment Flow

```
Customer selects CRYPTO payment
     |
     | POST /api/v1/orders/{id}/crypto-session
     v
API generates destination address (from CRYPTO_TRC20_USDT_ADDRESS + order-specific memo)
     |
     | Address returned to customer
     v
Customer sends USDT to destination address
     |
     | [TRON network confirmation]
     |
     | Worker runs crypto scanner every 30s:
     | GET /api/v1/admin/crypto/scan
     v
API queries TRONGrid API for recent transactions to destination address
     |
     | Match found with correct amount
     v
API creates Payment record (CONFIRMED)
     |
     | Order status -> PAID
     |
     | Trigger delivery
     v
Product delivered to customer
```

### 2.3 Ad Campaign Posting Flow

```
Admin creates AdCampaign in bot or admin-web
     |
     | Target: TelegramGroup
     | Schedule: intervalMinutes
     v
Worker runs ad scheduler every 60s
     |
     | GET /api/v1/admin/ads/campaigns/due
     v
API returns campaigns where nextRunAt <= now
     |
     | Queue ad-post job
     v
Worker executes ad-post job
     |
     | POST /api/v1/admin/ads/campaigns/{id}/execute
     v
API fetches product details
     |
     | Renders message from template
     |
     | Sends via Telegram Bot API to target group
     v
DeliveryLog created (SUCCESS or FAILED)
     |
     | Update campaign.lastRunAt, campaign.nextRunAt
     v
Campaign rescheduled for next interval
```

---

## 3. Database Schema Overview

```
┌─────────────────┐     ┌─────────────────┐
│   AdminUser     │     │    Customer      │
│  (telegram_id)  │     │  (telegram_id)  │
└────────┬────────┘     └────────┬────────┘
         │                      │
         │         ┌────────────┘
         │         │
         v         v
┌────────────────────────────────────┐
│              Order                 │
│  (public_order_no, status, total)  │
└──────────────────┬─────────────────┘
                   │
       ┌───────────┼───────────┐
       │           │           │
       v           v           v
┌──────────┐ ┌──────────┐ ┌──────────┐
│ Product  │ │ Payment  │ │DeliveryLog│
└─────┬────┘ └────┬────┘ └────┬────┘
      │           │
      v           v
┌──────────┐ ┌──────────┐
│StockItem │ │CryptoTx  │
└──────────┘ └──────────┘
```

### Main Tables

| Table | Purpose | Key Columns |
|-------|---------|-------------|
| `admin_users` | Telegram admins who manage the store | `telegram_user_id`, `role` (OWNER/ADMIN/STAFF), `is_active` |
| `customers` | Store customers | `telegram_user_id`, `username`, `first_name` |
| `products` | Store products | `title`, `price_amount`, `currency`, `status`, `delivery_type` |
| `product_delivery_configs` | Delivery settings per product | `single_text_content`, `file_telegram_file_id`, `delivery_message_template` |
| `stock_items` | Stock codes for STOCK_POOL products | `product_id`, `content`, `status` (AVAILABLE/RESERVED/DELIVERED) |
| `orders` | Customer orders | `public_order_no`, `customer_id`, `product_id`, `status`, `payment_method` |
| `payments` | Payment records | `order_id`, `provider` (STRIPE/CRYPTO_TRC20), `status`, `transaction_hash` |
| `delivery_logs` | Delivery audit trail | `order_id`, `product_id`, `status`, `message` |
| `telegram_groups` | Groups where bot is installed | `chat_id`, `title`, `is_active` |
| `ad_campaigns` | Automated ad campaigns | `group_id`, `product_id`, `mode`, `interval_minutes`, `next_run_at` |
| `ad_delivery_logs` | Ad posting audit trail | `campaign_id`, `status`, `telegram_message_id` |
| `crypto_transactions` | Seen crypto transactions (idempotency) | `tx_hash`, `to_address`, `amount`, `matched_payment_id` |
| `payment_webhook_events` | Stripe webhook idempotency | `stripe_event_id`, `event_type` |
| `audit_logs` | Admin action audit trail | `actor_admin_id`, `action`, `entity_type`, `entity_id` |

### Relationships

- `Order` belongs to `Customer` and `Product`
- `Payment` belongs to `Order`
- `Product` has one `ProductDeliveryConfig`
- `Product` has many `StockItem`
- `AdCampaign` belongs to `TelegramGroup` and optionally `Product`
- `AdminUser` created `Product`, `TelegramGroup`

---

## 4. API Endpoints Grouped by Feature

### Public (Customer-Facing)

```
GET    /api/v1/products              - List active products
GET    /api/v1/products/:id          - Get product details
GET    /api/v1/orders/:id            - Get order status

POST   /api/v1/orders                - Create new order
POST   /api/v1/orders/:id/stripe-session     - Get Stripe checkout session
POST   /api/v1/orders/:id/crypto-session     - Get crypto payment address
GET    /api/v1/orders/:id/crypto-status     - Check crypto payment status

GET    /api/v1/success               - Stripe success redirect
GET    /api/v1/cancel                 - Stripe cancel redirect

POST   /api/v1/webhooks/stripe        - Stripe webhook receiver
```

### Admin REST API (Protected)

```
# Auth
POST   /api/v1/admin/auth/login       - Admin web login
POST   /api/v1/admin/auth/logout      - Logout

# Dashboard
GET    /api/v1/admin/dashboard/stats  - Dashboard statistics

# Products
GET    /api/v1/admin/products         - List all products
POST   /api/v1/admin/products         - Create product
GET    /api/v1/admin/products/:id     - Get product
PATCH  /api/v1/admin/products/:id     - Update product
DELETE /api/v1/admin/products/:id     - Delete (archive) product

# Stock
GET    /api/v1/admin/stock/:productId - List stock items
POST   /api/v1/admin/stock/:productId - Add stock codes (single/bulk)

# Orders
GET    /api/v1/admin/orders          - List orders
GET    /api/v1/admin/orders/:id       - Get order details
POST   /api/v1/admin/orders/:id/mark-paid   - Mark order as paid
POST   /api/v1/admin/orders/:id/retry-delivery - Retry delivery

# Customers
GET    /api/v1/admin/customers        - List customers

# Groups
GET    /api/v1/admin/groups           - List Telegram groups

# Campaigns
GET    /api/v1/admin/campaigns        - List ad campaigns
POST   /api/v1/admin/campaigns        - Create campaign
GET    /api/v1/admin/campaigns/:id    - Get campaign
PATCH  /api/v1/admin/campaigns/:id    - Update campaign
DELETE /api/v1/admin/campaigns/:id    - Delete campaign
GET    /api/v1/admin/ads/campaigns/due - Get due campaigns
POST   /api/v1/admin/ads/campaigns/:id/execute - Execute campaign

# Payments
GET    /api/v1/admin/payments         - List payments

# Delivery
POST   /api/v1/admin/delivery/:orderId/execute - Execute delivery for order

# Crypto Admin
POST   /api/v1/admin/crypto/scan      - Manually trigger crypto scan
POST   /api/v1/admin/crypto/expire-orders - Expire pending crypto orders

# Admins
GET    /api/v1/admin/admins           - List admin users
POST   /api/v1/admin/admins           - Add admin user
PATCH  /api/v1/admin/admins/:id       - Update admin (role, active)
DELETE /api/v1/admin/admins/:id       - Remove admin

# Audit Logs
GET    /api/v1/admin/audit-logs       - List audit logs

# Settings
GET    /api/v1/admin/settings          - Get settings
PATCH  /api/v1/admin/settings          - Update settings
```

---

## 5. Telegram Bot Command Reference

### Customer Commands

| Command | Description |
|---------|-------------|
| `/start` | Start bot, show welcome message, create/update customer record |
| `/help` | Show help with available commands |
| `/products` | List active products directly |

### Admin Commands

| Command | Description |
|---------|-------------|
| `/admin` | Open admin panel (requires admin authorization) |

### Bot Callback Actions (Inline Keyboard)

**Customer Flow:**
- `p:list` - Product list
- `p:detail:{id}` - Product detail
- `p:buy:{id}` - Buy product (create order, select payment)
- `pay:stripe:{orderId}` - Pay with Stripe
- `pay:crypto:{orderId}` - Pay with Crypto
- `pay:chk:{orderId}` - Check payment status
- `featured` - Show featured products
- `o:list` - My orders
- `o:detail:{orderId}` - Order detail
- `support` - Support contact
- `home` - Return to main menu

**Admin Flow:**
- `a:home` - Admin home
- `a:pl` - Product list filter menu
- `a:pa` - All products
- `a:pact` - Active products
- `a:pd` - Draft products
- `a:p` - Product detail
- `a:pactv:{id}` - Activate product
- `a:parc:{id}` - Archive product
- `a:pc` - Create product
- `a:psd` - Save as draft
- `a:psa` - Save as active
- `a:ol` - Order list menu
- `a:oa` - All orders
- `a:op` - Pending orders
- `a:opa` - Paid orders
- `a:od` - Delivered orders
- `a:o:{orderId}` - Order detail
- `a:omp:{orderId}` - Mark order paid
- `a:oc:{orderId}` - Cancel order
- `a:sl` - Stock list
- `a:sv:{productId}` - Stock view for product
- `a:ssa:{productId}` - Add single stock code
- `a:ssb:{productId}` - Bulk add stock codes
- `a:gl` - Group list
- `a:g:{groupId}` - Group detail
- `a:gat:{groupId}` - Activate group
- `a:gde:{groupId}` - Deactivate group
- `a:al` - Ad campaign list
- `a:acrt` - Create ad campaign
- `a:ad:{campaignId}` - Ad campaign detail
- `a:set` - Settings

---

## 6. Environment Variables by Category

### Application Core

| Variable | Description | Required | Restart Required |
|----------|-------------|----------|-----------------|
| `NODE_ENV` | Environment: development/production/test | Yes | No |
| `LOG_LEVEL` | Logging level: debug/info/warn/error | No | No |
| `API_PORT` | API server port (default: 8100) | No | Yes |

### Database

| Variable | Description | Required | Restart Required |
|----------|-------------|----------|-----------------|
| `DATABASE_URL` | PostgreSQL connection string | Yes | Yes |
| `POSTGRES_DB` | Database name | No (default: parapanteri_db) | Yes |
| `POSTGRES_USER` | Database user | No (default: parapanteri_user) | Yes |
| `POSTGRES_PASSWORD` | Database password | Yes | Yes |

### Redis

| Variable | Description | Required | Restart Required |
|----------|-------------|----------|-----------------|
| `REDIS_URL` | Redis connection string | Yes | Yes |
| `REDIS_PASSWORD` | Redis password | No | Yes |

### Telegram Bot

| Variable | Description | Required | Restart Required |
|----------|-------------|----------|-----------------|
| `BOT_TOKEN` | Telegram bot token from @BotFather | Yes | Yes |
| `OWNER_TELEGRAM_ID` | Owner Telegram user ID (full access) | Yes | Yes |
| `ADMIN_TELEGRAM_IDS` | Comma-separated admin Telegram IDs | No | Yes |

### Stripe Payments

| Variable | Description | Required | Restart Required |
|----------|-------------|----------|-----------------|
| `STRIPE_SECRET_KEY` | Stripe secret key (sk_live_... or sk_test_...) | Conditional | Yes |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret (whsec_...) | Conditional | Yes |
| `STRIPE_SUCCESS_URL` | URL after successful payment | No | No |
| `STRIPE_CANCEL_URL` | URL after cancelled payment | No | No |

### Crypto Payments (USDT TRC20)

| Variable | Description | Required | Restart Required |
|----------|-------------|----------|-----------------|
| `CRYPTO_TRC20_USDT_ADDRESS` | TRC20 wallet address to receive USDT | Conditional | Yes |
| `TRON_API_BASE_URL` | TRONGrid API base URL | Conditional | Yes |
| `TRON_API_KEY` | TRONGrid API key | Conditional | Yes |
| `CRYPTO_MIN_CONFIRMATIONS` | Required confirmations (default: 19) | No | Yes |
| `CRYPTO_PAYMENT_EXPIRY_MINUTES` | Crypto payment expiry (default: 60) | No | Yes |
| `CRYPTO_SCAN_INTERVAL_SECONDS` | Scan interval (default: 30) | No | Yes |

### JWT / Authentication

| Variable | Description | Required | Restart Required |
|----------|-------------|----------|-----------------|
| `JWT_SECRET` | JWT signing secret (min 32 chars) | Yes | Yes |
| `JWT_EXPIRES_IN` | Token expiry (default: 7d) | No | Yes |
| `ADMIN_USERNAME` | Admin web login username | No | Yes |
| `ADMIN_PASSWORD` | Admin web login password | No | Yes |

### URLs

| Variable | Description | Required | Restart Required |
|----------|-------------|----------|-----------------|
| `PUBLIC_BASE_URL` | Public URL of the API | Yes | Yes |
| `API_BASE_URL` | Internal API URL (for bot/worker to call api) | Yes | Yes |
| `SUPPORT_CONTACT_URL` | Support contact URL (Telegram group link) | No | Yes |

### Store

| Variable | Description | Required | Restart Required |
|----------|-------------|----------|-----------------|
| `STORE_NAME` | Store display name | No (default: Para Panteri) | No |
| `STORE_DISPLAY_NAME` | Same as STORE_NAME (alias) | No | No |
| `STORE_DEFAULT_CURRENCY` | Default currency (default: USD) | No | No |

### Ad Automation

| Variable | Description | Required | Restart Required |
|----------|-------------|----------|-----------------|
| `MIN_AD_INTERVAL_MINUTES` | Minimum ad posting interval (default: 30) | No | No |

### Stock

| Variable | Description | Required | Restart Required |
|----------|-------------|----------|-----------------|
| `STOCK_SECRET_KEY` | Secret for stock access requests | Yes | Yes |

---

## 7. Port Mappings

### Internal (Docker Network)

All services communicate over the `parapanteri_network` Docker network using container names as hostnames.

| Service | Internal Port | Internal Hostname | Connection From |
|---------|--------------|-------------------|-----------------|
| `api` | 8100 | `api` | bot, worker, admin-web (via nginx) |
| `postgres` | 5432 | `postgres` | api, bot, worker |
| `redis` | 6379 | `redis` | api, bot, worker |
| `bot` | - (no HTTP) | `bot` | - |
| `worker` | - (no HTTP) | `worker` | - |
| `admin-web` | 4173 | `admin-web` | nginx |

### Exposed Ports (Host)

| Port | Service | Purpose |
|------|---------|---------|
| 5433 | postgres | PostgreSQL client connection |
| 6380 | redis | Redis client connection |
| 8100 | api | REST API (HTTP) |
| 4173 | admin-web | Admin web UI (built-in Vite preview server) |

### Nginx Reverse Proxy (Production)

```
80  -> nginx -> api:8100
443 -> nginx -> api:8100
```

Webhook endpoints, admin API, and admin-web are all served through nginx on standard HTTP/HTTPS ports.

---

## 8. Queue Names (BullMQ)

All queues use Redis as the backend broker:

| Queue Name | Producer | Consumer | Job Type |
|------------|----------|----------|-----------|
| `payment-check` | api (on order creation) | worker (paymentWorker) | Check payment status |
| `delivery` | api (on payment confirmation) | worker (deliveryWorker) | Execute delivery |
| `ad-post` | worker (adScheduler) | worker (adPostWorker) | Post ad to Telegram group |
| `stock-check` | (defined but not actively used) | worker (stockCheckWorker) | Check stock availability |

---

## 9. Directory Structure

```
parapanteri-magaza-botu/
├── apps/
│   ├── api/                 # Fastify REST API
│   │   └── src/
│   │       ├── index.ts     # Entry point, route registration
│   │       ├── routes/      # Route handlers (products, orders, admin, webhooks)
│   │       └── lib/         # Business logic (stripe, crypto, delivery, rate-limit)
│   ├── bot/                 # Grammy Telegram bot
│   │   └── src/
│   │       ├── index.ts     # Bot entry point, command/allback handlers
│   │       ├── messages.ts  # Turkish message strings
│   │       └── callback-data.ts # Callback action constants
│   ├── worker/              # BullMQ background worker
│   │   └── src/
│   │       └── index.ts     # Queue workers, crypto scanner, ad scheduler
│   ├── admin-web/           # React admin panel
│   │   └── src/
│   │       ├── App.tsx      # Main app component
│   │       ├── pages/       # Page components (Dashboard, Products, Orders, etc.)
│   │       └── components/  # Reusable components
│   └── worker/
├── packages/
│   ├── config/              # Environment variable loading and validation
│   │   └── src/index.ts     # Zod schema, env singleton
│   ├── db/                 # Prisma client and schema
│   │   ├── prisma/schema.prisma
│   │   └── src/index.ts     # Exported DB utilities
│   └── shared/              # Shared constants, types, utilities
│       └── src/index.ts     # QUEUE_NAMES, BOT_COMMANDS, etc.
├── infra/
│   └── docker/
│       ├── docker-compose.yml        # Local development compose
│       └── docker-compose.prod.yml  # Production compose
├── docs/
│   ├── product/             # Product documentation
│   ├── deployment/          # Deployment documentation
│   └── security/            # Security documentation
└── .env.example             # Environment variable template
```

---

## 10. Key Configuration Decisions

1. **No auth middleware on public endpoints** - Customer-facing endpoints (products, orders) have no authentication. Protected by Telegram inline keyboard flow (callback data contains order ID, validated against customer's Telegram ID).

2. **Admin auth via JWT** - Admin web panel uses JWT in Authorization header. Admin bot uses Telegram ID whitelist.

3. **Stripe webhook is the source of truth for card payments** - Order status changes only when Stripe sends `checkout.session.completed` event. Idempotency ensured via `payment_webhook_events` table.

4. **Crypto payment is server-initiated** - Worker proactively scans the Tron network, does not rely on webhook. Ensures delivery even if customer closes Telegram.

5. **BullMQ uses Redis connection with `maxRetriesPerRequest: null`** - Required for BullMQ to work with ioredis in certain configurations.

6. **Prisma Client is instantiated once per service** - Each service (api, bot, worker) creates one PrismaClient and reuses it.

7. **Admin-web is a separate build artifact** - Built React app served from its own container with Vite preview server. Not SSR.