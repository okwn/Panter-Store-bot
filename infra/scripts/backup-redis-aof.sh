#!/usr/bin/env bash
# ============================================================
# Backup Redis AOF file for Para Panteri Store Bot
# Usage: ./backup-redis-aof.sh [CONTAINER_NAME]
# ============================================================

set -euo pipefail

CONTAINER_NAME="${1:-parapanteri_redis}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/parapanteri}"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="${BACKUP_DIR}/parapanteri_redis_aof_${TIMESTAMP}.aof.gz"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

echo "=========================================="
echo "Para Panteri - Redis AOF Backup"
echo "=========================================="
echo "Container: ${CONTAINER_NAME}"
echo "Timestamp: ${TIMESTAMP}"
echo "=========================================="

# Create backup directory if it doesn't exist
mkdir -p "${BACKUP_DIR}"

# Check if container is running
if ! docker ps --format '{{.Names}}' | grep -q "^${CONTAINER_NAME}$"; then
    echo "ERROR: Container '${CONTAINER_NAME}' is not running"
    exit 1
fi

# Redis AOF file location inside container
AOF_FILE=$(docker exec "${CONTAINER_NAME}" redis-cli -a "${REDIS_PASSWORD:-}" CONFIG GET dir 2>/dev/null | tail -1)
AOF_FILE="${AOF_FILE}/appendonly.aof"

if ! docker exec "${CONTAINER_NAME}" test -f "${AOF_FILE}" 2>/dev/null; then
    echo "WARNING: AOF file not found at ${AOF_FILE} — Redis may be using RDB instead"
    echo "Attempting to copy anyway..."
fi

# Get AOF size before backup
AOF_SIZE=$(docker exec "${CONTAINER_NAME}" du -h "${AOF_FILE}" 2>/dev/null | cut -f1 || echo "unknown")
echo "AOF file size: ${AOF_SIZE}"

# Copy AOF file from container and compress
docker exec "${CONTAINER_NAME}" cat "${AOF_FILE}" 2>/dev/null | gzip -9 > "${BACKUP_FILE}"

# Verify backup was created and has content
if [ ! -f "${BACKUP_FILE}" ] || [ ! -s "${BACKUP_FILE}" ]; then
    echo "ERROR: Backup file is empty or was not created"
    exit 1
fi

BACKUP_SIZE=$(du -h "${BACKUP_FILE}" | cut -f1)
echo "Backup created: ${BACKUP_FILE} (${BACKUP_SIZE})"

# Remove old backups (older than RETENTION_DAYS)
echo "Cleaning up backups older than ${RETENTION_DAYS} days..."
find "${BACKUP_DIR}" -name "parapanteri_redis_aof_*.aof.gz" -mtime "+${RETENTION_DAYS}" -delete

# List remaining backups
echo ""
echo "Current backups:"
ls -lh "${BACKUP_DIR}"/parapanteri_redis_aof_*.aof.gz 2>/dev/null || echo "  No backups found"

echo ""
echo "=========================================="
echo "Redis AOF backup complete successfully"
echo "=========================================="