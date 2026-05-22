# 04 - Admin Panel Audit

## Admin Web Panel (React SPA)

### API Routes Verified

All routes prefixed with `/admin/` and protected by `requireAdmin` middleware.

| Route | Handler | Verified |
|-------|---------|----------|
| `GET /admin/audit-logs` | `adminAuditRoutes` | ✅ Paginated, filterable by entityType/entityId |
| `GET /admin/products` | `adminProductsRoutes` | ✅ List with filters (status, deliveryType, isFeatured) |
| `GET /admin/products/:id` | `adminProductsRoutes` | ✅ Single product with deliveryConfig |
| `POST /admin/products` | `adminProductsRoutes` | ✅ Create with Zod schema validation |
| `PATCH /admin/products/:id` | `adminProductsRoutes` | ✅ Update with Zod schema validation |
| `POST /admin/products/:id/activate` | `adminProductsRoutes` | ✅ |
| `POST /admin/products/:id/pause` | `adminProductsRoutes` | ✅ |
| `POST /admin/products/:id/archive` | `adminProductsRoutes` | ✅ |
| `POST /admin/products/:id/image` | `adminProductsRoutes` | ✅ |
| `GET /admin/orders` | `adminOrdersRoutes` | ✅ List, filter by status |
| `GET /admin/orders/:id` | `adminOrdersRoutes` | ✅ Full order with customer + product |
| `POST /admin/orders/:id/mark-paid` | `adminOrdersRoutes` | ✅ |
| `POST /admin/orders/:id/cancel` | `adminOrdersRoutes` | ✅ |
| `GET /admin/stock/:productId` | `adminStockRoutes` | ✅ |
| `POST /admin/stock/:productId/items` | `adminStockRoutes` | ✅ |
| `DELETE /admin/stock/:productId/items/:id` | `adminStockRoutes` | ✅ |
| `GET /admin/customers` | `adminCustomersRoutes` | ✅ |
| `GET /admin/groups` | `adminGroupsRoutes` | ✅ |
| `POST /admin/groups` | `adminGroupsRoutes` | ✅ |
| `PATCH /admin/groups/:id` | `adminGroupsRoutes` | ✅ |
| `DELETE /admin/groups/:id` | `adminGroupsRoutes` | ✅ Soft delete (isActive=false) |
| `GET /admin/campaigns` | `adminCampaignsRoutes` | ✅ |
| `POST /admin/campaigns` | `adminCampaignsRoutes` | ✅ |
| `PATCH /admin/campaigns/:id` | `adminCampaignsRoutes` | ✅ |
| `POST /admin/campaigns/:id/toggle` | `adminCampaignsRoutes` | ✅ |
| `GET /admin/campaigns/due` | `adminCampaignsRoutes` | ✅ For scheduler polling |
| `POST /admin/campaigns/:id/execute` | `adminCampaignsRoutes` | ✅ Called by worker |
| `GET /admin/payments/needs-review` | `adminPaymentsRoutes` | ✅ |
| `POST /admin/payments/:id/approve` | `adminPaymentsRoutes` | ✅ |
| `POST /admin/payments/:id/reject` | `adminPaymentsRoutes` | ✅ |
| `GET /admin/payments/transactions` | `adminPaymentsRoutes` | ✅ |
| `POST /admin/crypto/scan` | `adminPaymentsRoutes` | ✅ Called by worker |
| `POST /admin/crypto/expire-orders` | `adminPaymentsRoutes` | ✅ Called by worker |
| `GET /admin/settings` | `adminSettingsRoutes` | ✅ |
| `PATCH /admin/settings` | `adminSettingsRoutes` | ✅ |
| `POST /admin/delivery/:orderId/execute` | `adminDeliveryRoutes` | ✅ |
| `POST /admin/delivery/:orderId/retry` | `adminDeliveryRoutes` | ✅ |
| `GET /admin/admins` | `adminManagementRoutes` | ✅ |
| `POST /admin/admins` | `adminManagementRoutes` | ✅ |
| `PATCH /admin/admins/:id` | `adminManagementRoutes` | ✅ |
| `POST /admin/auth/login` | `adminAuthRoutes` | ✅ |
| `POST /admin/auth/logout` | `adminAuthRoutes` | ✅ |

### Admin Web Pages Verified

| Page | Components | Status |
|------|------------|--------|
| `DashboardPage` | Stats, recent orders, quick actions | ✅ |
| `ProductsPage` | Product list with filters, create button | ✅ |
| `ProductEditorPage` | Full product form with 3 delivery types, stock management tab, preview | ✅ Fixed catch clause, all delivery configs |
| `OrdersPage` | Order list with status filter | ✅ |
| `OrderDetailPage` | Order detail with actions (mark paid, cancel, retry delivery) | ✅ |
| `StockPage` | Per-product stock list | ✅ |
| `CustomersPage` | Customer list | ✅ |
| `GroupsPage` | Telegram group management | ✅ |
| `CampaignsPage` | Ad campaign list + create | ✅ |
| `CampaignEditorPage` | Full campaign editor | ✅ |
| `PaymentsPage` | Needs review crypto payments | ✅ |
| `AuditLogPage` | Audit log viewer | ✅ |
| `SettingsPage` | Store settings | ✅ |
| `LoginPage` | Admin login | ✅ |

### ProductEditorPage Delivery Type Support

| Delivery Type | Config Fields | Status |
|---------------|---------------|--------|
| `SINGLE_TEXT` | `singleTextContent` textarea | ✅ |
| `FILE_DELIVERY` | `fileTelegramFileId` input + hint | ✅ |
| `STOCK_POOL` | Stock management tab (counts + bulk add) | ✅ |

### Admin Auth Flow

1. Admin visits `/login` → POST `/admin/auth/login` with username/password
2. Server validates → returns `{ token: "base64(adminId:timestamp)", admin: {...} }`
3. Token stored in `localStorage` or `sessionStorage`
4. All `/admin/*` requests include `Authorization: Bearer <token>` header
5. `requireAdmin` middleware decodes base64, checks DB for `isActive`, checks expiry (24h)

### Permissions Enforced

- `PERMISSIONS` enum in shared: `PRODUCT_EDIT`, `ORDER_VIEW`, `ORDER_EDIT`, `STOCK_EDIT`, `CAMPAIGN_EDIT`, `SETTINGS_EDIT`, `ADMIN_MANAGE`
- `ROLE_PERMISSIONS` maps roles to permission arrays
- `requirePermission()` middleware checks `admin.permissions.includes(permission)`
- ✅ Permissions verified on: product creation, order state changes, settings changes

### Findings

| Finding | Severity | Notes |
|---------|----------|-------|
| Admin web auth token in localStorage | MEDIUM | XSS could steal token; consider httpOnly cookie for production |
| No 2FA / MFA for admin login | MEDIUM | Single factor auth only |
| Login endpoint uses HTTP (dev) | LOW | Prod should use HTTPS |
| All admin routes use same base token format | LOW | Token is simple base64, not JWT; acceptable for MVP |
| `ADMIN_TELEGRAM_IDS` checked before DB for `isAdmin()` in bot | INFO | Env-based admins bypass DB isActive check — intentional |