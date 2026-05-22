#!/usr/bin/env bash
# ============================================================
# Restore PostgreSQL for Para Panteri Store Bot
# Usage: ./restore-postgres.sh <BACKUP_FILE> [CONTAINER_NAME]
# ============================================================

set -euo pipefail

BACKUP_FILE="${1:-}"
CONTAINER_NAME="${2:-parapanteri_postgres}"

# DB credentials from environment or defaults
PGUSER="${PGUSER:-parapanteri_user}"
PGDATABASE="${PGDATABASE:-parapanteri_db}"

echo "=========================================="
echo "Para Panteri - PostgreSQL Restore"
echo "=========================================="
echo "Container: ${CONTAINER_NAME}"
echo "Database:  ${PGDATABASE}"
echo "=========================================="

# Validate backup file
if [ -z "${BACKUP_FILE}" ]; then
    echo "ERROR: Usage: $0 <BACKUP_FILE> [CONTAINER_NAME]"
    echo ""
    echo "Available backups:"
    ls -lh /var/backups/parapanteri/parapanteri_db_*.sql.gz 2>/dev/null || echo "  No backups found in /var/backups/parapanteri/"
    exit 1
fi

if [ ! -f "${BACKUP_FILE}" ]; then
    echo "ERROR: Backup file not found: ${BACKUP_FILE}"
    exit 1
fi

BACKUP_SIZE=$(du -h "${BACKUP_FILE}" | cut -f1)
echo "Backup file: ${BACKUP_FILE} (${BACKUP_SIZE})"

# Check if container is running
if ! docker ps --format '{{.Names}}' | grep -q "^${CONTAINER_NAME}$"; then
    echo "ERROR: Container '${CONTAINER_NAME}' is not running"
    exit 1
fi

# Confirmation prompt (skip if stdin is not a terminal)
if [ -t 0 ]; then
    echo ""
    echo "⚠️  WARNING: This will OVERWRITE the current database!"
    echo "⚠️  All existing data will be permanently deleted."
    echo ""
    read -p "Type 'yes' to confirm: " CONFIRM
    if [ "${CONFIRM}" != "yes" ]; then
        echo "Restore cancelled"
        exit 0
    fi
fi

echo ""
echo "Starting restore..."

# Drop existing connections and restore
docker exec "${CONTAINER_NAME}" psql -U "${PGUSER}" -d postgres -c \
    "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${PGDATABASE}' AND pid <> pg_backend_pid();" \
    2>/dev/null || true

# Restore the database
gunzip -c "${BACKUP_FILE}" | docker exec -i "${CONTAINER_NAME}" psql -U "${PGUSER}" -d "${PGDATABASE}"

echo ""
echo "=========================================="
echo "Restore complete successfully"
echo "=========================================="
echo ""
echo "Note: You may need to restart your application containers to reconnect to the database."
echo "  docker compose -f infra/docker/docker-compose.prod.yml restart api bot worker"