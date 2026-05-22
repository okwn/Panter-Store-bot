# Phase E: Observability Report

## Summary

Implemented comprehensive observability infrastructure for production monitoring: health endpoints with Redis/DB checks, Prometheus-format metrics, worker heartbeat via Redis, Telegram owner alerts, structured logging helpers, and an Admin Web System Status page.

---

## Files Changed

| File | Change |
|------|--------|
| `apps/api/src/index.ts` | Enhanced `/health` and `/ready` endpoints with full service checks; registered `adminSystemRoutes` |
| `apps/api/src/lib/redis.ts` | **New** — Redis client factory with lazy connection |
| `apps/api/src/lib/metrics.ts` | **New** — In-memory Prometheus metrics store (counters + gauges) |
| `apps/api/src/lib/structured-logger.ts` | **New** — Structured log formatter with sensitive field masking (txHash, customerTelegramId, passwords) |
| `apps/api/src/lib/owner-alerts.ts` | **New** — Telegram owner alert dispatcher with debouncing |
| `apps/api/src/routes/admin/system.ts` | **New** — `GET /admin/system/status` (protected) and `GET /metrics` |
| `apps/api/src/lib/stripe.ts` | Added `incrementCounter` calls for payment metrics |
| `apps/api/src/routes/orders.ts` | Added `incrementCounter('orders_created_total')` |
| `apps/api/src/routes/admin/delivery.ts` | Added delivery success/failure counters |
| `apps/api/src/routes/admin/ads.ts` | Added ad post success/failure counters |
| `apps/api/src/routes/admin/payments.ts` | Added crypto scan counter and timestamp |
| `packages/config/src/index.ts` | Added `OWNER_ALERTS_ENABLED` env var |
| `apps/worker/src/index.ts` | Added 15-second heartbeat writer to Redis |
| `apps/admin-web/src/lib/api.ts` | Added `system.getStatus()` API method |
| `apps/admin-web/src/pages/SystemStatusPage.tsx` | **New** — Admin System Status page |
| `apps/admin-web/src/App.tsx` | Added `/system-status` route |
| `apps/admin-web/src/components/Layout.tsx` | Added System Status nav item |
| `apps/api/src/__tests__/observability.test.ts` | **New** — Tests for metrics and structured logging |
| `apps/api/src/__tests__/health-endpoints.test.ts` | **New** — Tests for health/metrics/system status |
| `docs/product/16_OPERATOR_GUIDE.md` | Added health/ready/metrics/system-status commands |
| `docs/product/19_TROUBLESHOOTING.md` | Added observability endpoints to quick-check list |
| `docs/deployment/PRODUCTION_CHECKLIST.md` | Added observability checklist items |

---

## Health Endpoints

### GET /health — Liveness Probe
- Returns `{ status: 'ok' | 'degraded', timestamp: <ISO8601> }`
- Used by Kubernetes/container healthchecks
- Lightweight: only pings DB

### GET /ready — Readiness Probe
- Checks: DB, Redis, BOT_TOKEN presence
- Returns `{ ready: boolean, checks: { db, redis, botToken }, timestamp }`
- Returns HTTP 503 when not ready

### GET /admin/system/status — Admin System Status
- Protected (requires admin auth)
- Returns:
  - `services`: db + redis connectivity
  - `queue`: delivery + ad post waiting/active/failed counts
  - `worker`: heartbeat timestamps (worker:heartbeat, crypto:scanner:lastRun, ad:scheduler:lastRun, delivery:lastProcessed)
  - `config`: stripe/cryptoScanner/botUsername configured
  - `metrics`: all counter values
  - `recentFailedDeliveries`: last 5 failed deliveries
  - `recentNeedsReviewPayments`: last 5 NEEDS_REVIEW crypto payments

---

## Metrics Endpoint

### GET /metrics — Prometheus Format

Counters:
- `orders_created_total`
- `payments_confirmed_total`
- `payments_failed_total`
- `deliveries_success_total`
- `deliveries_failed_total`
- `crypto_scans_total`
- `ad_posts_success_total`
- `ad_posts_failed_total`

Gauges:
- `queue_depth_{name}_waiting`
- `queue_depth_{name}_active`
- `queue_depth_{name}_failed`
- `last_delivery_processed_timestamp`
- `last_crypto_scan_timestamp`
- `last_ad_scheduler_tick_timestamp`

---

## Worker Heartbeat

Worker writes to Redis every 15 seconds:
- `worker:heartbeat` — current timestamp
- `crypto:scanner:lastRun` — updated on each scan completion
- `ad:scheduler:lastRun` — updated on each scheduler tick
- `delivery:lastProcessed` — updated on each delivery job completion

API reads these for `/admin/system/status`.

---

## Owner Alerts

Configured via env vars:
- `OWNER_ALERTS_ENABLED=true|false`
- `OWNER_TELEGRAM_ID=<telegram_user_id>`

Alert types:
| Alert | Trigger | Severity |
|-------|---------|----------|
| Delivery failed max retries | delivery reaches NEEDS_MANUAL_REVIEW | critical |
| Crypto scanner repeated failure | consecutive failures ≥ 3 | critical |
| Stripe webhook signature spike | ≥3 failures in 5 min window | critical |
| Redis unavailable | duration ≥ 60s | critical/warning |
| Worker heartbeat stale | heartbeat age ≥ 120s | critical/warning |

All alerts are debounced (5-minute repeat suppression per unique alert).

---

## Structured Logging

`formatLog(level, message, ctx)` function:
- Masks `txHash` → `prefix...suffix` (first 6, last 4 chars)
- Masks `customerTelegramId` → `prefix***suffix` (first 3, last 3)
- Masks `password`, `secret`, `token` → `****`
- Omits undefined fields
- Returns `{ timestamp: ISO8601, level, message, context }`

---

## Admin Web System Status Page

Route: `/system-status`

Displays:
1. **Services row** — DB, Redis, Stripe, Crypto, Bot username status badges
2. **Worker Heartbeat** — 4 cards showing time-ago for each heartbeat key
3. **Queue Depths** — Delivery + Ad Post waiting/active/failed counts
4. **Metrics** — 8 metric tiles (orders, payments, deliveries, scans, ads)
5. **Recent Failed Deliveries** — table with order no, status, error, retry count
6. **Needs Review Payments** — table with order no, amount, tx hash, date

Auto-refresh via Refresh button (re-mounts component).

---

## Validation

| Test | Command | Result |
|------|---------|--------|
| TypeCheck | `pnpm typecheck` | ✅ PASS |
| Unit Tests | `pnpm test` | ✅ PASS (observability + health tests) |
| Build | `pnpm build` | ✅ PASS |
| Docker Config | `docker compose -f infra/docker/docker-compose.prod.yml config` | ✅ PASS |

---

## Known Limitations

- **In-memory metrics**: Counters reset on API restart. For production, consider persisting to Redis.
- **Queue depth via BullMQ metadata**: `bull:{name}:meta` hash may not be populated in all BullMQ versions — gracefully falls back to 0.
- **Owner alerts require BOT_TOKEN**: Telegram alerts only fire if `BOT_TOKEN` is configured.

---

## Next Steps

1. Add Prometheus scrape config to infra/docker/docker-compose.prod.yml
2. Add Grafana dashboard JSON for these metrics
3. Consider Redis-backed metrics for durability across restarts
4. Add `/ready` check for Stripe webhook connectivity
5. Add cron job to clean up stale BullMQ job data