# Production Deployment Checklist

> Complete verification checklist before going live with Para Panteri Store Bot.

---

## Pre-Deployment

### Infrastructure

- [ ] Ubuntu 24.04 server provisioned with SSH access
- [ ] Docker and Docker Compose installed
- [ ] Domain name pointed to server IP
- [ ] Firewall configured (ports 80, 443, 22 open)
- [ ] At least 2GB RAM and 20GB disk available

### Code & Build

- [ ] Latest code pushed to repository
- [ ] All Dockerfiles created and validated
- [ ] `docker compose -f infra/docker/docker-compose.prod.yml build` succeeds
- [ ] No TypeScript errors: `pnpm typecheck` passes
- [ ] No test failures: `pnpm test` passes
- [ ] Build succeeds: `pnpm build` passes

---

## Environment Configuration

### Required Variables - Double-Check

- [ ] `NODE_ENV=production` (not development)
- [ ] `BOT_TOKEN` set to valid Telegram bot token
- [ ] `OWNER_TELEGRAM_ID` set to YOUR Telegram user ID
- [ ] `POSTGRES_PASSWORD` changed from default (use `openssl rand -base64 32`)
- [ ] `REDIS_PASSWORD` changed from default (use `openssl rand -base64 24`)
- [ ] `JWT_SECRET` set to strong random value (48+ chars)
- [ ] `STRIPE_SECRET_KEY` set to LIVE key (`sk_live_...`)
- [ ] `STRIPE_WEBHOOK_SECRET` set to webhook signing secret
- [ ] `PUBLIC_BASE_URL` set to your public API domain
- [ ] `CRYPTO_TRC20_USDT_ADDRESS` set (if using crypto payments)
- [ ] `TRON_API_KEY` set (if using crypto payments)
- [ ] `ADMIN_PASSWORD` changed from default

### Database

- [ ] `.env.production` file created (not in git!)
- [ ] `.env.production` is NOT committed to version control
- [ ] PostgreSQL container is running and healthy
- [ ] `docker compose ... run --rm api npx prisma migrate deploy` succeeds

---

## Service Verification

### PostgreSQL

```bash
docker exec parapanteri_postgres pg_isready -U parapanteri_user
# Expected: "accepting connections"
```

### Redis

```bash
docker exec parapanteri_redis redis-cli -a $REDIS_PASSWORD ping
# Expected: PONG
```

### API

```bash
docker exec parapanteri_api wget -qO- http://localhost:8100/health
# Expected: {"status":"ok","services":{"db":"connected"}}

docker exec parapanteri_api wget -qO- http://localhost:8100/ready
# Expected: {"ready":true}
```

### Bot

```bash
docker logs parapanteri_bot 2>&1 | grep -E "initialized|Starting bot"
# Expected: "Bot @username initialized" and "Starting bot..."

# Verify bot responds to /start
# Send /start to your bot on Telegram - should respond
```

### Worker

```bash
docker logs parapanteri_worker 2>&1 | grep -E "connected to database|waiting for jobs"
# Expected: "Worker connected to database" and "Worker is running and waiting for jobs"
```

### Admin Web

```bash
docker exec parapanteri_admin_web wget -qO- http://localhost:4173
# Expected: HTML page loads (Vite preview response)
```

---

## Telegram Bot Configuration

- [ ] Bot token is valid and from @BotFather
- [ ] Bot username is set (not just bot token)
- [ ] `/start` command works from Telegram
- [ ] `/admin` command works for owner ID
- [ ] `/products` command lists products
- [ ] Non-admin users cannot access admin commands

---

## Stripe Integration

### Webhook Setup

- [ ] Stripe webhook created at `https://api.yourdomain.com/api/v1/webhooks/stripe`
- [ ] Webhook signing secret is in `.env.production`
- [ ] Stripe CLI forwarding tested locally:
  ```bash
  stripe listen --forward-to localhost:8100/api/v1/webhooks/stripe
  stripe trigger checkout.session.completed
  ```
- [ ] Webhook shows "Delivered" in Stripe dashboard
- [ ] Test payment completes and order is marked PAID

### Payment Test

```bash
# Use Stripe test card
stripe trigger checkout.session.completed

# Then in bot, check order status via /pay_chk callback
```

---

## Crypto Payment (USDT TRC20)

### Configuration

- [ ] `CRYPTO_TRC20_USDT_ADDRESS` is a valid TRON address
- [ ] `TRON_API_KEY` is set (get from trongrid.io)
- [ ] Wallet has been tested to receive TRC20 USDT

