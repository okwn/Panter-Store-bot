# 05 - Admin Security Audit

## Authentication

### Token-Based Auth ✅
- **File:** `apps/api/src/routes/admin/middleware.ts`
- Format: `base64(id:timestamp)`
- 24-hour expiry check
- `isActive` flag verified on every request

### Login Flow (Telegram-Based) ✅
- **Login code request:** Rate-limited 5/min per telegramUserId
- **Code stored:** In `adminUser.displayName` field (temp)
- **Verification:** Compares stored code against input
- **Token issued:** On successful verification

### Dev Token Endpoint ⚠️
- `/admin/auth/token` — only available when `NODE_ENV !== 'production'`
- **Production risk:** NONE if env is properly set

---

## Role-Based Access Control (RBAC)

### Role Hierarchy ✅
| Role | Permissions |
|------|-------------|
| OWNER | All permissions including ADMIN_MANAGEMENT |
| ADMIN | All except ADMIN_MANAGEMENT |
| SUPPORT | VIEW_ORDERS, VIEW_PRODUCTS, RETRY_DELIVERY |
| STAFF | VIEW_ORDERS, MANUAL_MARK_PAID |

### Protection Checks ✅
| Check | Location | Status |
|-------|----------|--------|
| Last OWNER cannot be demoted | `admins.ts:76-82` | ✅ |
| Last OWNER cannot be removed | `admins.ts:111-115` | ✅ |
| Self-removal prevented | `admins.ts:119-120` | ✅ |
| OWNER-only routes protected | `admins.ts:33,67,103,104` | ✅ |

### Permission Checks ✅
- `requireRole()` used for admin management (OWNER only)
- `requirePermission()` used for specific operations
- All sensitive routes protected by `adminAuthPlugin` global hook

---

## Admin Management Audit Trail ✅

| Action | Audit Log | File |
|--------|-----------|------|
| Create admin | ADMIN_CREATED | `admins.ts:48-56` |
| Change role | ADMIN_ROLE_CHANGED | `admins.ts:87-95` |
| Deactivate admin | ADMIN_DEACTIVATED | `admins.ts:125-133` |

---

## Manual Payment Marking

### markOrderPaid() — Permission Check ⚠️
**File:** `apps/api/src/routes/admin/orders.ts:82-106`

The `markOrderPaid` endpoint:
- **IS NOT** protected by `requireRole` or `requirePermission`
- Uses raw adminId from `x-admin-id` header (extracted from token by middleware)
- BUT: the endpoint is behind `adminAuthPlugin` which runs `requireAdmin` first

**Sequence:**
1. `adminAuthPlugin` preHandler runs on all `/admin/*` routes
2. `requireAdmin` validates token and attaches admin context
3. `markOrderPaid` reads `admin.id` from attached context

**Risk:** STAFF can call markPaid if they have a valid token. RBAC enforced via token, not per-route permission check.

**Missing:** No `MANUAL_MARK_PAID` permission check on `POST /admin/orders/:id/mark-paid`

---

## Non-Admin Cannot Access Admin Routes ✅
- `adminAuthPlugin` runs as preHandler on all `/admin/*` except `/admin/auth/*`
- Missing/invalid token → 401 response
- Invalid/expired token → 401 response
- Inactive admin → 403 response

---

## Bot Authentication (Customer Bot)
- Bot has no authentication — public via Telegram
- Customer identified by `telegramUserId`
- Orders linked to customer by `telegramUserId`

---

## Secrets Management

### No Hardcoded Secrets ✅
- All secrets from environment variables
- `.env.example` has placeholder values, no real secrets
- `.env` not committed to git (in .gitignore)

### Admin Password
- `ADMIN_PASSWORD` stored in env (static, not hashed in DB)
- Used for admin bot authentication

### Stock Secret Key
- `STOCK_SECRET_KEY` used for encrypting stock content
- Never logged or exposed in API responses

---

## Security Test Results
```
apps/api/src/__tests__/admin-permissions.test.ts
17 tests covering:
- Token validation
- Token expiry
- Role recognition
- Auth middleware responses
- Admin ID extraction

Result: ALL PASS

apps/api/src/__tests__/security.test.ts
26 tests covering:
- Auth bypass attempts
- Role escalation attempts
- Input validation
- SQL injection simulation
- XSS simulation

Result: ALL PASS
```

---

## Gaps

| Gap | Severity | Description |
|-----|----------|-------------|
| `markOrderPaid` missing permission check | MEDIUM | STAFF can mark any order paid if they have a token |
| No audit log for markOrderPaid | MEDIUM | Manual payment intervention not tracked |
| Bot username hardcoded fallback | LOW | `parapanteribot` used if BOT_USERNAME env missing |