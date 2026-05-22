# Environment Variables Reference

> Complete reference for all environment variables used in Para Panteri Store Bot production deployment.

---

## Quick Reference Table

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `NODE_ENV` | Yes | `production` | Application environment |
| `POSTGRES_DB` | Yes | `parapanteri_db` | PostgreSQL database name |
| `POSTGRES_USER` | Yes | `parapanteri_user` | PostgreSQL username |
| `POSTGRES_PASSWORD` | Yes | — | PostgreSQL password |
| `REDIS_PASSWORD` | Yes | — | Redis authentication password |
| `DATABASE_URL` | Auto | — | Set automatically by Docker Compose |
| `REDIS_URL` | Auto | — | Set automatically by Docker Compose |
| `BOT_TOKEN` | **Yes** | — | Telegram bot token from @BotFather |
| `OWNER_TELEGRAM_ID` | **Yes** | — | Your Telegram user ID (numeric) |
| `ADMIN_TELEGRAM_IDS` | No | — | Comma-separated admin Telegram IDs |
| `STRIPE_SECRET_KEY` | For Stripe | — | Stripe secret key (`sk_live_...`) |
| `STRIPE_WEBHOOK_SECRET` | For Stripe | — | Stripe webhook signing secret |
| `STRIPE_SUCCESS_URL` | For Stripe | — | Success redirect URL |
| `STRIPE_CANCEL_URL` | For Stripe | — | Cancel redirect URL |
| `CRYPTO_TRC20_USDT_ADDRESS` | For Crypto | — | TRC20 wallet address for USDT |
| `TRON_API_BASE_URL` | For Crypto | `https://api.trongrid.io` | TronGrid API URL |
| `TRON_API_KEY` | For Crypto | — | TronGrid API key |
| `CRYPTO_MIN_CONFIRMATIONS` | No | `19` | Blockchain confirmations required |
| `CRYPTO_PAYMENT_EXPIRY_MINUTES` | No | `60` | Minutes until crypto payment expires |
| `CRYPTO_SCAN_INTERVAL_SECONDS` | No | `30` | Seconds between wallet scans |
| `PUBLIC_BASE_URL` | **Yes** | — | Public API URL |
| `API_BASE_URL` | Auto | `http://api:8100` | Internal API URL (Docker) |
| `JWT_SECRET` | **Yes** | — | JWT signing secret (min 32 chars) |
| `JWT_EXPIRES_IN` | No | `7d` | JWT expiration |
| `ADMIN_USERNAME` | No | `admin` | Admin web basic auth username |
| `ADMIN_PASSWORD` | No | — | Admin web basic auth password |
| `STORE_NAME` | No | `Para Panteri` | Store display name |
| `STORE_DEFAULT_CURRENCY` | No | `USD` | Default currency (USD, TRY, EUR) |
| `SUPPORT_CONTACT_URL` | No | — | Support contact URL |
| `STOCK_SECRET_KEY` | No | — | Secret key for stock operations |
| `LOG_LEVEL` | No | `info` | Logging level |

---

## Detailed Descriptions

### Application

#### `NODE_ENV`
- **Values:** `development`, `production`, `test`
- **Required:** Yes
- **Default:** `production`
- **Notes:** Must be `production` in production deployments.

#### `LOG_LEVEL`
- **Values:** `fatal`, `error`, `warn`, `info`, `debug`, `trace`
- **Required:** No
- **Default:** `info`
- **Notes:** Use `debug` for troubleshooting, `error` for minimal logging.

---

### Database (PostgreSQL)

#### `POSTGRES_DB`
- **Required:** Yes
- **Default:** `parapanteri_db`
- **Notes:** Database name inside PostgreSQL container.

#### `POSTGRES_USER`
- **Required:** Yes
- **Default:** `parapanteri_user`
- **Notes:** PostgreSQL username.

#### `POSTGRES_PASSWORD`
- **Required:** Yes
- **Notes:** Use a strong random password (32+ characters).
  Generate with: `openssl rand -base64 32`

---

### Redis

#### `REDIS_PASSWORD`
- **Required:** Yes
- **Notes:** Redis AUTH password. Generate with: `openssl rand -base64 24`
- **Note:** Docker Compose passes this to Redis with `--requirepass` and constructs `REDIS_URL` automatically.

---

### Telegram Bot

#### `BOT_TOKEN`
- **Required:** **Yes** (production)
- **Format:** `123456789:ABCdefGHIjklMNOpqrsTUVwxyz123456789`
- **How to get:** Message @BotFather on Telegram, use `/newbot`

#### `OWNER_TELEGRAM_ID`
- **Required:** **Yes** (production)
- **Format:** Numeric Telegram user ID (e.g., `123456789`)
- **How to get:** Message @userinfobot or @getidsbot on Telegram

#### `ADMIN_TELEGRAM_IDS`
- **Required:** No
- **Format:** Comma-separated numeric Telegram IDs (e.g., `123456789,987654321`)
- **Notes:** Additional users with admin access. Owner (`OWNER_TELEGRAM_ID`) is always admin.

---

### Stripe Payments

#### `STRIPE_SECRET_KEY`
- **Required:** For card payments
- **Format:** `sk_live_...` or `sk_test_...`
- **How to get:** https://dashboard.stripe.com/apikeys

