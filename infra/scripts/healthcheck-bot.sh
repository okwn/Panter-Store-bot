#!/usr/bin/env bash
# ============================================================
# Healthcheck for Telegram Bot container
# Usage: ./healthcheck-bot.sh [CONTAINER_NAME]
# ============================================================

set -euo pipefail

CONTAINER_NAME="${1:-parapanteri_bot}"

# Check if container is running
if ! docker ps --format '{{.Names}}' | grep -q "^${CONTAINER_NAME}$"; then
    echo "FAIL: Container ${CONTAINER_NAME} is not running"
    exit 1
fi

# Check if node process is alive inside the container
if docker exec "${CONTAINER_NAME}" pgrep -x node > /dev/null 2>&1; then
    echo "OK: Bot process is running"
    exit 0
else
    echo "FAIL: No node process found in ${CONTAINER_NAME}"
    exit 1
fi