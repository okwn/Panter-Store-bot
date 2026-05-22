# Backup and Restore Guide

> How to backup, restore, and verify PostgreSQL data for Para Panteri Store Bot.

---

## Overview

PostgreSQL data is stored in a Docker named volume `parapanteri_pgdata`. Redis data is in `parapanteri_redisdata`.

**Backup Schedule (Recommended):**
- Daily automatic backups via cron
- Retain 14 days of backups
- Weekly full backup copy to external storage (optional)

---

## Backup Locations

| Type | Location |
|------|----------|
| PostgreSQL backups | `/var/backups/parapanteri/` |
| PostgreSQL volume | Docker named volume `parapanteri_pgdata` |
| Redis volume | Docker named volume `parapanteri_redisdata` |
| PostgreSQL backup script | `infra/scripts/backup-postgres.sh` |
| PostgreSQL restore script | `infra/scripts/restore-postgres.sh` |
| Redis AOF backup script | `infra/scripts/backup-redis-aof.sh` |
| Combined backup script | `infra/scripts/backup-all.sh` |
| Bot healthcheck script | `infra/scripts/healthcheck-bot.sh` |
| Worker healthcheck script | `infra/scripts/healthcheck-worker.sh` |

---

## Manual Backup

### 1. Create Backup Directory

```bash
sudo mkdir -p /var/backups/parapanteri
sudo chown $(id -u):$(id -g) /var/backups/parapanteri
```

### 2. Run Backup

```bash
./infra/scripts/backup-postgres.sh
```

**Output:**
```
==========================================
Para Panteri - PostgreSQL Backup
==========================================
Container: parapanteri_postgres
Timestamp: 20260115_030000
==========================================
Starting backup...
Backup created: /var/backups/parapanteri/parapanteri_db_20260115_030000.sql.gz (2.4M)
Cleaning up backups older than 14 days...
Current backups:
  parapanteri_db_20260115_030000.sql.gz
  parapanteri_db_20260114_030000.sql.gz
==========================================
Backup complete successfully
==========================================
```

### 3. Verify Backup

```bash
# Check file exists and has content
ls -lh /var/backups/parapanteri/

# Test integrity
gunzip -t /var/backups/parapanteri/parapanteri_db_latest.sql.gz

# Preview contents (optional)
zcat /var/backups/parapanteri/parapanteri_db_20260115_030000.sql.gz | head -20
```

---

## Restore from Backup

### ⚠️ WARNING

**Restore will PERMANENTLY delete all current data and replace it with the backup!**

### 1. List Available Backups

```bash
ls -lh /var/backups/parapanteri/
```

### 2. Run Restore

```bash
# Replace with your backup file path
./infra/scripts/restore-postgres.sh /var/backups/parapanteri/parapanteri_db_20260115_030000.sql.gz
```

**Interactive confirmation:**
```
==========================================
Para Panteri - PostgreSQL Restore
==========================================
Container: parapanteri_postgres
Database:  parpanteri_db
==========================================
Backup file: /var/backups/parapanteri/parapanteri_db_20260115_030000.sql.gz (2.4M)

⚠️  WARNING: This will OVERWRITE the current database!
⚠️  All existing data will be permanently deleted.

Type 'yes' to confirm: yes

Starting restore...
Restore complete successfully
==========================================
```

### 3. Restart Application Containers

```bash
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production restart api bot worker
```

---

## Redis AOF Backup

Redis data is persisted via AOF (Append Only File) to the `parapanteri_redisdata` volume.

### Manual AOF Backup

```bash
./infra/scripts/backup-redis-aof.sh
```

**Output:**
```
==========================================
Para Panteri - Redis AOF Backup
==========================================
Container: parapanteri_redis
Timestamp: 20260115_030000
==========================================
AOF file size: 4.2M
Backup created: /var/backups/parapanteri/parapanteri_redis_aof_20260115_030000.aof.gz (1.1M)
Cleaning up backups older than 14 days...
Current backups:
  parapanteri_redis_aof_20260115_030000.aof.gz
==========================================
Redis AOF backup complete successfully
==========================================
```

### Restore Redis AOF

```bash
# Stop Redis container
docker compose -f infra/docker/docker-compose.prod.yml stop redis

# Copy AOF file to container
docker cp /var/backups/parapanteri/parapanteri_redis_aof_latest.aof.gz parapanteri_redis:/tmp/appendonly.aof.gz

# Extract and replace (inside container)
docker exec parapanteri_redis sh -c 'gunzip -c /tmp/appendonly.aof.gz > /data/appendonly.aof'

# Restart Redis
docker compose -f infra/docker/docker-compose.prod.yml start redis
```

### Redis Backup Note

Redis is used for BullMQ job queues (payment checks, deliveries, ad campaigns) and bot session data. On a full disaster, queues can be rebuilt from the database. The AOF backup is for point-in-time recovery.

---

## Automated Backup via Cron

### 1. Edit Crontab

```bash
crontab -e
```

### 2. Add Backup Schedule

```cron
# Daily backup at 3 AM
0 3 * * * /home/deploy/parapanteri-magaza-botu/infra/scripts/backup-postgres.sh >> /var/log/parapanteri_backup.log 2>&1
```

### 3. Verify Cron

```bash
crontab -l
```

---

## Backup to External Storage (Optional)

For additional safety, copy backups to external storage (S3, remote server, etc.):

### Option A: Rsync to Remote Server

```bash
# Add to crontab after backup
0 4 * * * rsync -avz /var/backups/parapanteri/ backup@remote-server:/backups/parapanteri/
```

### Option B: Upload to S3

```bash
# Install AWS CLI
pip install awscli

# Configure (one-time)
aws configure

# Add to script (after line "echo Backup complete successfully")
aws s3 cp "${BACKUP_FILE}" s3://your-bucket/parapanteri/backups/
```

---

## Disaster Recovery Checklist

If you need to rebuild from scratch:

1. **Stop all containers**
   ```bash
   docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production down
   ```

2. **Remove volumes** (⚠️ This deletes all data!)
   ```bash
   docker volume rm parapanteri_pgdata parapanteri_redisdata
   ```

3. **Start fresh containers**
   ```bash
   docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production up -d
   ```

4. **Wait for health checks**
   ```bash
   docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production ps
   ```

5. **Run migrations**
   ```bash
   docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production run --rm api \
     npx prisma migrate deploy
   ```

6. **Restore database backup**
   ```bash
   ./infra/scripts/restore-postgres.sh /path/to/latest/backup.sql.gz
   ```

7. **Restart all services**
   ```bash
   docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production restart
   ```

8. **Verify**
   ```bash
   docker exec parapanteri_api wget -q --spider http://localhost:8100/health && echo "OK"
   ```

---

## Volume Inspection

To find where Docker volumes are stored on the host:

```bash
# Find volume mount point
docker volume inspect parapanteri_pgdata
```

Example output:
```json
[
    {
        "Name": "parapanteri_pgdata",
        "Mountpoint": "/var/lib/docker/volumes/parapanteri_pgdata/_data"
    }
]
```

---

## Backup Retention

The backup script automatically removes backups older than 14 days. To change this:

```bash
# Set custom retention (e.g., 30 days)
export RETENTION_DAYS=30
./infra/scripts/backup-postgres.sh
```

Or edit the crontab line:
```cron
0 3 * * * RETENTION_DAYS=30 /home/deploy/parapanteri-magaza-botu/infra/scripts/backup-postgres.sh >> /var/log/parapanteri_backup.log 2>&1
```