#!/usr/bin/env bash
# ============================================================
# Pilot Readiness Check Script
# Usage: ./scripts/check-pilot-readiness.sh
# ============================================================

set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

PASS=0
FAIL=0
WARN=0

check() {
  local label="$1"
  local cmd="$2"
  local expected="$3"
  local actual
  local result

  actual=$(eval "$cmd" 2>/dev/null || echo "ERROR")
  if [ "$actual" = "$expected" ]; then
    echo -e "${GREEN}[PASS]${NC} $label"
    ((PASS++))
    return 0
  else
    echo -e "${RED}[FAIL]${NC} $label — expected '$expected', got '$actual'"
    ((FAIL++))
    return 1
  fi
}

warn_check() {
  local label="$1"
  local cmd="$2"
  local actual
  actual=$(eval "$cmd" 2>/dev/null || echo "ERROR")
  if [ "$actual" = "ERROR" ] || [ "$actual" = "MISSING" ]; then
    echo -e "${YELLOW}[WARN]${NC} $label — $actual"
    ((WARN++))
  else
    echo -e "${GREEN}[OK]${NC} $label"
    ((PASS++))
  fi
}

echo "=========================================="
echo "Para Panteri — Pilot Readiness Check"
echo "=========================================="
echo ""

# 1. Environment variables
echo "--- Environment Variables ---"
check "DATABASE_URL set" "[ -n \"\$DATABASE_URL\" ] && echo OK" "OK"
check "REDIS_URL set" "[ -n \"\$REDIS_URL\" ] && echo OK" "OK"
check "BOT_TOKEN set" "[ -n \"\$BOT_TOKEN\" ] && echo OK" "OK"
check "JWT_SECRET set" "[ -n \"\$JWT_SECRET\" ] && echo OK" "OK"
check "BOT_USERNAME set" "[ -n \"\$BOT_USERNAME\" ] && echo OK" "OK"
check "STRIPE_WEBHOOK_SECRET set" "[ -n \"\$STRIPE_WEBHOOK_SECRET\" ] && echo OK" "OK"

# 2. Database connectivity
echo ""
echo "--- Database ---"
if command -v psql &> /dev/null; then
  psql "$DATABASE_URL" -c "SELECT 1" > /dev/null 2>&1 && echo -e "${GREEN}[PASS]${NC} PostgreSQL reachable" || echo -e "${RED}[FAIL]${NC} PostgreSQL not reachable"
else
  # Try via docker
  docker exec parapanteri_postgres psql -U parapanteri_user -d parapanteri_db -c "SELECT 1" > /dev/null 2>&1 && echo -e "${GREEN}[PASS]${NC} PostgreSQL reachable (docker)" || echo -e "${RED}[FAIL]${NC} PostgreSQL not reachable"
fi

# 3. Redis connectivity
echo ""
echo "--- Redis ---"
if command -v redis-cli &> /dev/null; then
  redis-cli -u "$REDIS_URL" ping > /dev/null 2>&1 && echo -e "${GREEN}[PASS]${NC} Redis reachable" || echo -e "${RED}[FAIL]${NC} Redis not reachable"
else
  echo -e "${YELLOW}[WARN]${NC} redis-cli not installed, skipping Redis check"
fi

# 4. API Health endpoints
echo ""
echo "--- API Health ---"
API_PORT="${API_PORT:-8100}"
check "GET /health returns 200" "curl -s -o /dev/null -w '%{http_code}' http://localhost:${API_PORT}/health" "200"
check "GET /ready returns 200" "curl -s -o /dev/null -w '%{http_code}' http://localhost:${API_PORT}/ready" "200"

