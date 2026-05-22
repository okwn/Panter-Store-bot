# 06 - Observability and Operations Audit

## Health Endpoints

### GET /health (Liveness) ✅
- **File:** `apps/api/src/index.ts:36-44`
- Checks: DB ping only
- Returns `{ status: 'ok' | 'degraded' }`
- **Purpose:** Kubernetes liveness probe

### GET /ready (Readiness) ✅
- **File:** `apps/api/src/index.ts:46-83`
- Checks: DB + Redis + BOT_TOKEN
- Returns `{ ready: boolean, checks: {...}, timestamp }`
- **Returns 503 if any check fails**
- **Purpose:** Kubernetes readiness probe + startup validation

### Redis Down Scenario ✅
- **File:** `apps/api/src/index.ts:60-68`
- If Redis ping fails → `checks.redis = 'error'` + `allHealthy = false`
- `/ready` returns 503 → Kubernetes removes pod from service
- No silent data corruption possible since queue requires Redis

---

## Prometheus Metrics

### Exposed Endpoint ✅
- `GET /metrics` — `prom-client` default registry
- Returns Prometheus text format

### Custom Metrics ✅
| Metric | Type | Incremented On |
|--------|------|----------------|
| `payments_confirmed_total` | Counter | Stripe webhook confirmed |
| `payments_failed_total` | Counter | Stripe payment_intent.payment_failed |
| `deliveries_success_total` | Counter | Successful delivery |
| `deliveries_failed_total` | Counter | Failed delivery |
| `crypto_scans_total` | Counter | Worker crypto scan |
| `ad_posts_success_total` | Counter | Successful ad send |
| `ad_posts_failed_total` | Counter | Failed ad send |
| `http_requests_total` | Counter | HTTP requests (labels: method, path, status) |
| `http_request_duration_seconds` | Histogram | HTTP request duration |
| `last_delivery_processed` | Gauge | Timestamp of last delivery |
| `last_crypto_scan` | Gauge | Timestamp of last crypto scan |

### Observability Tests ✅
```
apps/api/src/__tests__/observability.test.ts — 29 tests
- Metrics exist and increment correctly
- Health/ready endpoints return correct format
- Redis down scenario → /ready returns 503
```

---

## Structured Logging

### Implementation ✅
- **File:** `apps/api/src/lib/structured-logger.ts`
- Uses Fastify built-in logger
- Log levels from env: `LOG_LEVEL` (default: info)
- **Format:** JSON `{ level, time, msg, ...context }`

### What is Logged ✅
- Request/response logs ( Fastify)
- Payment confirmations with non-sensitive metadata
- Delivery results (with redacted errors)
- Crypto scan results (counts, not amounts)
- Admin actions (audit events)

### What is NOT Logged ✅
- Payment card numbers (Stripe handles)
- Admin passwords
- Stock content (decrypted secrets)
- Telegram bot tokens in plain text
- Stripe secret key

---

## Telegram Failure Handling

### Delivery Retry ✅
- BullMQ with exponential backoff: 10s → 20s → 40s → 80s → 160s
- Max 5 attempts
- After 5 failures: `NEEDS_MANUAL_REVIEW` + admin alert

### Admin Alerts ✅
**File:** `apps/api/src/lib/owner-alerts.ts`

| Alert | Trigger | Severity |
|-------|---------|----------|
| Delivery failed max retries | `alertDeliveryFailed()` | critical |
| Crypto scanner consecutive failures | `alertCryptoScannerFailed()` | critical |
| Stripe webhook signature spike | `alertStripeWebhookSignatureSpike()` | critical |
| Redis unavailable | `alertRedisUnavailable()` | warning |
| Worker heartbeat stale | `alertWorkerHeartbeatStale()` | critical |

**Debounce:** Same alert not sent more than once per 5 minutes

---

## Worker Observability

### Heartbeat ✅
- Worker writes to Redis every 15 seconds
- Key: `worker:heartbeat` = ISO timestamp
- Keys: `crypto:scanner:lastRun`, `ad:scheduler.lastRun`, `delivery:lastProcessed`

### Worker Crash Detection ✅
- If heartbeat not updated → stale alert after 120 seconds
- Admin notified via Telegram

---

## Alert Debounce Logic
**File:** `apps/api/src/lib/owner-alerts.ts:24-30`
```typescript
// Don't repeat same alert within 5 minutes
if (now - lastAlertTime[key] < 5 * 60 *  1000) return;
```

---

## Gap: No Request ID Tracing
- Fastify request ID plugin not shown as registered
- Distributed tracing would require OpenTelemetry integration
- **Minor:** Logs don't include request ID for correlation

---

## Test Results
```
apps/api/src/__tests__/observability.test.ts — 29 PASS
apps/api/src/__tests__/health-endpoints.test.ts — 13 PASS
```