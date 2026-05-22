# 07 - Security and Permissions Audit

## Admin Authentication

### Token Format

```typescript
Buffer.from(`${admin.id}:${timestamp}`).toString('base64')
```

| Property | Assessment |
|----------|------------|
| Entropy | LOW — predictable format |
| Signature | NONE — no HMAC |
| Expiry | 24 hours ✅ |

**Assessment:** MVP acceptable. Production should use JWT with HMAC.

### Token Validation

```typescript
const parsed = parseToken(token);
if (Date.now() - parsed.timestamp > 24h) return 401;
const admin = await prisma.adminUser.findUnique({ where: { id: parsed.adminId } });
if (!admin?.isActive) return 403;
```

✅ Checks: format, expiry, DB existence, isActive flag.

---

## RBAC

```typescript
const ROLE_PERMISSIONS: Record<AdminRole, Permission[]> = {
  OWNER: [ /* all */ ],
  ADMIN: [ /* most except ADMIN_MANAGE */ ],
  STAFF: [ /* limited */ ],
};
```

`requirePermission()` and `requireRole()` middleware enforce access.

---

## Protected Routes

All `/admin/*` except `/admin/auth/*` require auth via `adminAuthPlugin` preHandler hook.

✅ Correct.

---

## Webhook Security

```typescript
stripe.webhooks.constructEvent(payload, signature, env.STRIPE_WEBHOOK_SECRET || '');
```

✅ Stripe SDK validates signatures.

---

## Secrets in Logs

Reviewed all `console.log` / `app.log` calls:
- ✅ No BOT_TOKEN, STRIPE_SECRET_KEY, JWT_SECRET in logs
- ✅ No sensitive payment details in logs
- ✅ Order IDs, admin IDs acceptable to log

---

## Security Findings

| Finding | Severity |
|---------|----------|
| Base64 token without HMAC | MEDIUM |
| No rate limiting on login endpoint | HIGH |
| No rate limiting on admin API | HIGH |
| Admin token in localStorage (XSS risk) | MEDIUM |
| No CORS restriction in dev | LOW |
| Bot fetchWithRetry has no AbortSignal timeout | MEDIUM |

---

## Rate Limiting: MISSING

See `11_NO_GO_CONDITIONS.md` — rate limiting is a **NO-GO** item.