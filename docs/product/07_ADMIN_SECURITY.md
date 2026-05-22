# Admin Security Specification

## Admin Access Control

### Authentication Layers

1. **Environment Check** (Highest priority)
   - `OWNER_TELEGRAM_ID`: Always has owner-level access
   - `ADMIN_TELEGRAM_IDS`: Comma-separated list of admin IDs

2. **Database Check** (Fallback)
   - `AdminUser` table with `telegramUserId` match
   - `isActive` must be `true`
   - Role determines permission level

### Role Hierarchy

```
OWNER > ADMIN > STAFF
```

| Action | OWNER | ADMIN | STAFF |
|--------|-------|-------|-------|
| Mark order as paid | ✅ | ✅ | ❌ |
| Create campaigns | ✅ | ✅ | ✅ |
| Manage stock | ✅ | ✅ | ✅ |
| Edit products | ✅ | ✅ | ✅ |
| Archive products | ✅ | ✅ | ❌ |
| Manage groups | ✅ | ✅ | ❌ |
| Change admin roles | ✅ | ❌ | ❌ |

## Authorization Checks

### Middleware Pattern
```typescript
async function requireAdmin(ctx): Promise<boolean>
async function requireOwner(ctx): Promise<boolean>
async function requireRole(level: AdminLevel): Promise<boolean>
```

### Specific Permissions

| Permission | Function | Allowed Roles |
|------------|----------|---------------|
| Mark order paid | `canMarkOrderPaid()` | OWNER, ADMIN |
| Manage admins | `canManageAdmins()` | OWNER only |
| Archive products | - | OWNER, ADMIN |
| Cancel orders | - | OWNER, ADMIN, STAFF |

## Input Validation

### Admin Commands
- All text inputs validated before database operations
- Price must be positive number
- Interval must be positive integer
- Telegram user IDs are string-cast before lookup

### SQL Injection Prevention
- Prisma ORM with typed queries
- No raw SQL string concatenation

### XSS Prevention
- Telegram parse mode set to HTML
- User content escaped via `parse_mode: 'HTML'`

## Audit Trail

Every admin action logged with:
- `actorAdminId`: Who performed the action
- `action`: What was done
- `entityType`: What entity type
- `entityId`: What entity was affected
- `metadata`: Additional context
- `createdAt`: Timestamp

## Bot Security

### Token Protection
- `BOT_TOKEN` stored in env, not in code
- Never logged or exposed

### Admin-Only Routes
- `/admin` command checks authorization
- Callback queries check admin status

### Customer Isolation
- Customers can only view their own orders
- Order lookup requires customer ID match

## Session Security

### Redis Sessions
- 30-minute TTL
- User-specific session keys
- Session data is transient (not persisted beyond TTL)

### Session Data
- Never contains sensitive credentials
- Only stores workflow state

## Safety Mechanisms

### Soft Delete
- Products are archived, not deleted
- Archived products can be restored
- Status changed to `ARCHIVED`

### No Hard Delete For
- Orders (completed or not)
- Stock items (delivered status)
- Audit logs

### Cancel Protection
- `/iptal` command cancels admin workflow
- Cannot cancel completed orders

## Environment Security

```
.env file (not committed):
- BOT_TOKEN
- DATABASE_URL
- REDIS_URL
- JWT_SECRET
- CRYPTO_WALLET_ADDRESS
- CRYPTO_WALLET_SECRET

.env.example (committed, no secrets):
- All other variables with placeholder values
```

## Security Checklist

- [x] OWNER_TELEGRAM_ID always has access
- [x] ADMIN_TELEGRAM_IDS checked before database
- [x] Role-based access control implemented
- [x] All admin actions audit logged
- [x] Customers isolated to own orders
- [x] No credentials in code
- [x] No raw SQL queries
- [x] Soft delete for products
- [x] No order deletion
- [x] Session expires in 30 minutes