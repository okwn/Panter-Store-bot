# Payment Security

## Stripe Webhooks
- Idempotent via `PaymentWebhookEvent` table with `stripeEventId` unique constraint
- Duplicate events return 200 OK without reprocessing

## Crypto Transactions
- `txHash` unique constraint prevents double-matching
- `NEEDS_REVIEW` status for ambiguous matches (amount variance, multiple pending orders)
- Manual approval requires `order:manual_mark_paid` permission
- Approval stores reason + admin actor in `auditLog.metadata`

## Manual Payment Approval Flow
1. Admin reviews `NEEDS_REVIEW` crypto payment in admin panel
2. Clicks Approve — must confirm with reason (stored in audit log)
3. System marks order PAID, delivery READY, triggers BullMQ delivery job

## Security Rules
- No secrets logged (payment amounts, tx hashes, addresses)
- Webhook signature verification for Stripe
- Admin auth token: 24h expiry, base64 encoded `adminId:timestamp`
- Cannot manual-mark-paid without explicit `order:manual_mark_paid` permission