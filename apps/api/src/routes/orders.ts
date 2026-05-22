import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { createOrder, getOrderById, getOrdersByCustomer } from '@parapanteri/db';
import { CreateOrderSchema } from '@parapanteri/shared';
import { createStripeSession } from '../lib/stripe.js';
import { createCryptoPayment, getCryptoPaymentStatus } from '../lib/crypto.js';
import { env } from '@parapanteri/config';
import { rateLimit, RATE_LIMITS } from '../lib/rate-limit.js';
import { incrementCounter } from '../lib/metrics.js';

// Kill switch — emergency disable all buying
function checkOrderAllowed(reply: FastifyReply, customerId: string): boolean {
  if (env.DISABLE_BUYING) {
    reply.status(503).send({
      error: {
        code: 'BUYING_DISABLED',
        message: 'Alışveriş şu an geçici olarak kapatıldı. Lütfen daha sonra tekrar deneyin.',
      },
    });
    return false;
  }
  return true;
}

function isPilotAllowed(telegramUserId: string): boolean {
  if (!env.PILOT_MODE) return true;
  return env.PILOT_ALLOWED_TELEGRAM_IDS.includes(telegramUserId);
}

export async function ordersRoutes(app: FastifyInstance) {
  app.post('/api/v1/orders', async (request: FastifyRequest, reply: FastifyReply) => {
    const data = CreateOrderSchema.parse(request.body);

    // Kill switch
    if (!checkOrderAllowed(reply, data.customerId)) {
      return;
    }

    // Pilot mode: check if user is allowed to purchase (when PILOT_MODE=true)
    if (!isPilotAllowed(data.customerId)) {
      return reply.status(403).send({
        error: {
          code: 'PILOT_NOT_ALLOWED',
          message: 'Pilot döneminde henüz alışveriş yapma yetkiniz yok. Yöneticinizle iletişime geçin.',
        },
      });
    }

    // Rate limit: 10 orders per minute per customerId
    const customerId = data.customerId;
    const rateLimitKey = `customer:buy:${customerId}`;
    const limitResult = await rateLimit(rateLimitKey, RATE_LIMITS.CUSTOMER_BUY.maxRequests, RATE_LIMITS.CUSTOMER_BUY.windowMs);
    if (!limitResult.allowed) {
      return reply.status(429).send({
        error: { code: 'RATE_LIMITED', message: 'Çok fazla sipariş. Lütfen bekleyin.', retryAfterMs: limitResult.retryAfterMs },
      });
    }

    const order = await createOrder({
      customerId: data.customerId,
      productId: data.productId,
      quantity: data.quantity ?? 1,
      paymentMethod: data.paymentMethod,
    });
    incrementCounter('orders_created_total');
    return reply.status(201).send({ data: order });
  });

  app.get('/api/v1/orders/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const order = await getOrderById(request.params.id);
    if (!order) {
      return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Sipariş bulunamadı' } });
    }
    return reply.send({ data: order });
  });

  app.get('/api/v1/orders', async (request: FastifyRequest<{ Querystring: { customerId?: string } }>, reply: FastifyReply) => {
    const { customerId } = request.query;
    if (!customerId) {
      return reply.status(400).send({ error: { code: 'BAD_REQUEST', message: 'customerId query parameter required' } });
    }
    const orders = await getOrdersByCustomer(customerId);
    return reply.send({ data: orders, meta: { total: orders.length } });
  });

  app.post('/api/v1/orders/:id/stripe-session', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    if (env.DISABLE_STRIPE) {
      return reply.status(503).send({ error: { code: 'SERVICE_UNAVAILABLE', message: 'Stripe payments are currently disabled.' } });
    }
    const order = await getOrderById(request.params.id);
    if (!order) {
      return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Sipariş bulunamadı' } });
    }
    if (!order.product) {
      return reply.status(400).send({ error: { code: 'BAD_REQUEST', message: 'Order has no product' } });
    }
    if (!env.STRIPE_SECRET_KEY) {
      return reply.status(503).send({ error: { code: 'SERVICE_UNAVAILABLE', message: 'Stripe not configured' } });
    }
    const baseUrl = env.PUBLIC_BASE_URL || `http://localhost:${env.API_PORT}`;
    const { sessionId, checkoutUrl } = await createStripeSession({
      orderId: order.id,
      publicOrderNo: order.publicOrderNo,
      productTitle: order.product.title,
      amount: Number(order.totalAmount),
      currency: order.currency,
      customerTelegramId: order.customer?.telegramUserId || '',
    });
    return reply.send({ data: { sessionId, checkoutUrl } });
  });

  app.post('/api/v1/orders/:id/crypto-session', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    if (env.DISABLE_CRYPTO) {
      return reply.status(503).send({ error: { code: 'SERVICE_UNAVAILABLE', message: 'Crypto payments are currently disabled.' } });
    }
    const order = await getOrderById(request.params.id);
    if (!order) {
      return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Sipariş bulunamadı' } });
    }
    if (!order.product) {
      return reply.status(400).send({ error: { code: 'BAD_REQUEST', message: 'Order has no product' } });
    }
    // Pilot mode: crypto disabled unless explicitly enabled
    if (env.PILOT_MODE && !env.PILOT_CRYPTO_ENABLED) {
      return reply.status(403).send({ error: { code: 'PILOT_CRYPTO_DISABLED', message: 'Pilot döneminde kripto ödeme aktif değil.' } });
    }
    if (!env.CRYPTO_TRC20_USDT_ADDRESS) {
      return reply.status(503).send({ error: { code: 'SERVICE_UNAVAILABLE', message: 'Crypto not configured' } });
    }
    const { destinationAddress, expectedAmount, expiresAt } = await createCryptoPayment({
      orderId: order.id,
      publicOrderNo: order.publicOrderNo,
      expectedAmount: Number(order.totalAmount),
      currency: order.currency,
      customerTelegramId: order.customer?.telegramUserId || '',
    });
    return reply.send({ data: { destinationAddress, expectedAmount, expiresAt: expiresAt.toISOString() } });
  });

  app.get('/api/v1/orders/:id/crypto-status', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    // Rate limit: 30 checks per minute per orderId (customer)
    const rateLimitKey = `customer:paymentcheck:${request.params.id}`;
    const limitResult = await rateLimit(rateLimitKey, RATE_LIMITS.PAYMENT_CHECK.maxRequests, RATE_LIMITS.PAYMENT_CHECK.windowMs);
    if (!limitResult.allowed) {
      return reply.status(429).send({
        error: { code: 'RATE_LIMITED', message: 'Çok fazla sorgulama. Lütfen bekleyin.', retryAfterMs: limitResult.retryAfterMs },
      });
    }

    const order = await getOrderById(request.params.id);
    if (!order) {
      return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Sipariş bulunamadı' } });
    }
    const status = await getCryptoPaymentStatus(request.params.id);
    return reply.send({ data: { status } });
  });
}
