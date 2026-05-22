import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { deliverOrder, retryDelivery } from '../../lib/delivery.js';
import { incrementCounter } from '../../lib/metrics.js';

export async function adminDeliveryRoutes(app: FastifyInstance) {
  app.post('/admin/delivery/:orderId/execute', async (request: FastifyRequest<{ Params: { orderId: string } }>, reply: FastifyReply) => {
    const { orderId } = request.params;
    const result = await deliverOrder(orderId);
    if (result.success) {
      incrementCounter('deliveries_success_total');
      return reply.send({ success: true, deliveryType: result.deliveryType, deliveredContent: result.deliveredContent ? '[REDACTED]' : undefined, stockItemId: result.stockItemId });
    }
    incrementCounter('deliveries_failed_total');
    return reply.status(400).send({ success: false, error: result.error, deliveryType: result.deliveryType });
  });

  app.post('/admin/delivery/:orderId/retry', async (request: FastifyRequest<{ Params: { orderId: string } }>, reply: FastifyReply) => {
    const { orderId } = request.params;
    const result = await retryDelivery(orderId);
    if (result.success) {
      incrementCounter('deliveries_success_total');
      return reply.send({ success: true, deliveryType: result.deliveryType });
    }
    incrementCounter('deliveries_failed_total');
    return reply.status(400).send({ success: false, error: result.error, deliveryType: result.deliveryType });
  });
}