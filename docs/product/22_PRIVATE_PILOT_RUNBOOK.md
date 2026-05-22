# 22 — Private Pilot Runbook

## Overview

This runbook covers the operational procedures for running the Para Panteri private pilot. The private pilot is a controlled launch with limited users, restricted order limits, and full observability.

---

## Pilot Configuration

### Environment Variables

```bash
# Required for pilot mode
PILOT_MODE=true
PILOT_ALLOWED_TELEGRAM_IDS=111111111,222222222,333333333  # Comma-separated Telegram IDs
PILOT_MAX_DAILY_ORDERS=100   # Per customer per day
PILOT_MAX_ORDER_AMOUNT=99999   # Per order (USD)
PILOT_CRYPTO_ENABLED=false    # Disable crypto in pilot
PILOT_ADS_ENABLED=false       # Disable ads in pilot

# Core required
DATABASE_URL=postgresql://...
REDIS_URL=redis://...
BOT_TOKEN=...
BOT_USERNAME=yourbot
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
JWT_SECRET=...
OWNER_TELEGRAM_ID=your_telegram_id
ADMIN_TELEGRAM_IDS=comma,separated,ids

# Optional
CRYPTO_TRC20_USDT_ADDRESS=...  # Only needed if PILOT_CRYPTO_ENABLED=true
TRON_API_KEY=...              # Only needed if crypto enabled

# Recommended
OWNER_ALERTS_ENABLED=true    # Get alerts for failures
```

### Pilot Flags Behavior

| Flag | Default | Description |
|------|---------|-------------|
| `PILOT_MODE` | `false` | Master switch — if false, system behaves normally |
| `PILOT_ALLOWED_TELEGRAM_IDS` | empty | Comma-separated Telegram IDs allowed to purchase |
| `PILOT_MAX_DAILY_ORDERS` | 100 | Max orders per customer per day |
| `PILOT_MAX_ORDER_AMOUNT` | 99999 | Max USD amount per order |
| `PILOT_CRYPTO_ENABLED` | `false` | If true, crypto payment available |
| `PILOT_ADS_ENABLED` | `false` | If true, ad scheduler runs |

---

## Deployment Steps

### 1. Pre-Deployment Checks

```bash
# Run pilot readiness check
bash scripts/check-pilot-readiness.sh

# Backup database
./infra/scripts/backup-postgres.sh

# Start infrastructure
docker compose -f infra/docker/docker-compose.yml up -d

# Wait for health
curl -s http://localhost:8100/ready | jq .
```

### 2. Database Setup

```bash
# Run migrations
pnpm prod:migrate

# Verify migrations
pnpm prod:migrate:status

# Create owner admin (via bot or direct DB)
```

### 3. Start Production Services

```bash
# Build images
pnpm prod:build

# Start all services
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production up -d

# Verify all healthy
docker compose -f infra/docker/docker-compose.prod.yml ps

# Check API
curl -s http://localhost:8100/health
curl -s http://localhost:8100/ready
curl -s http://localhost:8100/metrics | head -20
```

### 4. Seed Test Products

Create at least one active product via admin panel:
- Go to `http://admin.local/dashboard` (or your admin URL)
- Create a test product with a low price (e.g., $1)
- Verify it appears in `/api/v1/products`

---

## First 10 Customer Invite Plan

### Phase 1: Internal Testing (Days 1-2)
1. Add your own Telegram ID to `PILOT_ALLOWED_TELEGRAM_IDS`
2. Test the complete purchase flow
3. Verify `/admin/dashboard/stats` shows your order

### Phase 2: Trusted Users (Days 3-5)
4. Add 3-5 trusted Telegram IDs
5. Give each a small test amount (e.g., $5 credit conceptually)
6. Monitor daily: orders, failed deliveries, payments needing review

### Phase 3: Limited Beta (Days 6-14)
7. Expand to 10 users
8. Monitor stock consumption rate
9. Watch for delivery failures
10. Collect feedback

---

## Daily Monitoring

### Morning Check (Every Day)

```bash
# Check all containers
docker compose -f infra/docker/docker-compose.prod.yml ps

# Check API health
curl -s http://localhost:8100/health | jq .

# Check for failed deliveries
curl -s http://localhost:8100/api/v1/admin/orders?status=FAILED | jq .

# Check payments needing review
curl -s http://localhost:8100/api/v1/admin/payments?status=NEEDS_REVIEW | jq .

# Check worker heartbeat
docker compose -f infra/docker/docker-compose.prod.yml logs --tail=20 worker | grep heartbeat

# Check Redis queue length
docker exec parapanteri_redis redis-cli -a "$REDIS_PASSWORD" llen bull:delivery
```

### Metrics to Watch

| Metric | Healthy | Warning |
|--------|---------|---------|
| API `/ready` | `ready: true` | `ready: false` |
| Delivery queue | 0-5 jobs | 10+ jobs |
| FAILED orders today | 0 | > 0 |
| NEEDS_REVIEW payments | 0 | > 2 |
| Worker heartbeat | present | absent > 60s |
| `/metrics` available | yes | no |

---

## Disabling Features

### Disable Buying (Emergency Stop)

Add the user's Telegram ID to `PILOT_ALLOWED_TELEGRAM_IDS` exclusion logic via admin panel, or set:
```bash
# To disable all purchases: set PILOT_MODE=false and remove all allowed IDs
# This will block ALL purchases — use only in emergency
```

Or remove specific user from `PILOT_ALLOWED_TELEGRAM_IDS` (requires restart):
```bash
docker compose -f infra/docker/docker-compose.prod.yml restart api
```

### Disable Ads

```bash
# Set in .env.production
PILOT_ADS_ENABLED=false

# Or disable ad campaigns via admin panel
# Go to: /dashboard/ads → deactivate all campaigns

# Restart worker to apply
docker compose -f infra/docker/docker-compose.prod.yml restart worker
```

