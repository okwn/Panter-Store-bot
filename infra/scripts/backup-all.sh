#!/usr/bin/env bash
# ============================================================
# Backup everything for Para Panteri Store Bot
# Runs postgres + redis backups in sequence
# Usage: ./backup-all.sh [postgres_container] [redis_container]
# ============================================================

set -euo pipefail

PG_CONTAINER="${1:-parapanteri_postgres}"
REDIS_CONTAINER="${2:-parapanteri_redis}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/parapanteri}"
LOG_DIR="${BACKUP_DIR}/logs"
RETENTION_DAYS="${RETENTION_DAYS:-7}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "=========================================="
echo "Para Panteri - Full System Backup"
echo "=========================================="
echo "Postgres container: ${PG_CONTAINER}"
echo "Redis container:    ${REDIS_CONTAINER}"
echo "Backup directory:   ${BACKUP_DIR}"
echo "=========================================="

mkdir -p "${LOG_DIR}"
BACKUP_TIMESTAMP=$(date +%Y%m%d_%H%M%S)
LOG_FILE="${LOG_DIR}/backup_all_${BACKUP_TIMESTAMP}.log"

log() {
    local msg="[$(date '+%Y-%m-%d %H:%M:%S')] $1"
    echo "${msg}" | tee -a "${LOG_FILE}"
}

log "===== Starting full backup ====="

# ===== PostgreSQL Backup =====
log "--- PostgreSQL backup starting ---"
POSTGRES_START=$(date +%s)
if "${SCRIPT_DIR}/backup-postgres.sh" "${PG_CONTAINER}" > "${LOG_DIR}/pg_backup_${BACKUP_TIMESTAMP}.log" 2>&1; then
    log "PostgreSQL backup: SUCCESS"
else
    log "PostgreSQL backup: FAILED (see ${LOG_DIR}/pg_backup_${BACKUP_TIMESTAMP}.log)"
fi
POSTGRES_END=$(date +%s)
POSTGRES_DURATION=$((POSTGRES_END - POSTGRES_START))
log "PostgreSQL backup duration: ${POSTGRES_DURATION}s"

# ===== Redis AOF Backup =====
log "--- Redis AOF backup starting ---"
REDIS_START=$(date +%s)
if "${SCRIPT_DIR}/backup-redis-aof.sh" "${REDIS_CONTAINER}" > "${LOG_DIR}/redis_backup_${BACKUP_TIMESTAMP}.log" 2>&1; then
    log "Redis AOF backup: SUCCESS"
else
    log "Redis AOF backup: FAILED (see ${LOG_DIR}/redis_backup_${BACKUP_TIMESTAMP}.log)"
fi
REDIS_END=$(date +%s)
REDIS_DURATION=$((REDIS_END - REDIS_START))
log "Redis AOF backup duration: ${REDIS_DURATION}s"

# ===== Verify backups =====
log "--- Verifying backups ---"
PG_BACKUP=$(find "${BACKUP_DIR}" -name "parapanteri_db_*.sql.gz" -mtime -1 | head -1)
REDIS_BACKUP=$(find "${BACKUP_DIR}" -name "parapanteri_redis_aof_*.aof.gz" -mtime -1 | head -1)

if [ -n "${PG_BACKUP}" ]; then
    PG_SIZE=$(du -h "${PG_BACKUP}" | cut -f1)
    log "Latest PG backup: ${PG_BACKUP} (${PG_SIZE})"
else
    log "WARNING: No recent PostgreSQL backup found"
fi

if [ -n "${REDIS_BACKUP}" ]; then
    REDIS_SIZE=$(du -h "${REDIS_BACKUP}" | cut -f1)
    log "Latest Redis backup: ${REDIS_BACKUP} (${REDIS_SIZE})"
else
    log "WARNING: No recent Redis backup found"
fi

# ===== Cleanup old logs =====
find "${LOG_DIR}" -name "backup_all_*.log" -mtime "+${RETENTION_DAYS}" -delete

log "===== Full backup complete ====="
echo ""
echo "Log file: ${LOG_FILE}"