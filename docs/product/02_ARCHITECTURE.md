# Para Panteri Mağaza Bot - Architecture

## Overview

```
parapanteri-store-bot/
├── apps/
│   ├── bot/          # Telegram bot (grammy)
│   ├── api/          # Fastify REST API
│   ├── admin-web/    # React admin panel
│   └── worker/       # BullMQ background jobs
├── packages/
│   ├── db/           # Prisma ORM + PostgreSQL
│   ├── shared/       # Types, Zod schemas, constants
│   └── config/       # Centralized env validation
└── infra/
    ├── docker/       # Docker Compose (PostgreSQL + Redis)
    └── nginx/        # Production reverse proxy config
```

---

## Application Architecture

### `apps/bot` — Telegram Bot

**Framework:** grammY v1

**Responsibilities:**
- Handle Telegram commands (/start, /products, /orders, /help)
- Process /start → register/update user in DB
- Respond to inline queries for product browsing
- Send product details, process buy flow
- Deliver products after payment confirmation
- Post scheduled group ads

**Entry:** `src/index.ts`

**Dependencies:** `packages/db`, `packages/shared`, `packages/config`

---

### `apps/api` — REST API

**Framework:** Fastify v5

**Responsibilities:**
- Admin CRUD for products, stock, orders
- Webhook endpoints (Stripe webhooks)
- Health/ready probes for containers
- Serve admin web static files in production

**Ports:** 8100

**Key Endpoints (Phase 1 placeholders):**

| Method | Path | Description |
|--------|------|-------------|
| GET | /health | Health check |
| GET | /ready | Readiness probe |
| GET | /api/v1/products | List products |
| POST | /api/v1/products | Create product |
| PATCH | /api/v1/products/:id | Update product |
| DELETE | /api/v1/products/:id | Delete product |
| GET | /api/v1/orders | List orders |
| GET | /api/v1/orders/:id | Get order |
| POST | /api/v1/stripe/webhook | Stripe webhook |
| POST | /api/v1/crypto/webhook | Crypto payment webhook (TronGrid/custom) |

**Dependencies:** `packages/db`, `packages/shared`, `packages/config`

---

### `apps/admin-web` — Admin Panel

**Framework:** React 19 + Vite

**Responsibilities:**
- Dashboard (orders, revenue, active products)
- Product management UI
- Stock management for `stock_pool` products
- Group ad configuration
- Delivery log viewer

**Port:** 4100 (dev), served by API in production

**Dependencies:** `packages/shared`

---

### `apps/worker` — Background Jobs

**Framework:** BullMQ + ioredis

**Responsibilities:**
- `payment-check` — Poll/order verify pending Stripe payments
- `delivery` — Process product delivery after payment confirmation
- `ad-post` — Post scheduled ads to Telegram groups
- `stock-check` — Monitor low-stock products

**Queues:** Redis-backed, survive restarts

**Dependencies:** `packages/db`, `packages/shared`, `packages/config`

---

## Package Architecture

### `packages/db` — Database Layer

**Tool:** Prisma 6 + PostgreSQL

**Key Features:**
- Schema-first design with migrations
- All domain models typed (User, Product, StockItem, Order, PaymentTransaction, DeliveryLog, GroupAd)
- Decimal fields for money (priceAmount, totalAmount)
- JSON field for payment metadata

**Files:**
```
prisma/schema.prisma  — Full schema
src/index.ts          — Re-exports and types
```

---

### `packages/shared` — Shared Code

**Contents:**
- `types.ts` — All domain TypeScript interfaces
- `schemas.ts` — Zod validation schemas (CreateProductSchema, etc.)
- `constants.ts` — Bot commands, messages, queue names, retry config

**Rule:** No runtime dependencies except `zod`

---

### `packages/config` — Configuration

**Tool:** Zod for runtime validation

**Responsibilities:**
- Load env vars from `process.env`
- Validate with Zod schema
- Throw on invalid config (fail-fast)
- Re-export `env` as singleton

---

## Data Flow

### Purchase Flow (Stripe)

```
Customer → Bot: /buy product
Bot → API: create order
API → DB: insert Order (pending)
API → Stripe: create checkout session
Bot → Customer: Stripe checkout link
Customer → Stripe: pays
Stripe → API: webhook (payment_intent.succeeded)
API → Worker: add to delivery queue
Worker → DB: update order to paid
Worker → Bot: deliver product
Bot → Customer: send product (code/file/text)
Worker → DB: update order to delivered
```

### Purchase Flow (Crypto)

```
Customer → Bot: /buy product (crypto)
Bot → API: create order
API → DB: insert Order (pending)
Bot → Customer: crypto address + amount
Customer → Tron network: sends USDT
TronGrid/Explorer → API: webhook (optional) OR
Worker → API: poll blockchain address for payment
Worker → DB: verify payment received
Worker → Worker: add to delivery queue
...same as Stripe from delivery step...
```

---

## Security Model

| Concern | Mitigation |
|---------|-----------|
| Env secrets | Loaded at runtime, validated on startup, never logged |
| Admin access | `ADMIN_TELEGRAM_IDS` whitelist + admin web JWT |
| Telegram bot | Bot token only in env, no other secrets |
| Stripe webhook | `STRIPE_WEBHOOK_SECRET` signature verification |
| DB | Connection via `DATABASE_URL` env, no hardcoded creds |
| User data | Minimal collection (Telegram ID, username, name only) |
| Admin panel | JWT auth, role-based access |

---

## Idempotency

| Operation | Strategy |
|-----------|----------|
| Payment confirmation | Stripe event `idempotency_key` or payment intent ID uniqueness |
| Delivery | `order.deliveredCode` set once; re-delivery check |
| Stock reservation | Atomic transaction: mark `isSold=true` + `orderId` in same tx |
| Stripe webhook | Check `paymentIntentId` already processed before processing |

---

## Transaction Patterns

### Stock Pool Delivery

```sql
BEGIN;
SELECT * FROM "StockItem"
  WHERE "productId" = ? AND "isSold" = false
  ORDER BY "createdAt" ASC
  LIMIT 1
  FOR UPDATE;

UPDATE "StockItem" SET "isSold" = true, "orderId" = ?, "soldAt" = NOW()
  WHERE id = ?;

UPDATE "Order" SET "deliveredCode" = ?, "orderStatus" = 'delivered', "deliveredAt" = NOW()
  WHERE id = ?;
COMMIT;
```

---

## Logging

- All apps use Pino logger (structured JSON)
- Log levels: fatal, error, warn, info, debug, trace
- Request ID propagation via Fastify `requestId`
- Sensitive data (tokens, codes) never logged

---

## Project Naming Conventions

| Entity | Convention | Example |
|--------|------------|---------|
| Git branch | kebab-case | `feat/product-management` |
| Env var | UPPER_SNAKE | `DATABASE_URL` |
| Prisma model | PascalCase | `Order`, `StockItem` |
| API route | kebab-case | `/api/v1/group-ads` |
| Queue name | kebab-case | `payment-check` |
| Telegram command | lowercase | `/products` |
| Package | @scope/name | `@parapanteri/db` |

---

## Future Extension Points

| Feature | Where to Add |
|---------|--------------|
| New payment provider | `apps/api/src/payment/providers/` + interface |
| New delivery type | Extend `DeliveryType` enum + worker logic |
| Email notifications | New `apps/notifications` package |
| Analytics | New `apps/analytics` package |
| SMS notifications | New `apps/notifications` package |