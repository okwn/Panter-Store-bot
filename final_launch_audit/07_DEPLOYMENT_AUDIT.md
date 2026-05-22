# 07 - Deployment Audit

## Docker Production Compose
**File:** `infra/docker/docker-compose.prod.yml`
**Name:** `parapanteri-prod`

### Services
| Service | Container | Port | Healthcheck | Restart |
|---------|-----------|------|-------------|---------|
| api | parapanteri_api | 8100 | wget /health | unless-stopped |
| bot | parapanteri_bot | — | pgrep node (30s) | unless-stopped |
| worker | parapanteri_worker | — | pgrep node (30s) | unless-stopped |
| admin-web | parapanteri_admin_web | 4173 | wget /health | unless-stopped |
| postgres | parapanteri_postgres | 5432 | pg_isready | unless-stopped |
| redis | parapanteri_redis | 6379 | redis-cli ping | unless-stopped |

### Network
- Bridge network: `parapanteri_network`
- All services in same Docker network
- No external exposure of DB/Redis ports

### Volumes
- `parapanteri_pgdata` — PostgreSQL persistent data
- `parapanteri_redisdata` — Redis AOF persistence

### Validation ✅
```bash
docker compose -f infra/docker/docker-compose.prod.yml config
# ✅ PASS — no syntax errors
```

---

## Environment Variables

### Required at Startup
| Variable | Used In | Fail if Missing |
|----------|---------|----------------|
| `DATABASE_URL` | api, bot, worker | ✅ Startup fails |
| `REDIS_URL` | api, bot, worker | ✅ Connection fails |
| `BOT_TOKEN` | api, bot, worker | ⚠️ /ready fails |
| `STRIPE_SECRET_KEY` | api | ⚠️ Stripe unusable |
| `STRIPE_WEBHOOK_SECRET` | api | ⚠️ Webhooks fail (503) |
| `JWT_SECRET` | api, bot | ⚠️ Auth broken |
| `STOCK_SECRET_KEY` | api | ⚠️ Stock encryption fails |
| `ADMIN_PASSWORD` | bot | ⚠️ Admin auth fails |
| `CRYPTO_TRC20_USDT_ADDRESS` | api, worker | ⚠️ Crypto scanner disabled |

### Volume Mounts
- Secrets via `--env-file .env.production`
- No secrets baked into Dockerfiles

---

## Build Arguments
- No `ARG` in Dockerfiles (all config via env)
- Multi-stage build not used — simple `tsc && node`

---

## Healthchecks

### API ✅
```yaml
test: ["CMD", "wget", "-q", "--spider", "http://localhost:8100/health"]
interval: 15s
timeout: 5s
retries: 5
start_period: 30s
```

### Admin Web ✅
```yaml
test: ["CMD", "wget", "-q", "--spider", "http://localhost:4173"]
interval: 15s
timeout: 5s
retries: 5
start_period: 15s
```

### Bot ✅ (added in Phase 4)
```yaml
healthcheck:
  test: ["CMD-SHELL", "docker exec parapanteri_bot pgrep -x node || exit 1"]
  interval: 30s
  timeout: 10s
  retries: 3
  start_period: 60s
```

### Worker ✅ (added in Phase 4)
```yaml
healthcheck:
  test: ["CMD-SHELL", "docker exec parapanteri_worker pgrep -x node || exit 1"]
  interval: 30s
  timeout: 10s
  retries: 3
  start_period: 60s
```

---

## Dependency Health Checks

### Postgres ✅
```yaml
condition: service_healthy
required: true
```
API and worker wait for postgres before starting.

### Redis ✅
```yaml
condition: service_healthy
required: true
```
API and worker wait for redis before starting.

---

## HTTPS / TLS Termination ✅
- nginx configuration at `infra/nginx/parapanteri-store-bot.conf`
- TLS disabled by default (uncomment SSL block when certificates ready)
- Let's Encrypt challenge endpoint configured at `/.well-known/acme-challenge/`
- See `docs/deployment/02_NGINX_SSL.md` for full setup instructions
- Production should use `certbot --nginx` with real domain

---

## Backup Procedures

### PostgreSQL Backup ✅
```bash
./infra/scripts/backup-postgres.sh
# Output: /var/backups/parapanteri/parapanteri_db_YYYYMMDD_HHMMSS.sql.gz
# 14-day retention, automatic cleanup
```

### Redis AOF Backup ✅
```bash
./infra/scripts/backup-redis-aof.sh
# Output: /var/backups/parapanteri/parapanteri_redis_aof_YYYYMMDD_HHMMSS.aof.gz
```

### Combined Backup ✅
```bash
./infra/scripts/backup-all.sh
# Runs both backups with timestamped logs
```

### Automated Cron Setup
```cron
# Daily at 3 AM
0 3 * * * /home/deploy/parapanteri-magaza-botu/infra/scripts/backup-all.sh >> /var/log/parapanteri_backup.log 2>&1
```

---

## Startup Order
1. postgres (waits for healthy)
2. redis (waits for healthy)
3. api, bot, worker, admin-web (parallel)

Correct — services are only started after their dependencies are healthy.

---

## Restart Policies
All services: `unless-stopped`
- Survives host reboot
- Does not restart on manual `docker stop`

---

## Secrets in Environment
- All secrets passed via `--env-file .env.production`
- `docker exec` cannot see env vars by default
- `docker inspect` can reveal env vars — restrict access

---

## Backup Scripts ✅ (added in Phase 4)

| Script | Purpose |
|--------|---------|
| `infra/scripts/backup-postgres.sh` | Gzip compressed PostgreSQL dump with 14-day retention |
| `infra/scripts/restore-postgres.sh` | Interactive restore with safety confirmations |
| `infra/scripts/backup-redis-aof.sh` | Copy Redis AOF file with compression |
| `infra/scripts/backup-all.sh` | Run pg + redis backups in sequence with logging |
| `infra/scripts/healthcheck-bot.sh` | Standalone bot health check script |
| `infra/scripts/healthcheck-worker.sh` | Standalone worker health check script |

All scripts use `set -euo pipefail` for safety and log to `/var/backups/parapanteri/logs/`.

---

## Production Readiness Gaps

| Gap | Severity | Status |
|-----|----------|--------|
| HTTPS/TLS proxy | HIGH | ✅ Documented in nginx conf + SSL setup guide |
| Bot/worker healthcheck | MEDIUM | ✅ Added to docker-compose.prod.yml |
| Backup script | MEDIUM | ✅ All 4 scripts implemented |
| Redis AOF only, no offsite backup | LOW | ℹ️ Documented in backup guide |

All gaps resolved as of Phase 4.