# 26 — Admin Management Guide

## Overview

The admin panel allows management of system administrators. Only users with `OWNER` role can manage admins.

---

## Roles

| Role | Permissions |
|------|-------------|
| `OWNER` | Full access. Can manage all admins, all settings, all operations |
| `ADMIN` | Can manage products, orders, customers, campaigns, view audit logs |
| `STAFF` | Can view dashboard, manage assigned products, view orders |

**Note:** Only `OWNER` can create, modify roles, or deactivate other admins.

---

## Admin List

Go to **Admin Yönetimi** in the sidebar to see all admins.

The list shows:
- Display name
- Telegram ID and username
- Role
- Status (Aktif / Deaktif)
- Created date

---

## Creating a New Admin

1. Go to **Admin Yönetimi**
2. Click **+ Yeni Admin**
3. Fill in:
   - **Telegram ID** (required) — the user's Telegram user ID
   - **Kullanıcı Adı** (optional) — their Telegram username
   - **Görünür Ad** (required) — how they appear in the admin panel
   - **Rol** — STAFF or ADMIN (never OWNER via UI)
4. Click **Ekle**

The new admin can now log in using their Telegram ID + login code flow.

---

## Changing Admin Role

1. Go to **Admin Yönetimi**
2. Find the admin
3. Click **Rol Değiştir** (if available)
4. Select new role and confirm

**Restriction:** Cannot change own role. Cannot demote the last OWNER.

---

## Deactivating an Admin

1. Go to **Admin Yönetimi**
2. Find the admin
3. Click **Deaktive Et**

**Restrictions:**
- Cannot deactivate yourself
- Cannot deactivate the last OWNER
- Deactivated admins cannot log in

Deactivation is soft — the record remains but `isActive = false`.

---

## Owner Protection

The last `OWNER` in the system cannot be:
- Deactivated
- Demoted to ADMIN or STAFF
- Removed via any method

This prevents accidental lockout from the admin panel.

To add a new owner: create a second OWNER first, then demote the original if needed.

---

## Security Best Practices

1. **Minimum 2 OWNERs** for redundancy (one primary, one backup)
2. **ADMIN for day-to-day operations** — OWNER only for sensitive changes
3. **STAFF for viewing only** — limited to read access for most operations
4. **Deactivate unused accounts** — reduce attack surface
5. **Review admin list monthly** — remove inactive accounts

---

## Audit Logging

All admin management actions are logged:
- `ADMIN_CREATED` — new admin added
- `ADMIN_ROLE_CHANGED` — role updated
- `ADMIN_DEACTIVATED` — admin deactivated

View logs in **Audit Logları** page, filter by entityType = `AdminUser`.