# 12 - Launch Checklist

## Pre-Launch Validation

### Required Environment Variables

```bash
# Copy and fill in:
cp .env.example .env.production

# Must set:
BOT_TOKEN=                    # Real Telegram bot token from @BotFather
OWNER_TELEGRAM_ID=            # Your Telegram user ID
DATABASE_URL=                 # postgresql://user:pass@host:5432/db
REDIS_URL=                    # redis://:pass@host:6379
JWT_SECRET=                    # 48+ char random string: openssl rand -hex 48
STRIPE_SECRET_KEY=            # sk_live_... from Stripe dashboard
STRIPE_WEBHOOK_SECRET=        # whsec_... from Stripe dashboard (REQUIRED)
CRYPTO_TRC20_USDT_ADDRESS=   # Your Tron wallet address
TRON_API_KEY=                 # From TronGrid.io (recommended)
```

### Database Setup

```bash
# Run migrations before starting API
docker compose -f infra/docker/docker-compose.prod.yml run --rm api \
  npx prisma migrate deploy

# Verify schema
docker compose exec api npx prisma db pull --dry-run
```

### Docker Build Verification

```bash
cd infra/docker
docker compose -f docker-compose.prod.yml build --parallel
docker compose -f docker-compose.prod.yml config --quiet && echo "Config OK"
```

---

## Verification Steps

### 1. Telegram Customer Bot

- [ ] Send `/start` → welcome message + menu appears
- [ ] Click PRODUCTS → list of active products shown
- [ ] Click product → detail page with price + BUY buttons
- [ ] Click BUY → payment method selection shown
- [ ] Select CARD → Stripe checkout opens
- [ ] Select CRYPTO → wallet address + amount shown
- [ ] Check ORDER STATUS → correct status displayed
- [ ] FEATURED products → shows featured items

### 2. Stripe Flow

- [ ] Complete test payment with Stripe test card
- [ ] Webhook fires → order status changes to PAID
- [ ] Delivery triggers → Telegram message with content
- [ ] Duplicate webhook event → no double delivery

### 3. Admin Bot

- [ ] `/admin` → admin panel shown (if authorized)
- [ ] View products, activate/pause/archive
- [ ] Create new product via wizard
- [ ] View orders, mark paid, cancel
- [ ] Add stock codes (single + bulk)
- [ ] View ad campaigns

### 4. Admin Web

- [ ] Login page loads at `/login`
- [ ] Login with admin credentials → dashboard
- [ ] Products CRUD → create, edit, activate, pause
- [ ] Product editor → all 3 delivery types work
- [ ] Orders → list + detail + mark paid
- [ ] Stock → add codes, view counts
- [ ] Audit logs → view admin actions

### 5. Delivery Types

- [ ] SINGLE_TEXT → customer receives text message
- [ ] FILE_DELIVERY → customer receives file via Telegram
- [ ] STOCK_POOL → customer receives unique code, stock decrements

### 6. Crypto Scanner

- [ ] Configure `CRYPTO_TRC20_USDT_ADDRESS` and `TRON_API_KEY`
- [ ] Create order → get wallet address
- [ ] Send real USDT to address (testnet or small amount)
- [ ] Wait for scan (30s) → payment confirmed
- [ ] Order PAID → delivery triggers

### 7. Ad Campaigns

- [ ] Create campaign in admin web
- [ ] Bot added to Telegram group
- [ ] Campaign scheduled → message sent to group
- [ ] Due campaign executes via worker

---

## Post-Launch Monitoring

### Health Checks

```bash
# API health
curl https://api.yourdomain.com/health

# Expected: {"status":"ok","services":{"db":"connected"}}

# Admin web
curl https://admin.yourdomain.com/health
```

### Logs to Watch

| Log | Pattern | Action |
|-----|---------|--------|
| `[CryptoScanner]` | Scanned: X, Matched: Y | Scanner working |
| `[OrderExpiry]` | Expired N pending orders | Expiry working |
| `[Delivery]` | Order X delivered successfully | Delivery working |
| Stripe webhook errors | `Webhook failed` | Check Stripe config |
| Prisma connection | `Can't reach database` | Check DB connectivity |

### Alerts to Set Up

- [ ] API /health returns degraded/disconnected
- [ ] Docker container restarts repeatedly
- [ ] Error rate spikes in bot
- [ ] Stripe refund rate > 1%
- [ ] Crypto payment confirms > 10 min

---

## Rollback Plan

```bash
# Stop all containers
cd infra/docker
docker compose -f docker-compose.prod.yml down

# Restore database from backup
docker compose -f docker-compose.prod.yml up -d postgres
docker exec parapanteri_postgres psql -U parapanteri_user -d parapanteri_db < backup_YYYYMMDD.sql

# Restart
docker compose -f docker-compose.prod.yml up -d
```

---

## Documentation Checklist

- [x] README.md created
- [x] docs/deployment/01_UBUNTU_24_DEPLOYMENT.md
- [x] docs/deployment/02_NGINX_SSL.md
- [x] docs/deployment/03_ENVIRONMENT_VARIABLES.md
- [x] docs/deployment/04_BACKUP_AND_RESTORE.md
- [x] docs/deployment/05_STRIPE_WEBHOOK_PRODUCTION.md
- [x] docs/deployment/06_CRYPTO_SCANNER_PRODUCTION_NOTES.md
- [x] docs/product/16_OPERATOR_GUIDE.md
- [x] docs/product/18_CUSTOMER_FLOW_TR.md
- [x] final_audit/ — complete 12-file audit

---

## Final Sign-Off

| Item | Result |
|------|--------|
| TypeCheck | ✅ PASS — 0 errors |
| Unit Tests | ✅ 187 passed (151 api + 36 bot) |
| Build | ✅ All 4 packages build |
| Docker Config | ✅ Valid |
| No secrets in logs | ✅ Verified |
| No duplicate delivery | ✅ Guard exists |
| No duplicate stock assignment | ✅ UNIQUE constraint + atomic |
| Admin auth enforced | ✅ Middleware + DB |
| Audit logs created | ✅ logAudit() on key actions |
| README accurate | ✅ Verified |
| Deployment docs accurate | ✅ Verified |

---

**Overall Verdict: READY_WITH_LIMITATIONS**

Core flows work. Rate limiting is the primary NO-GO blocker. Crypto scanner needs live testing. Stock orphan recovery needed before STOCK_POOL products can be reliably sold.

Fix NG-1 (rate limiting), NG-2 (Stripe secret validation), NG-3 (orphan recovery) before launch.