### Disable Crypto

```bash
# Set in .env.production
PILOT_CRYPTO_ENABLED=false

# Or unset CRYPTO_TRC20_USDT_ADDRESS
# This will make all CRYPTO_TRC20 orders fail gracefully with "Crypto not configured"

docker compose -f infra/docker/docker-compose.prod.yml restart api
```

---

## Rollback Plan

### Emergency Rollback (Complete Shutdown)

1. Stop all containers:
   ```bash
   docker compose -f infra/docker/docker-compose.prod.yml down
   ```

2. Restore database from backup:
   ```bash
   ./infra/scripts/restore-postgres.sh /var/backups/parapanteri/parapanteri_db_YYYYMMDD_HHMMSS.sql.gz
   ```

3. Start only database + Redis:
   ```bash
   docker compose -f infra/docker/docker-compose.yml up -d
   ```

4. Verify data integrity:
   ```bash
   curl -s http://localhost:8100/health
   ```

### Partial Rollback (Disable Feature)

| Feature | How to Disable |
|---------|----------------|
| All purchases | Set `PILOT_MODE=true` with empty `PILOT_ALLOWED_TELEGRAM_IDS` |
| Stripe | Unset `STRIPE_SECRET_KEY` and restart api |
| Crypto | Set `PILOT_CRYPTO_ENABLED=false` or unset `CRYPTO_TRC20_USDT_ADDRESS` |
| Ads | Set `PILOT_ADS_ENABLED=false` or deactivate via admin |
| Bot | `docker compose -f infra/docker/docker-compose.prod.yml stop bot` |

---

## Incident Response

### Incident: Failed Delivery (Customer didn't receive item)

**Detection:** Admin dashboard shows `FAILED` status or customer reports

**Steps:**
1. Check delivery logs: `GET /admin/orders/:id` → look at `deliveryLogs`
2. Identify error: Telegram blocked? Stock exhausted? Bot token invalid?
3. If Telegram issue: retry via `POST /admin/orders/:id/retry-delivery`
4. If stock issue: manually mark as `NEEDS_MANUAL_REVIEW`, then resolve
5. If bot issue: fix bot token, restart bot, retry

**Escalation:** If >5 failures in 1 hour, `OWNER_ALERTS_ENABLED=true` sends alert

### Incident: Stripe Webhook Failure

**Detection:** Stripe dashboard shows failed webhooks, or `STRIPE_PAYMENT_CONFIRMED` audit log missing

**Steps:**
1. Verify `STRIPE_WEBHOOK_SECRET` is set correctly in `.env.production`
2. Check webhook URL is `https://yourdomain.com/api/v1/webhooks/stripe`
3. Test webhook manually via Stripe CLI:
   ```bash
   stripe listen --forward-to localhost:8100/api/v1/webhooks/stripe
   ```
4. Check API logs: `docker compose logs api | grep webhook`

**Recovery:** If payment was made but not credited, manually mark as PAID via `POST /admin/orders/:id/mark-paid`

### Incident: Crypto Ambiguous (Amount matches but TX hash ambiguous)

**Detection:** Payment shows `NEEDS_REVIEW` status

**Steps:**
1. Go to admin panel → Payments → filter by `NEEDS_REVIEW`
2. Check transaction hash on TronScan
3. Verify:
   - Amount sent ≥ expected amount → approve
   - Amount sent < expected amount → partial or reject
   - Wrong address sent → reject and refund manually
4. If approved: mark order PAID via admin

**Prevention:** Set `PILOT_CRYPTO_ENABLED=false` during pilot to avoid complexity

---

## Support Message Templates

### Customer: "I paid but order is still pending"
```
Merhaba! Ödemenizi kontrol ediyorum. 
Bazen ödeme onayı birkaç dakika sürebilir.
Sipariş numaranızı paylaşırsanız kontrol edebilirim.
```

### Customer: "My delivery failed"
```
Üzgünüm, teslimat sırasında bir sorun oluştu.
En kısa sürede kontrol edip sorunu çözeceğim.
Sipariş numaranızı paylaşır mısınız?
```

### Customer: "I can't make a purchase"
```
Pilot döneminde sınırlı kullanıcıya izin veriyoruz.
Yöneticinizle iletişime geçerseniz hesabınız aktive edilebilir.
```

### Customer: "Crypto payment not working"
```
Pilot döneminde kripto ödeme şu an kapalıdır.
Stripe ile güvenli ödeme yapabilirsiniz.
```

---

## Pilot-Safe Defaults

When deploying for pilot, set these in `.env.production`:

```bash
PILOT_MODE=true
PILOT_ALLOWED_TELEGRAM_IDS=your_id,trusted_user_ids
PILOT_MAX_DAILY_ORDERS=50
PILOT_MAX_ORDER_AMOUNT=100
PILOT_CRYPTO_ENABLED=false   # Stripe only for simplicity
PILOT_ADS_ENABLED=false      # Disable until stable
OWNER_ALERTS_ENABLED=true     # Always on for pilot
```

This gives you:
- Only allowed users can buy
- Limited order volume ($100 max per order, 50 per day per user)
- No crypto complexity (Stripe only)
- No ad spam during pilot
- Full alerts to owner

---

## Exit Criteria (When to End Pilot)

| Metric | Target | Alert Threshold |
|--------|--------|----------------|
| Successful deliveries | >95% | <90% |
| Orders per day | 10-50 | >100 (scaling issue) |
| FAILED orders | <2% | >5% |
| NEEDS_REVIEW payments | <5 | >10 (manual burden) |
| API uptime | >99% | <95% |

If you hit alert thresholds for 3 consecutive days, pause the pilot and investigate.