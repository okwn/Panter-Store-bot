# Admin Web Panel Specification

## Overview

Web-based admin management panel for Para Panteri Mağaza Bot, providing a premium dark UI for managing products, orders, customers, ad campaigns, and store settings. Desktop-first with mobile usability.

## Architecture

```
apps/admin-web/src/
├── App.tsx             # Router + Auth provider
├── main.tsx           # Entry point
├── styles.css         # Premium dark theme (Para Panteri branding)
├── lib/api.ts         # API client
├── hooks/useAuth.tsx  # Auth context
├── components/
│   └── Layout.tsx      # Sidebar + main content layout
└── pages/
    ├── LoginPage.tsx    # Token login
    ├── DashboardPage.tsx
    ├── ProductsPage.tsx
    ├── ProductEditorPage.tsx
    ├── OrdersPage.tsx
    ├── CustomersPage.tsx
    ├── CampaignsPage.tsx
    ├── GroupsPage.tsx
    ├── SettingsPage.tsx
    └── AuditLogsPage.tsx
```

## Authentication

### MVP Auth Methods

1. **Dev Token** (`/admin/auth/token`)
   - `ADMIN_DEV_TOKEN` env var for local development
   - Default token: `dev-admin-token-123`
   - Returns session token + admin info

2. **Telegram Login Code** (`/admin/auth/login-code` + `/admin/auth/verify`)
   - Admin requests code via Telegram bot
   - Code entered in web UI
   - 6-digit code, 10-minute expiry
   - Rate limited: 5 attempts/minute

### Session Management

- Session token stored in `localStorage`
- Token format: `base64(adminId:timestamp)`
- 24-hour expiry
- `requireAdmin` middleware validates on all `/admin/*` routes

## Design System

### Theme: Premium Dark Panther

| Token | Value | Usage |
|-------|-------|-------|
| `--bg-primary` | `#0c0c0f` | Page background |
| `--bg-secondary` | `#111115` | Sidebar background |
| `--bg-card` | `#1a1a1f` | Card/modal backgrounds |
| `--border` | `#2a2a30` | Borders |
| `--text-primary` | `#e8e8ec` | Primary text |
| `--text-secondary` | `#9898a0` | Secondary text |
| `--text-muted` | `#5c5c66` | Muted/placeholder |
| `--accent` | `#c9a84c` | Panther gold |
| `--accent-hover` | `#d4b558` | Hover gold |
| `--danger` | `#e05252` | Error/danger |
| `--success` | `#4caf50` | Success state |

### Typography
- Display: `DM Serif Display` (headings)
- Body: `DM Sans` (UI text)

## Pages

### Dashboard
- Stats grid: total/active products, pending/paid/delivered orders
- Revenue: today + last 30 days
- Low stock products list
- Recent orders list

### Products
- Table with status filter
- Columns: image, title, price, status, featured, stock count
- Row actions: Edit
- Header action: + New Product

### Product Editor
- Two-column layout: form + preview
- Tabs: Product Info / Stock Management (STOCK_POOL only)
- Fields: title, short desc, full desc, price, currency, status, delivery type, image URL, featured
- Stock: bulk add by line, stock counters, item list
- Actions: Save, Activate/Pause, Archive
- Live preview card

### Orders
- Two-column: table + detail drawer
- Status filter
- Columns: order no, product, status, amount, date
- Detail panel: order info, mark paid (PENDING_PAYMENT), retry delivery (PAID)

### Customers
- Searchable table
- Columns: name, username, telegram ID, order count, registration date

### Campaigns
- Table: name, group, mode, status, interval, last run
- Toggle active/pause
- Create modal (future)

### Groups
- Table: title, username, status, campaign count, created date
- Toggle activate/deactivate

### Settings
- Form: store name, support URL, default currency, crypto wallet
- Integration status badges

### Audit Logs
- Table: time, admin, action, entity, details
- Pagination (50 per page)

## API Endpoints

### Protected Routes
All `/admin/*` routes (except `/admin/auth/*`) require `Authorization: Bearer <token>` header.

| Method | Path | Description |
|--------|------|-------------|
| GET | `/admin/dashboard` | Dashboard stats |
| GET | `/admin/products` | List with filters |
| GET | `/admin/products/:id` | Single product |
| POST | `/admin/products` | Create product |
| PATCH | `/admin/products/:id` | Update product |
| POST | `/admin/products/:id/activate` | Activate |
| POST | `/admin/products/:id/pause` | Pause |
| POST | `/admin/products/:id/archive` | Archive (soft delete) |
| POST | `/admin/products/:id/image` | Set image |
| GET | `/admin/products/:id/stock` | Stock list |
| POST | `/admin/products/:id/stock` | Add stock items |
| PATCH | `/admin/stock/:itemId` | Update stock item |
| GET | `/admin/stock/export/:productId` | CSV export |
| GET | `/admin/orders` | List orders |
| GET | `/admin/orders/:id` | Order detail |
| POST | `/admin/orders/:id/mark-paid` | Mark paid |
| POST | `/admin/orders/:id/retry-delivery` | Retry delivery |
| GET | `/admin/customers` | List customers |
| GET | `/admin/customers/:id` | Customer detail |
| GET | `/admin/groups` | List groups |
| PATCH | `/admin/groups/:id` | Update group |
| GET | `/admin/ad-campaigns` | List campaigns |
| GET | `/admin/ad-campaigns/:id` | Campaign detail |
| POST | `/admin/ad-campaigns` | Create campaign |
| PATCH | `/admin/ad-campaigns/:id` | Update campaign |
| POST | `/admin/ad-campaigns/:id/pause` | Pause |
| POST | `/admin/ad-campaigns/:id/resume` | Resume |
| DELETE | `/admin/ad-campaigns/:id` | Delete |
| GET | `/admin/settings` | Get settings |
| PUT | `/admin/settings` | Update settings |
| GET | `/admin/audit-logs` | Audit logs |

### Auth Routes (Public)
| Method | Path | Description |
|--------|------|-------------|
| POST | `/admin/auth/login-code` | Request Telegram code |
| POST | `/admin/auth/verify` | Verify code |
| POST | `/admin/auth/token` | Dev token login |

## Security

- All admin routes protected by `requireAdmin` middleware
- Input validation with Zod
- Rate limiting on auth endpoints (5 req/min)
- Session tokens expire after 24h
- Admin role checked from DB on each request
- Audit logging for all mutations

## Running

```bash
# Development
pnpm dev --filter @parapanteri/admin-web

# Build
pnpm build --filter @parapanteri/admin-web

# Development admin token (dev only)
ADMIN_DEV_TOKEN=dev-admin-token-123
```