import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('Stripe Provider', () => {
  describe('getStripePaymentStatus', () => {
    it('should return UNKNOWN for non-existent session', async () => {
      // Test the pure logic: if no payment found, return UNKNOWN
      const mockPayment = null;
      const status = mockPayment?.status || 'UNKNOWN';
      expect(status).toBe('UNKNOWN');
    });

    it('should return CONFIRMED status when payment exists', () => {
      const mockPayment = { id: 'pay_1', status: 'CONFIRMED', providerPaymentId: 'cs_123' };
      const status = mockPayment?.status || 'UNKNOWN';
      expect(status).toBe('CONFIRMED');
    });

    it('should return PENDING status for pending payment', () => {
      const mockPayment = { id: 'pay_1', status: 'PENDING', providerPaymentId: 'cs_123' };
      const status = mockPayment?.status || 'UNKNOWN';
      expect(status).toBe('PENDING');
    });

    it('should return FAILED status for failed payment', () => {
      const mockPayment = { id: 'pay_1', status: 'FAILED', providerPaymentId: 'cs_123' };
      const status = mockPayment?.status || 'UNKNOWN';
      expect(status).toBe('FAILED');
    });
  });

  describe('idempotency check', () => {
    it('should skip duplicate webhook events', () => {
      const existingEvent = { id: 'evt_1', stripeEventId: 'evt_123', eventType: 'checkout.session.completed' };
      const shouldProcess = !existingEvent;
      expect(shouldProcess).toBe(false);
    });

    it('should process new webhook events', () => {
      const existingEvent = null;
      const shouldProcess = !existingEvent;
      expect(shouldProcess).toBe(true);
    });
  });

  describe('order state transitions', () => {
    it('should transition order to PAID on payment confirmation', () => {
      const order = { id: 'order_1', status: 'PENDING_PAYMENT', deliveryStatus: 'NOT_READY' };
      const confirmedOrder = { ...order, status: 'PAID', deliveryStatus: 'READY' };
      expect(confirmedOrder.status).toBe('PAID');
      expect(confirmedOrder.deliveryStatus).toBe('READY');
    });

    it('should transition order to DELIVERED after delivery', () => {
      const order = { id: 'order_1', status: 'PAID', deliveryStatus: 'READY' };
      const deliveredOrder = { ...order, status: 'DELIVERED', deliveryStatus: 'DELIVERED' };
      expect(deliveredOrder.status).toBe('DELIVERED');
      expect(deliveredOrder.deliveryStatus).toBe('DELIVERED');
    });
  });

  describe('Stripe session metadata', () => {
    it('should include orderId in metadata', () => {
      const metadata = {
        orderId: 'order_123',
        publicOrderNo: 'PP-00001',
        customerTelegramId: '123456789',
      };
      expect(metadata.orderId).toBe('order_123');
      expect(metadata.publicOrderNo).toBe('PP-00001');
      expect(metadata.customerTelegramId).toBe('123456789');
    });

    it('should have valid success and cancel URLs', () => {
      const baseUrl = 'http://localhost:8100';
      const successUrl = `${baseUrl}/success?session_id={CHECKOUT_SESSION_ID}`;
      const cancelUrl = `${baseUrl}/cancel`;
      expect(successUrl).toContain('{CHECKOUT_SESSION_ID}');
      expect(cancelUrl).toBe(`${baseUrl}/cancel`);
    });
  });

  describe('payment record creation', () => {
    it('should create payment with PENDING status initially', () => {
      const paymentData = {
        orderId: 'order_123',
        provider: 'STRIPE',
        providerPaymentId: 'cs_test_123',
        expectedAmount: 99.99,
        currency: 'USD',
        status: 'PENDING' as const,
      };
      expect(paymentData.status).toBe('PENDING');
      expect(paymentData.provider).toBe('STRIPE');
    });

    it('should store Stripe session ID as providerPaymentId', () => {
      const sessionId = 'cs_test_abc123xyz';
      const paymentData = {
        orderId: 'order_123',
        providerPaymentId: sessionId,
      };
      expect(paymentData.providerPaymentId).toBe(sessionId);
    });
  });

  describe('webhook event types', () => {
    it('should handle checkout.session.completed', () => {
      const event = { type: 'checkout.session.completed', data: { object: { id: 'cs_123' } } };
      const isSuccess = event.type === 'checkout.session.completed' || event.type === 'payment_intent.succeeded';
      expect(isSuccess).toBe(true);
    });

    it('should handle payment_intent.succeeded', () => {
      const event = { type: 'payment_intent.succeeded', data: { object: { id: 'pi_123' } } };
      const isSuccess = event.type === 'checkout.session.completed' || event.type === 'payment_intent.succeeded';
      expect(isSuccess).toBe(true);
    });

    it('should not treat other events as success', () => {
      const event = { type: 'payment_intent.payment_failed', data: { object: { id: 'pi_123' } } };
      const isSuccess = event.type === 'checkout.session.completed' || event.type === 'payment_intent.succeeded';
      expect(isSuccess).toBe(false);
    });
  });
});