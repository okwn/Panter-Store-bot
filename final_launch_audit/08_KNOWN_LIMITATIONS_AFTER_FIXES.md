# 08 - Known Limitations After Fixes

The following are accepted limitations that do not block launch but should be documented:

---

## 1. TronGrid Free Tier Rate Limits
- TronGrid free tier has request limits
- 19 confirmations may be excessive for production (blocks need ~19 blocks ≈ 1 minute)
- **Recommendation:** Test with real testnet TX, tune `CRYPTO_MIN_CONFIRMATIONS` to 6-10 for faster confirmation

## 2. No Automatic Refund for Overpaid Crypto
- Overpaid crypto orders must be manually settled
- Merchant receives excess tokens with no automatic refund mechanism
- **Recommendation:** Document as manual process; consider adding refund address field

## 3. Admin Login via Telegram Code (No Password)
- Login uses 6-digit code via Telegram DM
- If Telegram is down, admins cannot log in
- **Mitigation:** Dev token endpoint available in non-production

## 4. No Web UI for Admin Management
- Admin creation requires direct DB insert or bot interaction
- No admin self-registration flow
- **Mitigation:** OWNER can create admins via admin panel

## 5. Stock Content Encryption Key is Static
- If `STOCK_SECRET_KEY` is lost, all encrypted stock is unrecoverable
- No key rotation mechanism
- **Mitigation:** Store `STOCK_SECRET_KEY` in a secrets manager

## 6. No Invoice Generation
- No PDF invoices for customers
- Stripe receipt is the only payment proof
- **Mitigation:** Stripe handles receipts

## 7. Single Telegram Bot for Customer + Admin
- One bot token used for both customer and admin flows
- Admin commands routed by Telegram ID, not separate bot
- **Limitation:** If bot is blocked, both customer and admin flows fail

## 8. No Multi-Currency Support in UI
- Products have single currency
- No currency conversion
- **Mitigation:** Product prices set per currency market

## 9. Ad Campaign Deep Link Fallback
- If `BOT_USERNAME` env is unset, deep links use `parapanteribot`
- Will break if bot username was different
- **Fix Required Before Launch:** Throw error if BOT_USERNAME not set in production

## 10. No Formal DB Migration Strategy
- `prisma migrate deploy` must be run manually before `docker compose up`
- No migration status check in startup sequence
- **Mitigation:** Document in README that migrations run before startup

## 11. Worker Is Stateless
- Worker fetches API via HTTP for delivery
- If API is overloaded, delivery jobs may timeout
- **Acceptable:** BullMQ handles retries

## 12. No Rate Limiting on Customer-Facing API
- `/api/v1/products`, `/api/v1/orders` have no rate limiting
- Only admin routes have per-operation rate limits
- **Note:** Global Fastify rate limit not applied (NG-1)

## 13. Audit Log Retention
- `auditLog` table grows indefinitely
- No archival or cleanup policy
- **Mitigation:** Implement cleanup cron (older than 90 days)

## 14. No E2E Test Suite (Phase 5 — RESOLVED)
- 342 unit tests but no Playwright/Cypress E2E tests
- Cannot simulate real browser purchase flows
- **Resolution:** E2E smoke test suite added in `tests/e2e/` with 8 scenario files covering all pilot checklist scenarios. Uses API-level testing with real DB + mocked external services. See `16_E2E_SMOKE_TEST_REPORT.md`.

## 15. Stripe Test Mode
- If `STRIPE_SECRET_KEY` starts with `sk_test_`, system is in Stripe test mode
- No automatic detection or warning in admin panel
- **Mitigation:** Check Stripe dashboard mode indicator