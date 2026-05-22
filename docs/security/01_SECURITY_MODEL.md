# Security Model

## Roles & Permissions

| Role | product:create | product:update | product:publish | stock:manage | order:view | order:manual_mark_paid | order:retry_delivery | ads:manage | groups:manage | settings:manage | admins:manage |
|------|----------------|----------------|-----------------|-------------|------------|----------------------|---------------------|------------|-------------|----------------|--------------|
| OWNER | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| ADMIN | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| STAFF | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ |

## Middleware

- `requireAdmin`: Verifies JWT Bearer token, sets `request.admin` with role + permissions
- `requirePermission(permission)`: Checks if admin has specific permission
- `requireRole(...roles)`: Checks if admin has one of the specified roles

## Admin Management Rules

- Only OWNER can add/remove admins or change roles
- Cannot demote the last OWNER
- Cannot remove yourself
- All admin changes are AuditLogged

## Rate Limits

| Endpoint | Max Requests | Window |
|----------|--------------|--------|
| `/admin/auth/*` | 5 | 1 min |
| Customer buy actions | 10 | 1 min |
| Payment check buttons | 30 | 1 min |
| Support messages | 5 | 1 min |

## Secrets Management

- All secrets via environment variables
- `.env.example` contains placeholders only — no real values
- `STOCK_SECRET_KEY` enables AES-256-GCM encryption at rest
- No secrets logged in application output

## Input Validation

- Zod schemas on all API endpoints
- Price must be positive
- Title max 200 chars
- Template max 2000 chars
- HTML/Markdown injection prevented via Telegram `parse_mode: 'HTML'` on trusted content only