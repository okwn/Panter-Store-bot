/* eslint-disable @typescript-eslint/no-explicit-any */
import Stripe from 'stripe';
import { env } from '@parapanteri/config';
import { PrismaClient } from '@parapanteri/db';
import { Queue } from 'bullmq';
import IORedis from 'ioredis';
import { incrementCounter, setTimestamp } from './metrics.js';

const prisma = new PrismaClient();

function requireWebhookSecret(): string {
  const secret = env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    if (env.NODE_ENV === 'production') {
      throw new Error('STRIPE_WEBHOOK_SECRET environment variable is required in production');
    }
    throw new Error('STRIPE_WEBHOOK_SECRET is not configured');
  }
  return secret;
}

async function sendTelegramMessage(telegramUserId: string, text: string): Promise<void> {
  await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: telegramUserId, text, parse_mode: 'HTML', disable_web_page_preview: true }),
  });
}

export async function createStripeSession(input: {
  orderId: string;
  publicOrderNo: string;
  productTitle: string;
  amount: number;
  currency: string;
  customerTelegramId: string;
}): Promise<{ sessionId: string; checkoutUrl: string }> {
  const stripe = new Stripe(env.STRIPE_SECRET_KEY || '', { apiVersion: '2025-04-30.basil' as Stripe.LatestApiVersion });
  const baseUrl = env.PUBLIC_BASE_URL || 'http://localhost:8100';

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    payment_method_types: ['card'],
    line_items: [{
      price_data: { currency: input.currency.toLowerCase(), product_data: { name: input.productTitle }, unit_amount: Math.round(input.amount * 100) },
      quantity: 1,
    }],
    metadata: { orderId: input.orderId, publicOrderNo: input.publicOrderNo, customerTelegramId: input.customerTelegramId },
    success_url: `${baseUrl}/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${baseUrl}/cancel`,
  });

  await prisma.payment.create({
    data: {
      orderId: input.orderId,
      provider: 'STRIPE',
      providerPaymentId: session.id,
      expectedAmount: input.amount,
      currency: input.currency as 'USD' | 'EUR' | 'TRY' | 'USDT',
      status: 'PENDING',
    },
  });

  return { sessionId: session.id, checkoutUrl: session.url! };
}

export async function handleStripeWebhook(payload: string, signature: string): Promise<void> {
  const webhookSecret = requireWebhookSecret();
  const stripe = new Stripe(env.STRIPE_SECRET_KEY || '', { apiVersion: '2025-04-30.basil' as Stripe.LatestApiVersion });
  const event = stripe.webhooks.constructEvent(payload, signature, webhookSecret);

  const existing = await prisma.paymentWebhookEvent.findUnique({ where: { stripeEventId: event.id } });
  if (existing) return;

  if (event.type === 'checkout.session.completed' || event.type === 'payment_intent.succeeded') {
    await handlePaymentSuccess(event.data.object as Stripe.Checkout.Session);
  } else if (event.type === 'checkout.session.expired') {
    await handleCheckoutSessionExpired(event.data.object as Stripe.Checkout.Session);
  } else if (event.type === 'payment_intent.payment_failed') {
    await handlePaymentIntentFailed(event.data.object as Stripe.PaymentIntent);
  }

  await prisma.paymentWebhookEvent.create({ data: { stripeEventId: event.id, eventType: event.type } });
}

async function handlePaymentSuccess(session: Stripe.Checkout.Session): Promise<void> {
  const payment = await prisma.payment.findFirst({ where: { providerPaymentId: session.id } });
  if (!payment) return;
  if (payment.status !== 'PENDING') return; // Already processed

  await prisma.payment.update({
    where: { id: payment.id },
    data: { status: 'CONFIRMED', paidAmount: (session.amount_total || 0) / 100 },
  });

  const order = await prisma.order.update({
    where: { id: payment.orderId },
    data: { status: 'PAID', deliveryStatus: 'READY' },
  });

  incrementCounter('payments_confirmed_total');
  setTimestamp('lastDeliveryProcessed');
  await enqueueDelivery(order.id);

  await prisma.auditLog.create({
    data: {
      actorAdminId: 'stripe-webhook',
      action: 'STRIPE_PAYMENT_CONFIRMED',
      entityType: 'Payment',
      entityId: payment.id,
      metadata: { sessionId: session.id, orderId: payment.orderId },
    },
  });
}

async function handleCheckoutSessionExpired(session: Stripe.Checkout.Session): Promise<void> {
  const payment = await prisma.payment.findFirst({
    where: { providerPaymentId: session.id },
    include: { order: { include: { customer: true } } },
  });
  if (!payment) return;
  if (payment.status !== 'PENDING') return;

  await prisma.payment.update({ where: { id: payment.id }, data: { status: 'EXPIRED' } });
  await prisma.order.update({ where: { id: payment.orderId }, data: { status: 'EXPIRED' } });

  await prisma.auditLog.create({
    data: {
      actorAdminId: 'stripe-webhook',
      action: 'STRIPE_SESSION_EXPIRED',
      entityType: 'Payment',
      entityId: payment.id,
      metadata: { sessionId: session.id, orderId: payment.orderId },
    },
  });

  if (payment.order.customer?.telegramUserId) {
    const msg = `⏰ <b>Ödemenin süresi doldu!</b>\n\nSipariş No: ${payment.order.publicOrderNo}\n\nMağazaya dönüp tekrar ödeme yapabilirsiniz.`;
    await sendTelegramMessage(payment.order.customer.telegramUserId, msg).catch(() => {});
  }
}

async function handlePaymentIntentFailed(paymentIntent: Stripe.PaymentIntent): Promise<void> {
  const payment = await prisma.payment.findFirst({
    where: { providerPaymentId: paymentIntent.id },
    include: { order: { include: { customer: true } } },
  });
  if (!payment) return;
  if (!['PENDING', 'CREATED'].includes(payment.status)) return;

  await prisma.payment.update({ where: { id: payment.id }, data: { status: 'FAILED' } });
  await prisma.order.update({ where: { id: payment.orderId }, data: { status: 'FAILED' } });

  incrementCounter('payments_failed_total');

  await prisma.auditLog.create({
    data: {
      actorAdminId: 'stripe-webhook',
      action: 'STRIPE_PAYMENT_FAILED',
      entityType: 'Payment',
      entityId: payment.id,
      metadata: { paymentIntentId: paymentIntent.id, orderId: payment.orderId },
    },
  });

  if (payment.order.customer?.telegramUserId) {
    const msg = `❌ <b>Ödeme başarısız oldu!</b>\n\nSipariş No: ${payment.order.publicOrderNo}\n\nYeni bir sipariş oluşturarak tekrar deneyebilirsiniz.`;
    await sendTelegramMessage(payment.order.customer.telegramUserId, msg).catch(() => {});
  }
}

async function enqueueDelivery(orderId: string): Promise<void> {
  try {
    const redis = new (IORedis as unknown as { new(url: string): object })(env.REDIS_URL || 'redis://localhost:6380');
    const q = new Queue('delivery', { connection: redis });
    await q.add('deliver', { orderId }, { removeOnComplete: true });
  } catch { /* enqueue via worker HTTP */ }
}

export async function getStripePaymentStatus(sessionId: string): Promise<string> {
  const p = await prisma.payment.findFirst({ where: { providerPaymentId: sessionId } });
  return p?.status || 'UNKNOWN';
}