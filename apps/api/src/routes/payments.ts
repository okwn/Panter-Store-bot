import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { getStripePaymentStatus } from '../lib/stripe.js';
import { rateLimit, RATE_LIMITS } from '../lib/rate-limit.js';

export async function paymentsRoutes(app: FastifyInstance) {
  app.get('/payments/:sessionId/status', async (request: FastifyRequest<{ Params: { sessionId: string } }>, reply: FastifyReply) => {
    // Rate limit: 30 per minute per sessionId (customer checking payment status)
    const rateLimitKey = `customer:paymentcheck:${request.params.sessionId}`;
    const limitResult = await rateLimit(rateLimitKey, RATE_LIMITS.PAYMENT_CHECK.maxRequests, RATE_LIMITS.PAYMENT_CHECK.windowMs);
    if (!limitResult.allowed) {
      return reply.status(429).send({
        error: { code: 'RATE_LIMITED', message: 'Çok fazla sorgulama. Lütfen bekleyin.', retryAfterMs: limitResult.retryAfterMs },
      });
    }

    const status = await getStripePaymentStatus(request.params.sessionId);
    return reply.send({ data: { status } });
  });
}