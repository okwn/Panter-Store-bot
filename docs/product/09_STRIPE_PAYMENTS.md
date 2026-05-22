# Stripe Payments Integration

## Overview

Stripe Checkout Sessions enable secure, PCI-compliant card payments. Payment confirmation never trusts client-side redirects — webhook delivery is the authoritative source of truth.

## Flow

```
Customer clicks "💳 Kart ile Öde"
  → Bot calls POST /api/v1/orders/:id/stripe-session
  → API creates Stripe Checkout Session (PENDING payment)
  → API stores Payment record (status: PENDING)
  → Bot shows "Ödemeyi Yap" button with Stripe Checkout URL
  → Customer pays on Stripe (or abandons)
  → Stripe sends webhook to POST /api/v1/webhooks/stripe
  → Webhook verifies signature, marks Payment CONFIRMED
  → Webhook marks Order PAID + deliveryStatus READY
  → Webhook enqueues BullMQ delivery job
  → Worker picks up job, marks order DELIVERED
  → Customer clicks "Ödemeyi Kontrol Et" → sees PAID status
```

## API Endpoints

### Create Stripe Session
```
POST /api/v1/orders/:id/stripe-session
Response: { data: { sessionId, checkoutUrl } }
```

### Stripe Webhook
```
POST /api/v1/webhooks/stripe
Headers: stripe-signature (required)
Body: raw Stripe event payload
```

### Payment Status
```
GET /api/v1/payments/:sessionId/status
Response: { data: { status: 'PENDING' | 'CONFIRMED' | 'FAILED' | 'UNKNOWN' } }
```

### Success/Cancel Pages
```
GET /success?session_id={CHECKOUT_SESSION_ID}
GET /cancel
```

## Stripe Events Handled

| Event | Action |
|-------|--------|
| `checkout.session.completed` | Mark payment CONFIRMED, order PAID+READY, enqueue delivery |
| `payment_intent.succeeded` | Same as above (Stripe may send both) |
| `payment_intent.payment_failed` | Mark payment FAILED |

## Idempotency

Every Stripe event is stored in `PaymentWebhookEvent(stripeEventId UNIQUE)` before processing. Duplicate events are silently discarded.

```
findUnique(stripeEventId) → exists? → return
process event
create(stripeEventId, eventType)
```

## Delivery Enqueue

On payment confirmation:
1. Try BullMQ: `new Queue('delivery').add('deliver', { orderId })`
2. If Redis unavailable: silent fail (webhook returns 200 anyway)

## Configuration

```env
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
PUBLIC_BASE_URL=https://yourdomain.com      # For success/cancel redirect URLs
```

## Webhook Testing with Stripe CLI

```bash
# Install Stripe CLI
brew install stripe/stripe-cli/stripe   # macOS
# or: https://stripe.com/docs/stripe-cli

# Login
stripe login

# Forward webhooks to local API
stripe listen --forward-to localhost:8100/api/v1/webhooks/stripe

# Copy the webhook signing secret (starts with whsec_)
# Add to STRIPE_WEBHOOK_SECRET in .env

# Trigger a test event
stripe trigger checkout.session.completed
```

Expected output in API logs:
```
[Delivery] Processing job <id>
[Delivery] Order <publicOrderNo> delivered successfully
```

## Database Schema

### Payment
```prisma
model Payment {
  id                String         @id @default(uuid())
  orderId           String
  provider          PaymentProvider  // STRIPE | CRYPTO_TRC20
  providerPaymentId String?        // Stripe session ID
  expectedAmount    Decimal        @db.Decimal(12, 2)
  paidAmount        Decimal?       @db.Decimal(12, 2)
  currency          Currency
  status            PaymentStatus  // PENDING | CONFIRMED | FAILED | EXPIRED | REFUNDED
}
```

### PaymentWebhookEvent (idempotency)
```prisma
model PaymentWebhookEvent {
  id            String   @id @default(uuid())
  stripeEventId String   @unique
  eventType     String
  processedAt   DateTime @default(now())
}
```

## Security Considerations

- Webhook signature is verified via `stripe.webhooks.constructEvent()` before any processing
- Raw request body is used for signature verification (not parsed JSON)
- Payment is never marked confirmed without valid webhook
- Order is never marked paid without payment confirmation
- Signing secret stored in environment variable, never in code
