# Ubuntu 24.04 Production Deployment Guide

> Complete step-by-step guide for deploying Para Panteri Store Bot on a fresh Ubuntu 24.04 server.

---

## Prerequisites

- Ubuntu 24.04 LTS server (fresh install recommended)
- SSH access with sudo privileges
- Domain name pointed to your server's IP (for TLS/SSL)
- At least 2GB RAM, 20GB disk space

---

## 1. Initial Server Setup

### 1.1 Update System Packages

```bash
sudo apt update && sudo apt upgrade -y
```

### 1.2 Install Essential Packages

```bash
sudo apt install -y curl wget git ufw fail2ban unzip
```

### 1.3 Create Deployment User

```bash
sudo adduser deploy
sudo usermod -aG docker deploy
sudo mkdir -p /home/deploy
sudo chown deploy:deploy /home/deploy
```

### 1.4 Configure Firewall

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow ssh
sudo ufw allow 80/tcp   # HTTP
sudo ufw allow 443/tcp  # HTTPS
sudo ufw enable
```

### 1.5 Install Docker

```bash
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
newgrp docker
```

---

## 2. Install Docker Compose

```bash
DOCKER_CONFIG=${DOCKER_CONFIG:-$HOME/.docker}
mkdir -p $DOCKER_CONFIG/cli-plugins
curl -SL https://github.com/docker/compose/releases/download/v2.24.0/docker-compose-linux-x86_64 \
  -o $DOCKER_CONFIG/cli-plugins/docker-compose
chmod +x $DOCKER_CONFIG/cli-plugins/docker-compose
docker compose version
```

---

## 3. Project Setup

### 3.1 Clone Repository

```bash
cd /home/deploy
git clone https://github.com/yourusername/parapanteri-magaza-botu.git
cd parapanteri-magaza-botu
```

### 3.2 Create Production Environment File

```bash
cp .env.production.example .env.production
nano .env.production
```

**Fill in all required values:**

```env
# REQUIRED - Generate strong passwords
POSTGRES_PASSWORD=<generate with: openssl rand -base64 32>
REDIS_PASSWORD=<generate with: openssl rand -base64 32>
JWT_SECRET=<generate with: openssl rand -base64 48>

# REQUIRED - Telegram Bot
BOT_TOKEN=1234567890:xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
OWNER_TELEGRAM_ID=123456789
ADMIN_TELEGRAM_IDS=123456789,987654321

# REQUIRED - Stripe (get from https://dashboard.stripe.com)
STRIPE_SECRET_KEY=sk_live_xxxxxxxxxxxxxx
STRIPE_WEBHOOK_SECRET=whsec_xxxxxxxxxxxxxx
STRIPE_SUCCESS_URL=https://api.yourdomain.com/success
STRIPE_CANCEL_URL=https://api.yourdomain.com/cancel

# REQUIRED - Crypto (USDT TRC20 wallet)
CRYPTO_TRC20_USDT_ADDRESS=your_trc20_wallet_address
TRON_API_BASE_URL=https://api.trongrid.io
TRON_API_KEY=your_trongrid_api_key

# REQUIRED - Public URLs
PUBLIC_BASE_URL=https://api.yourdomain.com

# REQUIRED - Admin credentials
ADMIN_USERNAME=admin
ADMIN_PASSWORD=<strong_password>
```

---

## 4. Build Docker Images

```bash
# As deploy user
cd /home/deploy/parapanteri-magaza-botu
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production build
```

This builds all 4 application images (api, bot, worker, admin-web).

---

## 5. Database Migration

```bash
# Run database migrations
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production run --rm api \
  node node_modules/.bin/prisma migrate deploy

# Or use the Makefile equivalent
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production run --rm api \
  sh -c "npx prisma migrate deploy"
```

**⚠️ Important:** Always backup before running migrations in production.

---

## 6. Start Services

```bash
# Start all services
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production up -d

# Check status
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production ps

# View logs
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production logs -f
```

**Expected containers running:**
- `parapanteri_postgres` - PostgreSQL 16 database
- `parapanteri_redis` - Redis 7 cache
- `parapanteri_api` - Fastify API server (port 8100 internal)
- `parapanteri_bot` - Telegram bot
- `parapanteri_worker` - Background job processor
- `parapanteri_admin_web` - Vite preview server (port 4173 internal)

---

## 7. Verify Services

### 7.1 Check API Health

```bash
docker exec parapanteri_api wget -q --spider http://localhost:8100/health && echo "API: OK" || echo "API: FAIL"
docker exec parapanteri_api wget -q --spider http://localhost:8100/ready && echo "READY: OK" || echo "READY: FAIL"
```

### 7.2 Check Bot

```bash
docker logs parapanteri_bot 2>&1 | tail -20
# Look for: "Bot @username initialized" and "Starting bot..."
```

### 7.3 Check Worker

```bash
docker logs parapanteri_worker 2>&1 | tail -20
# Look for: "Worker connected to database" and "Worker is running"
```

---

## 8. Nginx Setup

> Skip if using a different reverse proxy (Caddy, Traefik, etc.)

### 8.1 Install Nginx

```bash
sudo apt install -y nginx
```

### 8.2 Configure Site

```bash
# Copy configuration
sudo cp infra/nginx/parapanteri-store-bot.conf /etc/nginx/sites-available/parapanteri-store-bot.conf

