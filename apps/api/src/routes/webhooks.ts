import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { handleStripeWebhook } from '../lib/stripe.js';

export async function webhookRoutes(app: FastifyInstance) {
  app.post('/webhooks/stripe', async (request: FastifyRequest, reply: FastifyReply) => {
    const signature = request.headers['stripe-signature'] as string;
    if (!signature) return reply.status(400).send({ error: 'Missing stripe-signature' });
    try {
      const payload = Buffer.isBuffer(request.body) ? request.body.toString() : JSON.stringify(request.body);
      await handleStripeWebhook(payload, signature);
      return reply.status(200).send({ received: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Webhook failed';
      if (message.includes('STRIPE_WEBHOOK_SECRET') || message.includes('not configured')) {
        return reply.status(503).send({ error: { code: 'CONFIGURATION_ERROR', message: 'Stripe webhook not configured' } });
      }
      return reply.status(400).send({ error: { code: 'WEBHOOK_ERROR', message } });
    }
  });
}