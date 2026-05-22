#!/usr/bin/env bash
# ============================================================
# Backup PostgreSQL for Para Panteri Store Bot
# Usage: ./backup-postgres.sh [CONTAINER_NAME]
# ============================================================

set -euo pipefail

CONTAINER_NAME="${1:-parapanteri_postgres}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/parapanteri}"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="${BACKUP_DIR}/parapanteri_db_${TIMESTAMP}.sql.gz"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

# DB credentials from environment or defaults
PGHOST="${PGHOST:-localhost}"
PGPORT="${PGPORT:-5432}"
PGUSER="${PGUSER:-parapanteri_user}"
PGDATABASE="${PGDATABASE:-parapanteri_db}"

echo "=========================================="
echo "Para Panteri - PostgreSQL Backup"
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

# Perform backup
echo "Starting backup..."
docker exec "${CONTAINER_NAME}" pg_dump -U "${PGUSER}" -d "${PGDATABASE}" \
    --no-owner \
    --no-acl \
    --clean \
    --if-exists \
    | gzip -9 > "${BACKUP_FILE}"

# Verify backup was created and has content
if [ ! -f "${BACKUP_FILE}" ] || [ ! -s "${BACKUP_FILE}" ]; then
    echo "ERROR: Backup file is empty or was not created"
    exit 1
fi

BACKUP_SIZE=$(du -h "${BACKUP_FILE}" | cut -f1)
echo "Backup created: ${BACKUP_FILE} (${BACKUP_SIZE})"

# Remove old backups (older than RETENTION_DAYS)
echo "Cleaning up backups older than ${RETENTION_DAYS} days..."
find "${BACKUP_DIR}" -name "parapanteri_db_*.sql.gz" -mtime "+${RETENTION_DAYS}" -delete

# List remaining backups
echo ""
echo "Current backups:"
ls -lh "${BACKUP_DIR}"/parapanteri_db_*.sql.gz 2>/dev/null || echo "  No backups found"

echo ""
echo "=========================================="
echo "Backup complete successfully"
echo "=========================================="