### Scan Verification

```bash
docker logs parapanteri_worker 2>&1 | grep CryptoScanner
# Should see: "[CryptoScanner] Starting scan loop every Xs"

# Manual trigger scan
curl -X POST http://localhost:8100/api/v1/admin/crypto/scan
```

### Payment Test

1. Create order with crypto payment method
2. Send exact USDT amount to wallet address
3. Wait for scan cycle (max 30 seconds)
4. Check order is marked PAID

---

## Nginx & SSL

### Configuration

- [ ] Nginx installed and running
- [ ] Site config linked in `/etc/nginx/sites-enabled/`
- [ ] `nginx -t` passes (no syntax errors)
- [ ] SSL certificates obtained (Let's Encrypt or purchased)
- [ ] HTTPS redirects working

### Security Headers

Test at https://www.ssllabs.com/ssltest/ - target A+ rating

```bash
curl -I https://api.yourdomain.com/health
# Should include:
# - Strict-Transport-Security
# - X-Frame-Options
# - X-Content-Type-Options
```

---

## Admin Web Panel

- [ ] Accessible at `https://admin.yourdomain.com`
- [ ] Basic auth login works with `ADMIN_USERNAME` / `ADMIN_PASSWORD`
- [ ] Dashboard shows correct data
- [ ] Can view orders
- [ ] Can view products
- [ ] Can add/edit products (if admin role)

---

## Backup System

- [ ] Backup directory exists: `/var/backups/parapanteri`
- [ ] Manual backup works: `./infra/scripts/backup-postgres.sh`
- [ ] Backup file created and not empty
- [ ] Cron job configured for daily backups
- [ ] Restore procedure tested (on a non-production copy)

---

## First Product Creation

- [ ] At least one product created via bot or admin panel
- [ ] Product has:
  - Title and description
  - Price in USD or TRY
  - Delivery type configured
  - Stock codes added (if STOCK_POOL delivery)
  - Status ACTIVE

---

## End-to-End Customer Flow

### Stripe Flow

1. Customer sends `/start` → Bot responds
2. Customer views `/products` → Product list shown
3. Customer clicks product → Detail shown
4. Customer clicks BUY → Order created
5. Customer selects STRIPE → Stripe checkout URL shown
6. Customer pays with test card → Order marked PAID
7. Delivery job processes → Product delivered

### Crypto Flow

1. Customer creates order → Crypto session generated
2. Customer sends exact USDT to wallet address
3. Worker detects payment (within 30 seconds)
4. Order marked PAID → Delivery queued
5. Delivery job processes → Product delivered

---

## Monitoring Setup

- [ ] Can view logs: `docker compose ... logs -f`
- [ ] Can restart services: `docker compose ... restart`
- [ ] Health checks accessible externally
- [ ] Disk space monitored (check `df -h`)
- [ ] Memory usage monitored (check `docker stats`)
- [ ] `/health` endpoint returns ok: `curl localhost:8100/health`
- [ ] `/ready` endpoint returns ready with all checks ok
- [ ] `/metrics` endpoint returns Prometheus metrics
- [ ] Admin System Status page accessible: `https://admin.example.com/system-status`
- [ ] OWNER_ALERTS_ENABLED=true configured for critical alerts

---

## Security Checklist

- [ ] `.env.production` NOT in git repository
- [ ] `.gitignore` includes `.env*`
- [ ] PostgreSQL password is strong and unique
- [ ] Redis password is strong and unique
- [ ] JWT_SECRET is strong and unique
- [ ] Admin credentials are strong
- [ ] No default passwords in production
- [ ] SSL/TLS configured (not HTTP)
- [ ] Firewall only allows ports 80, 443, 22

---

## Post-Deployment

- [ ] Documentation accessible to team
- [ ] Support contact configured (`SUPPORT_CONTACT_URL`)
- [ ] Admin knows how to:
  - Monitor logs
  - Restart services
  - Create backups
  - Restore from backup
- [ ] Test order completed end-to-end
- [ ] Ad campaign test sent (if configured)

---

## Emergency Contacts

| Service | Contact |
|---------|---------|
| Stripe Support | https://support.stripe.com |
| TronGrid Support | https://trongrid.io |
| Telegram Bot Support | @BotFather |

---

## Sign-Off

Before going live, confirm:

- [ ] All items above are checked
- [ ] At least one successful end-to-end test completed
- [ ] Backup has been verified
- [ ] Team knows how to monitor and maintain