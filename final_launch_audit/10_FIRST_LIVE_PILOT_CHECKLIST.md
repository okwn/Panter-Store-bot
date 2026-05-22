# 10 - First Live Pilot Checklist

## Pre-Launch Verification (Complete ALL items)

### Infrastructure
- [ ] `STRIPE_WEBHOOK_SECRET` set in production env
- [ ] `BOT_USERNAME` set in production env (matches actual bot username)
- [ ] `CRYPTO_TRC20_USDT_ADDRESS` set (if crypto enabled)
- [ ] `TRON_API_KEY` obtained from TronGrid (if crypto enabled)
- [ ] PostgreSQL database migrated: `pnpm prod:migrate`
- [ ] Redis AOF persistence verified
- [ ] HTTPS reverse proxy configured (nginx or cloud LB) — see `infra/nginx/`
- [ ] Domain DNS pointing to production host
- [ ] SSL certificate valid and not expired
- [ ] Bot/worker healthcheck verified: `docker compose -f infra/docker/docker-compose.prod.yml ps`

### Security
- [ ] Rate limiting applied to all Fastify routes (NG-1 fix verified)
- [ ] Stock orphan recovery cron running (NG-2 fix verified)
- [ ] `STRIPE_WEBHOOK_SECRET` validated at startup (NG-3 fix verified)
- [ ] `BOT_USERNAME` validated at startup (NG-4 fix verified)
- [ ] `ADMIN_PASSWORD` changed from default
- [ ] `JWT_SECRET` is 48+ random characters
- [ ] `STOCK_SECRET_KEY` is 32+ random characters
- [ ] `REDIS_PASSWORD` set and strong
- [ ] `POSTGRES_PASSWORD` set and strong
- [ ] All secrets in `.env.production`, not committed to git

### Functional Testing (Live or Staging)

#### Stripe Flow
- [ ] Create SINGLE_TEXT product → buy with Stripe test card → receive delivery
- [ ] Verify webhook is received and order marked PAID
- [ ] Verify `STRIPE_PAYMENT_CONFIRMED` audit log created
- [ ] Simulate invalid webhook signature → should return 400
- [ ] Simulate duplicate webhook event → should be idempotent

#### Crypto Flow
- [ ] Create STOCK_POOL product with 3 keys
- [ ] Create order, note destination address and expected amount
- [ ] Send exact amount to TRC20 address
- [ ] Wait for scan (30s) → verify auto-delivery
- [ ] Send underpaid amount → verify NEEDS_REVIEW, no delivery
- [ ] Send overpaid amount → verify NEEDS_REVIEW, no delivery
- [ ] Approve underpaid via admin → verify delivery
- [ ] Reject via admin → verify stock released

#### Stock Concurrency
- [ ] Create STOCK_POOL product with 3 stock items
- [ ] Run 10 concurrent purchase requests
- [ ] Verify exactly 3 unique keys delivered
- [ ] Verify 7 failures return "No available stock"
- [ ] Verify RESERVED items clean up after 30 min (orphan recovery)

#### Admin Security
- [ ] Verify non-admin user cannot access `/admin/*` routes (401)
- [ ] Verify STAFF role cannot access `/admin/admins/*` routes (403)
- [ ] Verify OWNER can create, demote, deactivate admins
- [ ] Verify last OWNER cannot be demoted
- [ ] Verify manual mark-paid creates audit log entry

#### Ad Campaigns
- [ ] Create product with `BOT_USERNAME` configured
- [ ] Create ad campaign → send test ad
- [ ] Verify deep link button opens correct bot with `start=product_X`
- [ ] Verify ad delivery log created
- [ ] Verify 60-minute minimum interval enforced

#### Observability
- [ ] `/health` returns 200 with `{"status":"ok"}`
- [ ] `/ready` returns 200 when all dependencies healthy
- [ ] `/ready` returns 503 when Redis is down
- [ ] `/metrics` returns Prometheus format
- [ ] Verify admin alert sent when delivery fails max retries

#### Telegram Failures
- [ ] Block Telegram API → trigger purchase → verify RESERVED
- [ ] Unblock Telegram → trigger retry → verify delivery
- [ ] After 5 failures → verify `NEEDS_MANUAL_REVIEW` + admin alert

---

## Go / No-Go Sign-Off

| Checkpoint | Status | Notes |
|------------|--------|-------|
| NG-1 Rate limiting | ✅ FIXED | `applyRateLimit()` applied globally |
| NG-2 Stock orphan recovery | ✅ FIXED | Worker cron runs every 5 min |
| NG-3 Stripe webhook fail-fast | ✅ FIXED | Startup validation added |
| NG-4 Ad deep link fallback | ✅ FIXED | Startup validation added |
| Stripe test purchase | ⏭️ PENDING | Staging required |
| Crypto test purchase | ⏭️ PENDING | TronGrid API key required |
| Stock concurrency test | ⏭️ PENDING | Staging required |
| Admin auth test | ⏭️ PENDING | Staging required |
| HTTPS configured | ⏭️ PENDING | Infrastructure required |

---

## Post-Fix Verification Required

After fixing NG-1 through NG-4, re-run:
```bash
pnpm typecheck   # Must pass
pnpm test        # Must pass (342/342)
pnpm test:e2e:smoke  # E2E smoke tests (Phase 5)
pnpm build       # Must pass
docker compose -f infra/docker/docker-compose.prod.yml config  # Must be valid
```

Then run all pilot checklist items before any public announcement.