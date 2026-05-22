# 23 — Public Production Runbook

## Overview

This runbook covers the operational procedures for running Para Panteri in full production (public launch). It assumes private pilot was successful and the system is cleared for public traffic.

---

## Production Architecture

```
┌──────────────────────────────────────────────────────────┐
│                    PUBLIC INTERNET                         │
│                                                          │
│   Customer Bot (Telegram)  ←→  API Server (Fastify)       │
│                              ↓                            │
│   Admin Web (HTTPS)       ←→  PostgreSQL + Redis          │
│                              ↓                            │
│   Worker (BullMQ)         ←→  Delivery + Crypto Scanner  │
└──────────────────────────────────────────────────────────┘
```

---

## Environment Variables

### Critical (Must Set)

```bash
# Core
DATABASE_URL=postgresql://...
REDIS_URL=redis://...
BOT_TOKEN=...
BOT_USERNAME=yourbot        # Must match actual bot username
JWT_SECRET=minimum-32-chars

# Stripe (required for production)
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...

# Owner
OWNER_TELEGRAM_ID=your_telegram_id
ADMIN_TELEGRAM_IDS=comma,separated,ids

# Crypto (if enabled)
CRYPTO_TRC20_USDT_ADDRESS=your_trc20_address
TRON_API_KEY=your_tron_api_key

# Domain
PUBLIC_BASE_URL=https://yourdomain.com
API_BASE_URL=http://localhost:8100
```

### Kill Switches (Emergency)

```bash
DISABLE_BUYING=false           # Set to true to stop all purchases
DISABLE_STRIPE=false            # Set to true to disable Stripe
DISABLE_CRYPTO=false           # Set to true to disable crypto
DISABLE_ADS=false              # Set to true to disable ad campaigns
DISABLE_DELIVERY_AUTO_RETRY=false  # Set to true to disable auto-retry

# Risk Controls
MAX_DAILY_ORDER_AMOUNT=999999  # Per customer per day (USD)
MAX_SINGLE_ORDER_AMOUNT=999999 # Per order (USD)
MAX_CRYPTO_PENDING_AMOUNT=999999

# Audit
AUDIT_RETENTION_DAYS=365       # Never delete payment/order logs
```

---

## Deployment Steps

### 1. Pre-Deployment

```bash
# Verify clean state
git status
docker compose -f infra/docker/docker-compose.prod.yml ps

# Backup database
./infra/scripts/backup-postgres.sh

# Run pilot readiness check (should pass all)
bash scripts/check-pilot-readiness.sh
```

### 2. Database Migration

```bash
# Run migrations
pnpm prod:migrate

# Verify
pnpm prod:migrate:status

# Create admin if needed
# Use bot /admin command or direct DB insertion
```

### 3. Start Services

```bash
# Build
pnpm prod:build

# Start (uses .env.production)
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production up -d

# Verify health
curl -s http://localhost:8100/health | jq .
curl -s http://localhost:8100/ready | jq .
curl -s http://localhost:8100/metrics | head -20
```

### 4. Post-Deployment Verification

```bash
# Check all containers
docker compose -f infra/docker/docker-compose.prod.yml ps

# Verify bot connected
docker compose -f infra/docker/docker-compose.prod.yml logs bot | grep "Bot started"

# Test customer flow
# 1. Send /start to customer bot
# 2. View product
# 3. Create order (should redirect to Stripe)
# 4. Complete payment (test card)
# 5. Verify delivery

# Test admin flow
# 1. Open admin panel
# 2. Verify dashboard loads
# 3. Check orders appear
```

---

## Daily Operations

### Morning Check

```bash
# Container health
docker compose -f infra/docker/docker-compose.prod.yml ps

# API health
curl -s http://localhost:8100/health | jq .

# Failed deliveries
curl -s http://localhost:8100/api/v1/admin/orders?status=FAILED | jq .

# Payments needing review
curl -s http://localhost:8100/api/v1/admin/payments?status=NEEDS_REVIEW | jq .

# Revenue
curl -s http://localhost:8100/api/v1/admin/dashboard | jq .data.revenue

# Worker heartbeats
docker compose logs worker --tail=10 | grep heartbeat

# Queue depths
docker exec parapanteri_redis redis-cli -a "$REDIS_PASSWORD" llen bull:delivery
docker exec parapanteri_redis redis-cli -a "$REDIS_PASSWORD" llen bull:ad-post
```

### Incident Monitoring

| Signal | Threshold | Action |
|--------|-----------|--------|
| FAILED orders | > 5 in 1 hour | Investigate immediately |
| NEEDS_REVIEW payments | > 10 | Increase monitoring |
| API /ready false | Any | Immediate response |
| Worker heartbeat absent | > 2 min | Restart worker |
| Delivery queue | > 50 waiting | Scale or investigate |

---

## Kill Switch Usage

### Emergency Stop All Buying

```bash
# Set in .env.production
DISABLE_BUYING=true

# Restart API
docker compose -f infra/docker/docker-compose.prod.yml restart api

# Verify
curl -s -X POST http://localhost:8100/api/v1/orders \
  -H "Content-Type: application/json" \
  -d '{"customerId":"...","productId":"...","paymentMethod":"STRIPE"}' | jq .
# Expected: 503 BUYING_DISABLED
```

### Disable Stripe (Emergency)

```bash
DISABLE_STRIPE=true
docker compose -f infra/docker/docker-compose.prod.yml restart api
```

### Disable Crypto

```bash
DISABLE_CRYPTO=true
docker compose -f infra/docker/docker-compose.prod.yml restart api
```

### Disable Ad Campaigns

```bash
DISABLE_ADS=true
docker compose -f infra/docker/docker-compose.prod.yml restart worker
```

### Disable Delivery Auto-Retry

```bash
DISABLE_DELIVERY_AUTO_RETRY=true
docker compose -f infra/docker/docker-compose.prod.yml restart worker
```

---

## Rollback

### Complete Rollback

```bash
# Stop all
docker compose -f infra/docker/docker-compose.prod.yml down

# Restore database
./infra/scripts/restore-postgres.sh /var/backups/parapanteri/backup.sql.gz

# Start infrastructure only
docker compose -f infra/docker/docker-compose.yml up -d

# Verify
curl -s http://localhost:8100/health
```

### Partial Rollback

| Issue | Fix |
|-------|-----|
| Stripe broken | `DISABLE_STRIPE=true` + restart |
| Crypto broken | `DISABLE_CRYPTO=true` + restart |
| Ad spam | `DISABLE_ADS=true` + restart worker |
| All purchases fail | `DISABLE_BUYING=true` + investigate |

---

## Monitoring Dashboards

| Dashboard | URL | Purpose |
|-----------|-----|---------|
| Admin Panel | http://localhost:4100/dashboard | Main ops dashboard |
| API Health | http://localhost:8100/health | Service health |
| System Status | http://localhost:8100/admin/system/status | Detailed status |
| Metrics | http://localhost:8100/metrics | Prometheus format |

---

## Key Contacts

| Role | Contact |
|------|---------|
| System Owner | OWNER_TELEGRAM_ID |
| Stripe Support | support.stripe.com |
| Tron/TRC20 Issues | tronscan.org |
| Database Issues | See DBA |

---

## Exit Criteria (If Problems Arise)

| Metric | Alert | Action |
|--------|-------|--------|
| Failed deliveries | > 5% | Pause, investigate |
| Payment failures | > 2% | Pause Stripe, check |
| API downtime | > 1% | Rollback |
| Data inconsistency | Any | Immediate halt |

If alert thresholds hit for 3 consecutive hours: trigger incident response and consider rollback.