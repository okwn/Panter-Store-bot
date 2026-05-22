# 10 - Known Limitations

## Confirmed Limitations

| # | Limitation | Impact | Workaround |
|---|------------|-------|------------|
| L01 | No rate limiting on API or login | HIGH | Implement @fastify/rate-limit before launch |
| L02 | Crypto scanner is polling, not event-driven | MEDIUM | Acceptable for MVP; webhook upgrade possible |
| L03 | RESERVED stock orphaned if Telegram fails after reserve | HIGH | Manual admin intervention; orphan cleanup cron needed |
| L04 | 19 crypto confirmations default — slow | MEDIUM | Set `CRYPTO_MIN_CONFIRMATIONS=6` in production |
| L05 | TronGrid free tier rate limits apply | MEDIUM | Use API key; set `CRYPTO_SCAN_INTERVAL_SECONDS=60` |
| L06 | Bot product creation has no visual preview | LOW | Admin web panel has preview; bot shows text summary |
| L07 | Admin token in localStorage (XSS risk) | MEDIUM | Use httpOnly cookie in production |
| L08 | Bot fetchWithRetry has no timeout | MEDIUM | Add AbortSignal to fetch calls |
| L09 | Admin auth token is base64, not JWT | LOW | Upgrade to JWT with HMAC for production |
| L10 | No scheduled orphan RESERVED stock cleanup | HIGH | Add cron job to release RESERVED items >30 min old |
| L11 | No Redis reconnect with backoff | MEDIUM | ioredis auto-reconnects but no exponential backoff |
| L12 | No Prisma connection retry on startup | MEDIUM | App fails if DB unavailable at start |

---

## Documented in Other Files

- **Stripe webhook secret required:** `docs/deployment/05_STRIPE_WEBHOOK_PRODUCTION.md`
- **Crypto scanner production notes:** `docs/deployment/06_CRYPTO_SCANNER_PRODUCTION_NOTES.md`
- **Rate limiting gap:** `14_RELEASE_CANDIDATE_STATUS.md` (marked ❌)
- **Stock race condition:** `15_KNOWN_LIMITATIONS.md`

---

## Minor / Acceptable

- Admin bot session in-memory Map (lost on restart)
- No 2FA for admin login
- No pagination on some admin list endpoints (uses take/skip)
- No DB-level constraints on order status transitions (business logic enforces)
- Stock SECRET_KEY optional — unencrypted codes acceptable for MVP