# 03 - Telegram Bot Audit

## Customer Bot

### Verified Commands and Callbacks

| Command | Handler | Verified |
|---------|---------|----------|
| `/start` | `upsertCustomer` + welcome message + `mainKB()` | ✅ |
| `/help` | Shows help keyboard with 4 menu items | ✅ |
| `/products` | Lists first 10 active products | ✅ |
| `/admin` | Checks `isAdmin()` → shows admin panel or denial | ✅ |

### Callback Query Handlers

| Callback | Flow | Status |
|----------|------|--------|
| `CB_ACTIONS.HOME` | Edit message to welcome | ✅ |
| `CB_ACTIONS.P_LIST` | List products (5 per page) | ✅ |
| `CB_ACTIONS.P_DETAIL` | Show product detail with price, delivery type, buy button | ✅ |
| `CB_ACTIONS.P_BUY` | Create order → show payment method selection | ✅ |
| `CB_ACTIONS.PAY_STRIPE` | Set payment method → fetch Stripe session → show pay button | ✅ |
| `CB_ACTIONS.PAY_CRYPTO` | Set payment method → fetch crypto session → show address + amount | ✅ |
| `CB_ACTIONS.PAY_CHK` | Check order status → show appropriate state message | ✅ |
| `CB_ACTIONS.FEATURED` | List featured products | ✅ |
| `CB_ACTIONS.O_LIST` | List customer's orders | ✅ |
| `CB_ACTIONS.O_DETAIL` | Show order detail | ✅ |
| `CB_ACTIONS.SUPPORT` | Show support contact link | ✅ |

### Message Keys Used

All customer-facing strings use `msg.*` keys from `messages.ts`:
- `WELCOME_TITLE`, `WELCOME_SUBTITLE`, `MENU_*`, `PRODUCTS_*`
- `BUY_SELECT_METHOD`, `BUY_CARD`, `BUY_CRYPTO`, `BUY_CANCEL`
- `ORDER_CREATED_BODY`, `ORDER_STATUS_PAID_FULL`, `ORDER_STATUS_REVIEW`, `ORDER_STATUS_EXPIRED`
- `PAYMENT_STRIPE_TITLE`, `PAYMENT_CRYPTO_TITLE`
- `FEATURED_EMPTY`, `FEATURED_TITLE`

### Verified Inline String Patterns in Bot

Inline strings (not using message keys) found in `index.ts`:
- `STEP_TITLE`, `STEP_SHORT`, `STEP_PRICE` → Admin product creation flow
- Admin panel labels → Admin only, acceptable
- Admin messages use hardcoded Turkish strings → **acceptable for admin-only UI**

### Session Management

- Customer: `grammy session()` with in-memory initial `{}`
- Admin: `Map<string, { step, data }>` in-memory session
- No cross-request persistence (acceptable for MVP)

### Admin Bot

#### Commands

| Command | Access | Handler |
|---------|--------|---------|
| `/start` | Customer | Welcome + main menu |
| `/admin` | Admin only | Admin panel keyboard |

#### Admin Callback Handlers

| Handler | Function | Status |
|---------|----------|--------|
| `AC.HOME / AC.BACK` | Admin home | ✅ |
| `AC.PL` | Product filter menu | ✅ |
| `AC.PA / PACT / PD / PAV` | Filtered product lists | ✅ |
| `AC.PDTL` | Product detail with edit options | ✅ |
| `AC.PACTV` | Activate product | ✅ |
| `AC.PARC` | Archive product | ✅ |
| `AC.PC` | Start product creation wizard | ✅ |
| `AC.PSD / PSA` | Save product (draft / active) | ✅ |
| `AC.OL / OA / OP / OPA / OD` | Order management | ✅ |
| `AC.ODTL` | Order detail | ✅ |
| `AC.OMP` | Mark order paid | ✅ |
| `AC.OC` | Cancel order | ✅ |
| `AC.SL` | Stock management | ✅ |
| `AC.SV` | Stock item view | ✅ |
| `AC.SSA / SSB` | Add single/bulk stock codes | ✅ |
| `AC.GL` | Group list | ✅ |
| `AC.GDT / GAT / GDE` | Group activate/deactivate | ✅ |
| `AC.AL` | Ad campaign list | ✅ |
| `AC.SET` | Settings view | ✅ |
| `on('message:text')` | Product creation input, stock input | ✅ |

#### Product Creation Wizard (Admin)

Steps: `title` → `shortDesc` → `price` → `currency` (USD/TRY/USDT) → `deliveryType` → `deliveryConfig` → `save`

Preview: **Missing** — admin sees summary text but not an actual rendered preview. The web panel has a preview card, the bot does not.

#### `isAdmin()` Implementation

```typescript
async function isAdmin(tgId: string): Promise<boolean> {
  if (env.OWNER_TELEGRAM_ID === tgId) return true;
  if (env.ADMIN_TELEGRAM_IDS.includes(tgId)) return true;
  const a = await prisma.adminUser.findUnique({ where: { telegramUserId: tgId } });
  return a?.isActive ?? false;
}
```

This correctly checks:
1. Owner Telegram ID (from env)
2. Admin Telegram IDs list (from env)
3. Database admin user record (with isActive flag)

### Group Detection

```typescript
bot.on('my_chat_member', async (ctx) => {
  // Bot added to group → upsert TelegramGroup with isActive=true
  // Bot removed from group → update TelegramGroup isActive=false
  // Notifies owner + admin IDs on group add
});
```

✅ Verified: Bot group detection is functional.

### Bot Error Handling

```typescript
bot.catch((err) => { console.error('Bot error:', err); });
```

Error logging exists. However, no automatic recovery, no dead letter queue, no alert to admin on persistent failures.

### Bot Start with Retry

```typescript
async function start() {
  await prisma.$connect();
  await bot.init();
  await bot.start();
}
start().catch((err) => { console.error('Failed to start:', err); process.exit(1); });
```

### `fetchWithRetry`

```typescript
async function fetchWithRetry(url, options, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, options);
      if (res.ok) return res;
      if (i === retries - 1) return res;
      await new Promise(r => setTimeout(r, 1000 * (i + 1)));
    } catch (e) {
      if (i === retries - 1) throw e;
      await new Promise(r => setTimeout(r, 1000 * (i + 1)));
    }
  }
}
```

✅ Exponential-ish retry (1s, 2s, 3s delays) on API calls.

---

## Findings

| Finding | Severity | Notes |
|---------|----------|-------|
| Bot product creation wizard has no visual preview | LOW | Web panel has preview, bot text summary is adequate |
| Admin bot session uses in-memory Map (lost on restart) | LOW | Acceptable for wizard flow |
| No rate limiting on bot commands | HIGH | Telegram has implicit rate limits, but explicit protection missing |
| `fetchWithRetry` does not backoff on 5xx errors | MEDIUM | Retries immediately regardless of server state |