# Edit with your domain
sudo nano /etc/nginx/sites-available/parapanteri-store-bot.conf
# Replace: api.yourdomain.com and admin.yourdomain.com

# Enable site
sudo ln -sf /etc/nginx/sites-available/parapanteri-store-bot.conf /etc/nginx/sites-enabled/

# Test configuration
sudo nginx -t

# Reload nginx
sudo systemctl reload nginx
```

### 8.3 Request Let's Encrypt Certificate

```bash
sudo apt install -y certbot python3-certbot-nginx

# Stop nginx temporarily for certbot
sudo systemctl stop nginx

# Obtain certificates (replace with your domains)
sudo certbot certonly --standalone -d api.yourdomain.com -d admin.yourdomain.com

# Restart nginx
sudo systemctl start nginx

# Test auto-renewal
sudo certbot renew --dry-run
```

### 8.4 Update Nginx for SSL

Edit `/etc/nginx/sites-available/parapanteri-store-bot.conf` and uncomment the SSL sections:

```nginx
listen 443 ssl http2;
# ssl_certificate     /etc/letsencrypt/.../fullchain.pem;
# ssl_certificate_key /etc/letsencrypt/.../privkey.pem;
```

Then uncomment the HTTP → HTTPS redirect:

```nginx
return 301 https://$host$request_uri;
```

---

## 9. Backup Setup

### 9.1 Create Backup Directory

```bash
sudo mkdir -p /var/backups/parapanteri
sudo chown deploy:deploy /var/backups/parapanteri
```

### 9.2 Make Scripts Executable

```bash
chmod +x infra/scripts/backup-postgres.sh
chmod +x infra/scripts/restore-postgres.sh
```

### 9.3 Test Backup

```bash
./infra/scripts/backup-postgres.sh
```

### 9.4 Setup Cron Job

```bash
# Add to crontab - backup daily at 3 AM
crontab -e

# Add this line:
0 3 * * * /home/deploy/parapanteri-magaza-botu/infra/scripts/backup-postgres.sh >> /var/log/parapanteri_backup.log 2>&1
```

---

## 10. Monitoring & Logs

### 10.1 View All Logs

```bash
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production logs -f
```

### 10.2 View Specific Service

```bash
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production logs -f api
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production logs -f bot
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production logs -f worker
```

### 10.3 Restart Services

```bash
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production restart
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production restart api
```

---

## 11. Updating Application

### 11.1 Pull Latest Code

```bash
git pull origin main
```

### 11.2 Rebuild Images

```bash
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production build
```

### 11.3 Run Migrations (if any)

```bash
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production run --rm api \
  sh -c "npx prisma migrate deploy"
```

### 11.4 Restart Services

```bash
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production up -d
```

---

## 12. Volume Locations

| Volume | Host Path | Container Path |
|--------|-----------|---------------|
| PostgreSQL data | Docker named volume `parapanteri_pgdata` | `/var/lib/postgresql/data` |
| Redis data | Docker named volume `parapanteri_redisdata` | `/data` |

To inspect volumes:

```bash
docker volume inspect parapanteri_pgdata
docker volume inspect parapanteri_redisdata
```

---

## 13. Troubleshooting

### Bot not starting

```bash
# Check logs
docker logs parapanteri_bot 2>&1

# Common cause: Invalid BOT_TOKEN
# Verify BOT_TOKEN is correct in .env.production
```

### API returns 500

```bash
# Check API logs
docker logs parapanteri_api 2>&1 | tail -50

# Common causes:
# - DATABASE_URL incorrect
# - Prisma migrations not run
# - Redis not connected
```

### Redis connection errors

```bash
# Check Redis is running
docker exec parapanteri_redis redis-cli -a <REDIS_PASSWORD> ping

# Should return: PONG
```

### Database migration fails

```bash
# Backup first!
./infra/scripts/backup-postgres.sh

# Then check migration status
docker exec parapanteri_api npx prisma migrate status
```

---

## Next Steps

1. **Configure Stripe Webhook** - See [03_STRIPE_WEBHOOK_PRODUCTION.md](./03_STRIPE_WEBHOOK_PRODUCTION.md)
2. **Setup Crypto Scanner** - See [06_CRYPTO_SCANNER_PRODUCTION_NOTES.md](./06_CRYPTO_SCANNER_PRODUCTION_NOTES.md)
3. **Verify Deployment** - Run through [PRODUCTION_CHECKLIST.md](./PRODUCTION_CHECKLIST.md)