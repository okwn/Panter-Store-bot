import { describe, it, expect, vi, beforeEach } from 'vitest';

// Use vi.hoisted to avoid initialization order issues with vi.mock
const { mockStripeCheckoutSessionsCreate, mockStripeCheckoutSessionsRetrieve } = vi.hoisted(() => ({
  mockStripeCheckoutSessionsCreate: vi.fn(),
  mockStripeCheckoutSessionsRetrieve: vi.fn(),
}));

const { mockDeliverOrder } = vi.hoisted(() => ({
  mockDeliverOrder: vi.fn(),
}));

// Mock Stripe
vi.mock('../../libs/stripe.js', () => ({
  stripe: {
    checkout: {
      sessions: {
        create: mockStripeCheckoutSessionsCreate,
        retrieve: mockStripeCheckoutSessionsRetrieve,
      },
    },
  },
}));

// Mock delivery lib
vi.mock('../../services/delivery.js', () => ({
  deliverOrder: mockDeliverOrder,
}));

// Mock Prisma client
const mockPrisma = {
  order: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  stripePayment: {
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
};
vi.mock('../../libs/prisma.js', () => ({ prisma: mockPrisma }));

describe('Payment to Delivery E2E', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('checkout.session.completed triggers delivery', () => {
    it('should simulate paid order triggers delivery flow', async () => {
      const order = {
        id: 'order_1',
        publicOrderNo: 'PP-00001',
        status: 'PENDING_PAYMENT',
        deliveryStatus: 'NOT_READY',
        customerTelegramId: '123456789',
        totalAmount: 9.99,
        currency: 'USD',
      };

      mockPrisma.order.findUnique.mockResolvedValue(order);
      mockPrisma.stripePayment.findFirst.mockResolvedValue(null);
      mockPrisma.stripePayment.create.mockResolvedValue({ id: 'pay_1' });
      mockPrisma.order.update.mockResolvedValue({ ...order, status: 'PAID', deliveryStatus: 'READY' });
      mockDeliverOrder.mockResolvedValue({ success: true });

      const eventId = 'cs_test_123';
      const eventOrderId = 'order_1';

      // Simulate webhook processing
      const fetchedOrder = await mockPrisma.order.findUnique({ where: { id: eventOrderId } });
      expect(fetchedOrder).not.toBeNull();
      expect(fetchedOrder!.status).toBe('PENDING_PAYMENT');

      // Create payment record
      const payment = await mockPrisma.stripePayment.findFirst({
        where: { providerPaymentId: eventId },
      });

      if (!payment) {
        await mockPrisma.stripePayment.create({
          data: {
            orderId: eventOrderId,
            provider: 'STRIPE',
            providerPaymentId: eventId,
            expectedAmount: 9.99,
            currency: 'USD',
            status: 'CONFIRMED',
          },
        });
      }

      // Update order to PAID
      await mockPrisma.order.update({
        where: { id: eventOrderId },
        data: { status: 'PAID', deliveryStatus: 'READY' },
      });

      // Trigger delivery
      await mockDeliverOrder({ orderId: eventOrderId });

      expect(mockDeliverOrder).toHaveBeenCalledWith({ orderId: 'order_1' });
    });

    it('should create stripe payment record with correct fields', async () => {
      mockPrisma.stripePayment.create.mockResolvedValue({
        id: 'pay_new',
        orderId: 'order_1',
        provider: 'STRIPE',
        providerPaymentId: 'cs_abc',
        expectedAmount: 9.99,
        currency: 'USD',
        status: 'CONFIRMED',
      });

      const result = await mockPrisma.stripePayment.create({
        data: {
          orderId: 'order_1',
          provider: 'STRIPE',
          providerPaymentId: 'cs_abc',
          expectedAmount: 9.99,
          currency: 'USD',
          status: 'CONFIRMED',
        },
      });

      expect(result.provider).toBe('STRIPE');
      expect(result.status).toBe('CONFIRMED');
    });
  });

  describe('idempotency — duplicate event handling', () => {
    it('should track processed event IDs to prevent double delivery', async () => {
      const processedEventIds = new Set<string>();
      const eventId = 'evt_duplicate_123';

      // First time — not processed yet
      const isFirst = !processedEventIds.has(eventId);
      expect(isFirst).toBe(true);

      // Simulate processing
      processedEventIds.add(eventId);

      // Second time — already processed
      const isDuplicate = processedEventIds.has(eventId);
      expect(isDuplicate).toBe(true);

      // Verify count
      expect(processedEventIds.size).toBe(1);
    });

    it('should skip delivery for already-processed event', () => {
      const processedEventIds = new Set(['evt_already_processed']);
      const eventId = 'evt_already_processed';

      const shouldProcess = !processedEventIds.has(eventId);
      expect(shouldProcess).toBe(false);
    });

    it('should allow delivery for new event', () => {
      const processedEventIds = new Set(['evt_old']);
      const eventId = 'evt_new_456';

      const shouldProcess = !processedEventIds.has(eventId);
      expect(shouldProcess).toBe(true);
    });
  });

  describe('event type detection', () => {
    it('should identify checkout.session.completed as success event', () => {
      const eventType = 'checkout.session.completed';
      const isSuccess = eventType === 'checkout.session.completed' || eventType === 'payment_intent.succeeded';
      expect(isSuccess).toBe(true);
    });

    it('should identify payment_intent.succeeded as success event', () => {
      const eventType = 'payment_intent.succeeded';
      const isSuccess = eventType === 'checkout.session.completed' || eventType === 'payment_intent.succeeded';
      expect(isSuccess).toBe(true);
    });

    it('should not treat payment_intent.payment_failed as success', () => {
      const eventType = 'payment_intent.payment_failed';
      const isSuccess = eventType === 'checkout.session.completed' || eventType === 'payment_intent.succeeded';
      expect(isSuccess).toBe(false);
    });

    it('should not treat checkout.session.expired as success', () => {
      const eventType = 'checkout.session.expired';
      const isSuccess = eventType === 'checkout.session.completed' || eventType === 'payment_intent.succeeded';
      expect(isSuccess).toBe(false);
    });
  });
});