# 11 - Production Commands

## Pre-Deployment

```bash
# 1. Verify all fixes are applied
pnpm typecheck && pnpm test && pnpm build

# 2. Validate docker compose config
docker compose -f infra/docker/docker-compose.prod.yml config

# 3. Run Prisma migrations (on a db backup first!)
# WARNING: Backup before any migration
docker exec parapanteri_postgres pg_dump -U parapanteri_user parapanteri_db > backup_pre_migrate_$(date +%Y%m%d_%H%M%S).sql
pnpm db:migrate:deploy

# 4. Check Redis is running with AOF
docker exec parapanteri_redis redis-cli -a "$REDIS_PASSWORD" info persistence
# Expected: aofragenabled = yes
```

## Starting Production

```bash
# From project root with .env.production in same dir
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production up -d

# Verify all containers healthy
docker compose -f infra/docker/docker-compose.prod.yml ps

# Check API health
curl -s http://localhost:8100/health | jq .

# Check readiness (all dependencies)
curl -s http://localhost:8100/ready | jq .

# Check Prometheus metrics
curl -s http://localhost:8100/metrics | head -30

# Check admin-web is responding
curl -s -o /dev/null -w "%{http_code}" http://localhost:4173
```

## Logs

```bash
# All services
docker compose -f infra/docker/docker-compose.prod.yml logs -f

# API only
docker compose -f infra/docker/docker-compose.prod.yml logs -f api

# Bot only
docker compose -f infra/docker/docker-compose.prod.yml logs -f bot

# Worker only
docker compose -f infra/docker/docker-compose.prod.yml logs -f worker

# Last 100 lines of postgres
docker compose -f infra/docker/docker-compose.prod.yml logs --tail=100 postgres
```

## Database Operations

```bash
# Backup PostgreSQL (run before migrations or destructive operations)
./infra/scripts/backup-all.sh
# Or just PostgreSQL:
./infra/scripts/backup-postgres.sh

# Connect to PostgreSQL shell
docker compose -f infra/docker/docker-compose.prod.yml exec postgres psql -U parapanteri_user -d parapanteri_db

# Run Prisma migrations (production - runs inside api container)
pnpm prod:migrate

# Check migration status
pnpm prod:migrate:status

# Common Prisma commands (run from host, not inside container)
pnpm db:migrate:deploy  # Development only — use pnpm prod:migrate in production
pnpm db:generate        # After schema changes
pnpm db:seed            # Development only — NEVER in production
```

## Redis Operations

```bash
# Connect to Redis CLI
docker exec -it parapanteri_redis redis-cli -a "$REDIS_PASSWORD"

# Check Redis info
docker exec parapanteri_redis redis-cli -a "$REDIS_PASSWORD" info

# Monitor Redis commands (debug)
docker exec parapanteri_redis redis-cli -a "$REDIS_PASSWORD" monitor

# Flush Redis (CAREFUL - destroys all queues and rate limit data)
docker exec parapanteri_redis redis-cli -a "$REDIS_PASSWORD" flushall

# Check delivery queue length
docker exec parapanteri_redis redis-cli -a "$REDIS_PASSWORD" llen bull:delivery
```

## Worker Operations

```bash
# Check worker is running
docker compose -f infra/docker/docker-compose.prod.yml ps worker

# Check worker logs for heartbeat
docker compose -f infra/docker/docker-compose.prod.yml logs --tail=20 worker | grep -i heartbeat

# Manually trigger crypto scan (for testing)
curl -X POST http://localhost:8100/api/v1/admin/crypto/scan \
  -H "Authorization: Bearer $ADMIN_TOKEN"

# Check due ad campaigns
curl -s http://localhost:8100/api/v1/admin/ads/campaigns/due \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

## Bot Operations

```bash
# Check bot is running
docker compose -f infra/docker/docker-compose.prod.yml ps bot

# Check bot logs for errors
docker compose -f infra/docker/docker-compose.prod.yml logs --tail=50 bot | grep -i error

# Test bot token is valid
curl -s "https://api.telegram.org/bot$BOT_TOKEN/getMe" | jq .
```

## Restart Operations

```bash
# Restart a specific service (keeps data)
docker compose -f infra/docker/docker-compose.prod.yml restart api
docker compose -f infra/docker/docker-compose.prod.yml restart worker

# Full restart (all services)
docker compose -f infra/docker/docker-compose.prod.yml restart

# Stop (does not remove data)
docker compose -f infra/docker/docker-compose.prod.yml down

# Complete shutdown (keeps volumes)
docker compose -f infra/docker/docker-compose.prod.yml down -v

# Nuclear option - destroys EVERYTHING (irreversible)
docker compose -f infra/docker/docker-compose.prod.yml down -v --rmi all
```

## Backup Commands

```bash
# Backup PostgreSQL with timestamp
./infra/scripts/backup-postgres.sh
# Output: /var/backups/parapanteri/parapanteri_db_YYYYMMDD_HHMMSS.sql.gz

# Backup Redis AOF
./infra/scripts/backup-redis-aof.sh
# Output: /var/backups/parapanteri/parapanteri_redis_aof_YYYYMMDD_HHMMSS.aof.gz

# Backup everything (pg + redis) with logging
./infra/scripts/backup-all.sh
# Logs to: /var/backups/parapanteri/logs/backup_all_TIMESTAMP.log

# Restore PostgreSQL (WARNING: overwrites data)
./infra/scripts/restore-postgres.sh /var/backups/parapanteri/parpanteri_db_YYYYMMDD_HHMMSS.sql.gz
```

## Migration Operations

```bash
# Run Prisma migrations in production (inside api container)
pnpm prod:migrate

# Check migration status
pnpm prod:migrate:status

# IMPORTANT: Always backup before running migrations!
./infra/scripts/backup-postgres.sh
pnpm prod:migrate
```

## Health Checks

```bash
# Kubernetes-style readiness check
curl -s http://localhost:8100/ready | jq .

# Expected output when healthy:
# {
#   "ready": true,
#   "checks": {
#     "db": "ok",
#     "redis": "ok",
#     "botToken": "ok"
#   },
#   "timestamp": "..."
# }

# Check all containers are running
docker compose -f infra/docker/docker-compose.prod.yml ps

# Verify Prometheus metrics
curl -s http://localhost:8100/metrics | grep -E "payments_confirmed|deliveries_success|crypto_scans"
```

## Troubleshooting

```bash
# API not starting - check logs
docker compose -f infra/docker/docker-compose.prod.yml logs api | tail -50

# Database connection failed - check DATABASE_URL
docker compose -f infra/docker/docker-compose.prod.yml logs api | grep -i "database"

# Redis connection failed - check REDIS_URL
docker compose -f infra/docker/docker-compose.prod.yml logs api | grep -i "redis"

# Bot not responding - verify BOT_TOKEN
curl -s "https://api.telegram.org/bot$BOT_TOKEN/getMe" | jq .

# Stripe webhook not working - check STRIPE_WEBHOOK_SECRET
docker compose -f infra/docker/docker-compose.prod.yml logs api | grep -i "webhook"

# Delivery not working - check delivery queue
docker exec parapanteri_redis redis-cli -a "$REDIS_PASSWORD" llen bull:delivery

# Check for failed jobs
docker exec parapanteri_redis redis-cli -a "$REDIS_PASSWORD" lrange bull:delivery:failed 0 -1
```