# 09 - Deployment Audit

## Docker Compose

### Infrastructure Services

```yaml
postgres:
  image: postgres:16-alpine
  healthcheck: pg_isready
  volumes: parapanteri_pgdata
  ports: 5433:5432

redis:
  image: redis:7-alpine
  command: redis-server --appendonly yes
  healthcheck: redis-cli ping
  ports: 6380:6379
```

✅ Healthchecks present. Data volumes named.

### Application Services

```yaml
api:     # Fastify on port 8100
bot:     # grammY on port 8101
worker:  # BullMQ workers
admin-web:  # Vite SPA on port 4173
```

All services `restart: unless-stopped` ✅

### Network

```yaml
networks:
  parapanteri_network:
    driver: bridge
```

Single bridge network, internal ✅

---

## Dockerfiles

All 4 Dockerfiles use Node.js 22 Alpine multi-stage build:
- ✅ `node:22-alpine` base
- ✅ `pnpm install --prod` for slim production image
- ✅ `pnpm build` in build stage, artifacts copied to runtime
- ✅ Non-root user for runtime (node)
- ✅ No secrets baked into images

---

## Healthchecks

| Service | Healthcheck |
|---------|-------------|
| postgres | `pg_isready` |
| redis | `redis-cli ping` |
| api | `wget http://localhost:8100/health` |
| admin-web | `wget http://localhost:4173` |
| bot | No healthcheck |
| worker | No healthcheck |

⚠️ Bot and worker have no healthcheck endpoints.

---

## Env vars and Secrets

`.env.production` template:
- `POSTGRES_PASSWORD` — must be set
- `REDIS_PASSWORD` — optional
- `JWT_SECRET` — must be 48+ random chars
- `BOT_TOKEN` — must be real token
- `STRIPE_WEBHOOK_SECRET` — must be set for Stripe
- `CRYPTO_TRC20_USDT_ADDRESS` — for crypto payments
- `TRON_API_KEY` — recommended for TronGrid

---

## Deployment Issues Found

| Issue | Severity | Notes |
|-------|----------|-------|
| Bot has no health endpoint | MEDIUM | Worker health check missing |
| No nginx for HTTPS termination | HIGH | Documented in 05_STRIPE_WEBHOOK_PRODUCTION.md |
| No backup strategy in docker-compose | MEDIUM | Backup script exists, not in compose |
| `admin-web` has no env_file | LOW | No secrets needed but should document |
| Bot needs `API_BASE_URL=http://api:8100` | ✅ | Correct in prod compose |
| Worker needs `API_BASE_URL` | ✅ | Correct |
| No resource limits (CPU/memory) | MEDIUM | No memory limits set |

---

## Dockerfile Validation

```bash
docker compose -f infra/docker/docker-compose.prod.yml config
```

✅ Valid — no syntax errors, all services resolve.

---

## Deployment Verdict

Ready to deploy with caution:
1. Set all required env vars before `docker compose up`
2. Configure HTTPS via nginx (see `docs/deployment/02_NGINX_SSL.md`)
3. Set `STRIPE_WEBHOOK_SECRET` from Stripe dashboard
4. Run `prisma migrate deploy` before starting api container
5. Get TronGrid API key for production crypto scanning