# 5. Migrations
echo ""
echo "--- Database Migrations ---"
if command -v psql &> /dev/null; then
  count=$(psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM _prisma_migrations WHERE status = 'Applied'" 2>/dev/null | tr -d ' ')
  if [ "$count" -gt 0 ]; then
    echo -e "${GREEN}[PASS]${NC} $count migrations applied"
    ((PASS++))
  else
    echo -e "${RED}[FAIL]${NC} No migrations applied — run 'pnpm prod:migrate'"
    ((FAIL++))
  fi
else
  echo -e "${YELLOW}[WARN]${NC} psql not installed, cannot check migrations"
fi

# 6. Owner admin exists
echo ""
echo "--- Admin Users ---"
if command -v psql &> /dev/null; then
  owner_count=$(psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM admin_users WHERE role = 'OWNER' AND is_active = true" 2>/dev/null | tr -d ' ')
  if [ "$owner_count" -gt 0 ]; then
    echo -e "${GREEN}[PASS]${NC} $owner_count active OWNER admin(s)"
    ((PASS++))
  else
    echo -e "${RED}[FAIL]${NC} No active OWNER admin — cannot manage system"
    ((FAIL++))
  fi

  admin_count=$(psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM admin_users WHERE is_active = true" 2>/dev/null | tr -d ' ')
  echo "  Total active admins: $admin_count"
fi

# 7. At least one active product
echo ""
echo "--- Products ---"
if command -v psql &> /dev/null; then
  product_count=$(psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM products WHERE status = 'ACTIVE'" 2>/dev/null | tr -d ' ')
  if [ "$product_count" -gt 0 ]; then
    echo -e "${GREEN}[PASS]${NC} $product_count active product(s)"
    ((PASS++))
  else
    echo -e "${YELLOW}[WARN]${NC} No active products — customers have nothing to buy"
    ((WARN++))
  fi

  stock_count=$(psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM stock_items WHERE status = 'AVAILABLE'" 2>/dev/null | tr -d ' ')
  echo "  Available stock items: $stock_count"
fi

# 8. Backup directory writable
echo ""
echo "--- Backup ---"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/parapanteri}"
if mkdir -p "$BACKUP_DIR" 2>/dev/null; then
  echo -e "${GREEN}[PASS]${NC} Backup directory writable: $BACKUP_DIR"
  ((PASS++))
else
  echo -e "${YELLOW}[WARN]${NC} Backup directory not writable: $BACKUP_DIR"
  ((WARN++))
fi

# 9. Docker containers
echo ""
echo "--- Docker Containers ---"
for container in parapanteri_api parapanteri_postgres parapanteri_redis; do
  docker ps --format '{{.Names}}' | grep -q "^${container}$" && echo -e "${GREEN}[PASS]${NC} $container running" || echo -e "${RED}[FAIL]${NC} $container NOT running"
done
for container in parapanteri_bot parapanteri_worker; do
  docker ps --format '{{.Names}}' | grep -q "^${container}$" && echo -e "${GREEN}[PASS]${NC} $container running" || echo -e "${YELLOW}[WARN]${NC} $container NOT running (may be intentional)"
done

# 10. Pilot mode checks
echo ""
echo "--- Pilot Mode ---"
if [ "${PILOT_MODE:-false}" = "true" ]; then
  echo -e "${GREEN}[INFO]${NC} PILOT_MODE is ENABLED"
  pilot_count=$(echo "${PILOT_ALLOWED_TELEGRAM_IDS:-}" | tr ',' '\n' | wc -l)
  echo "  Allowed users: $pilot_count"
  echo "  Max daily orders: ${PILOT_MAX_DAILY_ORDERS:-100}"
  echo "  Max order amount: ${PILOT_MAX_ORDER_AMOUNT:-99999}"
  echo "  Crypto enabled: ${PILOT_CRYPTO_ENABLED:-false}"
  echo "  Ads enabled: ${PILOT_ADS_ENABLED:-false}"
else
  echo -e "${YELLOW}[INFO]${NC} PILOT_MODE is DISABLED — system open to all"
fi

# Summary
echo ""
echo "=========================================="
echo "SUMMARY"
echo "=========================================="
echo -e "  ${GREEN}PASS:${NC}  $PASS"
echo -e "  ${YELLOW}WARN:${NC}  $WARN"
echo -e "  ${RED}FAIL:${NC}  $FAIL"
echo ""

if [ $FAIL -gt 0 ]; then
  echo -e "${RED}NOT READY FOR PILOT${NC} — fix $FAIL failure(s) above"
  exit 1
elif [ $WARN -gt 0 ]; then
  echo -e "${YELLOW}READY WITH WARNINGS${NC} — review warnings before going live"
  exit 0
else
  echo -e "${GREEN}READY FOR PILOT${NC} — all checks passed"
  exit 0
fi