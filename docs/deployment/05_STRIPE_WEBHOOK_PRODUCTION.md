# Stripe Webhook Production Setup

> How to configure Stripe webhooks for production card payment confirmations.

---

## How It Works

1. Customer pays with card on Stripe Checkout
2. Stripe sends webhook to `https://api.yourdomain.com/api/v1/webhooks/stripe`
3. API validates webhook signature using `STRIPE_WEBHOOK_SECRET`
4. API marks order as `PAID` and queues delivery

---

## Step 1: Get Webhook Signing Secret

### 1.1 Create Webhook Endpoint in Stripe Dashboard

1. Go to https://dashboard.stripe.com/webhooks
2. Click "Add endpoint"
3. Enter endpoint URL:
   ```
   https://api.yourdomain.com/api/v1/webhooks/stripe
   ```
4. Select events to listen for:
   - [x] `checkout.session.completed`
   - [x] `checkout.session.expired`
   - [x] `payment_intent.succeeded`
   - [x] `payment_intent.payment_failed`
5. Click "Add endpoint"

### 1.2 Copy Webhook Secret

After creating, Stripe shows a **Signing secret** like:
```
whsec_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

### 1.3 Add to .env.production

```bash
STRIPE_WEBHOOK_SECRET=whsec_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

Then restart the API container:
```bash
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production restart api
```

---

## Step 2: Local Development Testing

### 2.1 Install Stripe CLI

```bash
# Linux
curl -fsSL https://stripe.cli.stripe.com/stripe-alpha-1.0.0-linux-x86_64.zip -o stripe.zip
unzip stripe.zip
sudo mv stripe /usr/local/bin/stripe
rm stripe.zip

# Or via apt
sudo apt install stripe
```

### 2.2 Login to Stripe CLI

```bash
stripe login
```

### 2.3 Forward Webhooks to Local API

```bash
stripe listen --forward-to localhost:8100/api/v1/webhooks/stripe
```

You'll see output like:
```
Ready! You are listening to Stripe webhooks
-> Forwarding to http://localhost:8100/api/v1/webhooks/stripe

2026-01-15 03:00:00   --> checkout.session.completed [evt_xxx]
2026-01-15 03:00:01   --> payment_intent.succeeded [evt_xxx]
```

### 2.4 Get the Webhook Secret

The Stripe CLI outputs a test signing secret:
```
Your webhook signing secret is: whsec_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

Use this in your local `.env` for testing.

### 2.5 Trigger Test Events

```bash
# Test successful payment
stripe trigger checkout.session.completed

# Test expired session
stripe trigger checkout.session.expired
```

---

## Step 3: Verify Production Webhook

### 3.1 Check Webhook Logs in Stripe Dashboard

1. Go to https://dashboard.stripe.com/webhooks
2. Click on your webhook endpoint
3. Look at "Recent deliveries" section
4. Click on any delivery to see request/response details

### 3.2 Test with Real Card

Use Stripe's test card numbers:

| Number | Use |
|--------|-----|
| `4242 4242 4242 4242` | Successful payment |
| `4000 0000 0000 0002` | Declined |
| `4000 0000 0000 3220` | 3D Secure required |

### 3.3 Check API Logs

```bash
# Watch API logs during payment test
docker logs -f parapanteri_api 2>&1 | grep -i webhook

# Or watch all API logs
docker logs -f parapanteri_api 2>&1
```

You should see:
```
[Stripe] Webhook received: checkout.session.completed
[Stripe] Order marked as PAID: order_xxx
[Delivery] Job queued for order_xxx
```

---

## Step 4: Troubleshoot Webhook Issues

### Problem: Webhook not reaching API

**Check Nginx config:**
```bash
# Verify Stripe endpoint is configured
grep -A5 "webhooks/stripe" /etc/nginx/sites-available/parapanteri-store-bot.conf

# Check Nginx logs
sudo tail -f /var/log/nginx/access.log | grep webhook
```

**Check firewall:**
```bash
# Verify port 443 is open
sudo ufw status
```

### Problem: 500 error on webhook

**Check API logs:**
```bash
docker logs parapanteri_api 2>&1 | grep -A10 webhook
```

**Common causes:**
- `STRIPE_WEBHOOK_SECRET` not set or incorrect
- Database connection issue
- Prisma not connected

### Problem: Signature verification failed

**Check Nginx is not modifying body:**
```nginx
# This config MUST be present for Stripe webhooks:
proxy_request_buffering off;
```

The Nginx config in `infra/nginx/parapanteri-store-bot.conf` includes this by default.

### Problem: Order not marked as paid

**Check order exists:**
- The webhook uses `metadata.order_id` to find the order
- Verify Stripe Checkout session includes order ID in metadata

**Check worker is running:**
```bash
docker ps | grep worker
docker logs parapanteri_worker 2>&1 | tail -20
```

---

## Security Considerations

### 1. Always Verify Signatures

The API validates `Stripe-Signature` header against `STRIPE_WEBHOOK_SECRET`. Never skip this.

### 2. Idempotency

Stripe may send the same webhook multiple times. The API handles this by checking if order is already paid before processing.

### 3. Order Matters

Stripe webhooks arrive asynchronously. Always handle the case where the customer sees "paid" but the webhook hasn't arrived yet. The bot's payment check (`/pay_chk`) button handles this.

### 4. Rate Limits

Stripe webhooks are limited to:
- 80 events/second by default
- Can request increase via Stripe support

For high-volume stores, consider queueing webhook events instead of processing synchronously.

---

## Stripe Webhook Events Used

| Event | Action |
|-------|--------|
| `checkout.session.completed` | Mark order PAID, queue delivery |
| `checkout.session.expired` | Mark order CANCELLED (if applicable) |
| `payment_intent.succeeded` | Alternative trigger (backup) |
| `payment_intent.payment_failed` | Log failure, no automatic action |

---

## See Also

- [03_ENVIRONMENT_VARIABLES.md](./03_ENVIRONMENT_VARIABLES.md) - STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET
- [01_UBUNTU_24_DEPLOYMENT.md](./01_UBUNTU_24_DEPLOYMENT.md) - Complete deployment
- [PRODUCTION_CHECKLIST.md](./PRODUCTION_CHECKLIST.md) - Verification steps