#### `STRIPE_WEBHOOK_SECRET`
- **Required:** For Stripe webhooks
- **Format:** `whsec_...`
- **How to get:** After creating webhook endpoint, Stripe provides this secret
- **Notes:** See [03_STRIPE_WEBHOOK_PRODUCTION.md](./03_STRIPE_WEBHOOK_PRODUCTION.md)

#### `STRIPE_SUCCESS_URL`
- **Required:** For card payments
- **Format:** Full URL (e.g., `https://api.yourdomain.com/success`)
- **Notes:** Where customers are redirected after successful payment.

#### `STRIPE_CANCEL_URL`
- **Required:** For card payments
- **Format:** Full URL (e.g., `https://api.yourdomain.com/cancel`)
- **Notes:** Where customers are redirected after cancelled payment.

---

### Crypto Payments (USDT TRC20)

#### `CRYPTO_TRC20_USDT_ADDRESS`
- **Required:** For crypto payments
- **Format:** Base58 TRON address (starts with T)
- **How to get:** Create a TRON wallet at TronLink or exchange, get TRC20 deposit address

#### `TRON_API_BASE_URL`
- **Required:** For crypto payments
- **Default:** `https://api.trongrid.io`
- **Notes:** TronGrid API endpoint. Free tier has rate limits.

#### `TRON_API_KEY`
- **Required:** For production crypto scanning
- **How to get:** https://trongrid.io/api-key (free)
- **Notes:** Without API key, rate limits are very restrictive.

#### `CRYPTO_MIN_CONFIRMATIONS`
- **Required:** No
- **Default:** `19`
- **Notes:** Blocks until payment is considered confirmed. 19 = ~1 minute on TRON.

#### `CRYPTO_PAYMENT_EXPIRY_MINUTES`
- **Required:** No
- **Default:** `60`
- **Notes:** Unpaid orders expire and release reserved stock after this time.

#### `CRYPTO_SCAN_INTERVAL_SECONDS`
- **Required:** No
- **Default:** `30`
- **Notes:** How often the worker scans the wallet for incoming payments.

---

### URLs

#### `PUBLIC_BASE_URL`
- **Required:** **Yes** (production)
- **Format:** Full URL with scheme (e.g., `https://api.yourdomain.com`)
- **Notes:** Used for Stripe callback URLs, Telegram webhook.

#### `API_BASE_URL`
- **Required:** Auto
- **Default:** `http://api:8100`
- **Notes:** Internal Docker DNS name. Bot/worker use this to call API.

---

### JWT Authentication

#### `JWT_SECRET`
- **Required:** **Yes** (production)
- **Notes:** Secret key for signing JWTs. Use 48+ random characters.
  Generate with: `openssl rand -base64 48`
- **⚠️ Never commit this to version control!**

#### `JWT_EXPIRES_IN`
- **Required:** No
- **Default:** `7d`
- **Format:** Number + unit (`s`, `m`, `h`, `d`)

---

### Admin Web

#### `ADMIN_USERNAME`
- **Required:** For admin panel access
- **Default:** `admin`
- **Notes:** Basic auth username for admin panel.

#### `ADMIN_PASSWORD`
- **Required:** For admin panel access
- **Notes:** Basic auth password. Use a strong password.

---

### Store Configuration

#### `STORE_NAME`
- **Required:** No
- **Default:** `Para Panteri`
- **Notes:** Display name shown in bot messages.

#### `STORE_DEFAULT_CURRENCY`
- **Required:** No
- **Default:** `USD`
- **Values:** `USD`, `TRY`, `EUR`
- **Notes:** Default currency for new products.

#### `SUPPORT_CONTACT_URL`
- **Required:** No
- **Format:** URL (e.g., `https://t.me/your_support_channel`)
- **Notes:** Shown to customers in bot for support requests.

#### `STOCK_SECRET_KEY`
- **Required:** No
- **Notes:** Used to authenticate stock management requests.

---

## Generating Secure Secrets

```bash
# PostgreSQL password (32 chars)
openssl rand -base64 32

# Redis password (24 chars)
openssl rand -base64 24

# JWT secret (48 chars)
openssl rand -base64 48

# Stock secret key (32 chars)
openssl rand -base64 32
```

---

## Docker Compose Automatic Variables

These variables are automatically set by Docker Compose and should NOT be manually configured:

- `DATABASE_URL` - Constructed from POSTGRES_* variables
- `REDIS_URL` - Constructed from REDIS_PASSWORD
- `API_PORT` - Set to `8100`
- `API_BASE_URL` - Set to `http://api:8100`

---

## Validation

The config package (`@parapanteri/config`) validates all environment variables on startup. Invalid configuration causes a clear error message:

```
Error: Invalid environment variables: STRIPE_SECRET_KEY: Required, JWT_SECRET: String must have at least 32 characters
```

---

## Next Steps

- **Stripe:** [03_STRIPE_WEBHOOK_PRODUCTION.md](./03_STRIPE_WEBHOOK_PRODUCTION.md)
- **Crypto:** [06_CRYPTO_SCANNER_PRODUCTION_NOTES.md](./06_CRYPTO_SCANNER_PRODUCTION_NOTES.md)