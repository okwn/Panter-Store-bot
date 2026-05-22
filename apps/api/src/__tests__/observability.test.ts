import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { getMetricsState, incrementCounter, setTimestamp, getPrometheusMetrics } from '../lib/metrics.js';
import { formatLog } from '../lib/structured-logger.js';

describe('Metrics', () => {
  beforeEach(() => {
    // Reset metrics state
    const state = getMetricsState();
    state.counters.orders_created_total = 0;
    state.counters.payments_confirmed_total = 0;
    state.counters.payments_failed_total = 0;
    state.counters.deliveries_success_total = 0;
    state.counters.deliveries_failed_total = 0;
    state.counters.crypto_scans_total = 0;
    state.counters.ad_posts_success_total = 0;
    state.counters.ad_posts_failed_total = 0;
    state.lastDeliveryProcessed = null;
    state.lastCryptoScan = null;
    state.lastAdSchedulerTick = null;
  });

  describe('counter incrementing', () => {
    it('increments orders_created_total', () => {
      incrementCounter('orders_created_total');
      incrementCounter('orders_created_total');
      expect(getMetricsState().counters.orders_created_total).toBe(2);
    });

    it('increments payments_confirmed_total', () => {
      incrementCounter('payments_confirmed_total');
      expect(getMetricsState().counters.payments_confirmed_total).toBe(1);
    });

    it('increments payments_failed_total', () => {
      incrementCounter('payments_failed_total');
      expect(getMetricsState().counters.payments_failed_total).toBe(1);
    });

    it('increments deliveries_success_total', () => {
      incrementCounter('deliveries_success_total');
      expect(getMetricsState().counters.deliveries_success_total).toBe(1);
    });

    it('increments deliveries_failed_total', () => {
      incrementCounter('deliveries_failed_total');
      expect(getMetricsState().counters.deliveries_failed_total).toBe(1);
    });

    it('increments crypto_scans_total', () => {
      incrementCounter('crypto_scans_total');
      expect(getMetricsState().counters.crypto_scans_total).toBe(1);
    });

    it('increments ad_posts_success_total', () => {
      incrementCounter('ad_posts_success_total');
      expect(getMetricsState().counters.ad_posts_success_total).toBe(1);
    });

    it('increments ad_posts_failed_total', () => {
      incrementCounter('ad_posts_failed_total');
      expect(getMetricsState().counters.ad_posts_failed_total).toBe(1);
    });

    it('increments by custom value', () => {
      incrementCounter('orders_created_total', 5);
      expect(getMetricsState().counters.orders_created_total).toBe(5);
    });
  });

  describe('timestamps', () => {
    it('sets lastDeliveryProcessed', () => {
      const before = Date.now();
      setTimestamp('lastDeliveryProcessed');
      const after = Date.now();
      const state = getMetricsState();
      expect(state.lastDeliveryProcessed).toBeGreaterThanOrEqual(before);
      expect(state.lastDeliveryProcessed).toBeLessThanOrEqual(after);
    });

    it('sets lastCryptoScan', () => {
      setTimestamp('lastCryptoScan');
      expect(getMetricsState().lastCryptoScan).not.toBeNull();
    });

    it('sets lastAdSchedulerTick', () => {
      setTimestamp('lastAdSchedulerTick');
      expect(getMetricsState().lastAdSchedulerTick).not.toBeNull();
    });
  });

  describe('Prometheus format', () => {
    it('returns Prometheus-formatted metrics', () => {
      incrementCounter('orders_created_total', 42);
      const output = getPrometheusMetrics();
      expect(output).toContain('# HELP orders_created_total');
      expect(output).toContain('# TYPE orders_created_total counter');
      expect(output).toContain('orders_created_total 42');
    });

    it('includes all counter metrics', () => {
      const output = getPrometheusMetrics();
      expect(output).toContain('payments_confirmed_total');
      expect(output).toContain('payments_failed_total');
      expect(output).toContain('deliveries_success_total');
      expect(output).toContain('deliveries_failed_total');
      expect(output).toContain('crypto_scans_total');
      expect(output).toContain('ad_posts_success_total');
      expect(output).toContain('ad_posts_failed_total');
    });

    it('includes gauge for lastDeliveryProcessed', () => {
      setTimestamp('lastDeliveryProcessed');
      const output = getPrometheusMetrics();
      expect(output).toContain('last_delivery_processed_timestamp');
    });

    it('output ends with newline', () => {
      const output = getPrometheusMetrics();
      expect(output.endsWith('\n')).toBe(true);
    });
  });
});

describe('Structured Logger', () => {
  describe('txHash masking', () => {
    it('masks txHash to first 6 and last 4 chars', () => {
      const entry = formatLog('info', 'Payment confirmed', { txHash: 'abc123def456ghi789jkl0' });
      expect(entry.context.txHash).toBe('abc123...jkl0');
    });

    it('masks short txHash', () => {
      const entry = formatLog('info', 'Payment confirmed', { txHash: 'abc' });
      expect(entry.context.txHash).toBe('****');
    });

    it('leaves normal fields unmasked', () => {
      const entry = formatLog('info', 'Order created', { orderId: 'order_123', publicOrderNo: 'PP-001' });
      expect(entry.context.orderId).toBe('order_123');
      expect(entry.context.publicOrderNo).toBe('PP-001');
    });
  });

  describe('customerTelegramId masking', () => {
    it('masks telegram ID to first 3 and last 3 chars', () => {
      const entry = formatLog('info', 'Customer action', { customerTelegramId: '123456789' });
      expect(entry.context.customerTelegramId).toBe('123***789');
    });

    it('masks short telegram ID', () => {
      const entry = formatLog('info', 'Customer action', { customerTelegramId: '12345' });
      expect(entry.context.customerTelegramId).toBe('****');
    });
  });

  describe('secret field masking', () => {
    it('masks password field', () => {
      const entry = formatLog('info', 'Login', { password: 'supersecret' });
      expect(entry.context.password).toBe('****');
    });

    it('masks stock secret key', () => {
      const entry = formatLog('info', 'Stock operation', { secret: 'mysecret' });
      expect(entry.context.secret).toBe('****');
    });

    it('masks token field', () => {
      const entry = formatLog('info', 'Auth', { token: 'bearer_abc123' });
      expect(entry.context.token).toBe('****');
    });
  });

  describe('log entry structure', () => {
    it('includes timestamp in ISO format', () => {
      const entry = formatLog('info', 'Test message');
      expect(entry.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    });

    it('includes level', () => {
      const entry = formatLog('error', 'Error occurred');
      expect(entry.level).toBe('error');
    });

    it('includes message', () => {
      const entry = formatLog('warn', 'Warning message');
      expect(entry.message).toBe('Warning message');
    });

    it('includes empty context when no fields', () => {
      const entry = formatLog('info', 'Simple log');
      expect(entry.context).toEqual({});
    });

    it('omits undefined values from context', () => {
      const entry = formatLog('info', 'Test', { orderId: undefined, message: 'test' } as any);
      expect(entry.context.orderId).toBeUndefined();
    });
  });
});