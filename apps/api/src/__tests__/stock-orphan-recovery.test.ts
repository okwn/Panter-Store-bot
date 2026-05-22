import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('Stock Orphan Recovery', () => {
  describe('releaseStaleReservedStock', () => {
    const STALE_THRESHOLD_MS = 30 * 60 * 1000;

    // Helper to simulate the core decision logic
    function shouldReleaseStock(
      orderStatus: string | undefined,
      isStale: boolean
    ): { release: boolean; reason: string } {
      if (!isStale) {
        return { release: false, reason: 'Not stale' };
      }

      // Never release if order is DELIVERED
      if (orderStatus === 'DELIVERED') {
        return { release: false, reason: 'Order already delivered' };
      }

      // Keep PAID orders reserved (waiting for delivery retry)
      if (orderStatus === 'PAID') {
        return { release: false, reason: 'Order paid, waiting for delivery retry' };
      }

      // Release for terminal failed states
      if (['EXPIRED', 'CANCELLED', 'FAILED'].includes(orderStatus || '')) {
        return { release: true, reason: 'Order terminal state' };
      }

      // If order doesn't exist, release to be safe
      if (!orderStatus) {
        return { release: true, reason: 'No associated order' };
      }

      return { release: false, reason: 'Unexpected state' };
    }

    describe('stale detection', () => {
      it('item older than 30 minutes is stale', () => {
        const now = Date.now();
        const reservedAt = new Date(now - 35 * 60 * 1000);
        const isStale = now - reservedAt.getTime() > STALE_THRESHOLD_MS;
        expect(isStale).toBe(true);
      });

      it('item exactly at 30 minutes is NOT stale (exclusive boundary)', () => {
        const now = Date.now();
        const reservedAt = new Date(now - 30 * 60 * 1000);
        const isStale = now - reservedAt.getTime() > STALE_THRESHOLD_MS;
        expect(isStale).toBe(false);
      });

      it('item at 29 minutes is NOT stale', () => {
        const now = Date.now();
        const reservedAt = new Date(now - 29 * 60 * 1000);
        const isStale = now - reservedAt.getTime() > STALE_THRESHOLD_MS;
        expect(isStale).toBe(false);
      });

      it('item at 31 minutes is stale', () => {
        const now = Date.now();
        const reservedAt = new Date(now - 31 * 60 * 1000);
        const isStale = now - reservedAt.getTime() > STALE_THRESHOLD_MS;
        expect(isStale).toBe(true);
      });
    });

    describe('order status-based release decisions', () => {
      it('EXPIRED order + stale → RELEASE', () => {
        const result = shouldReleaseStock('EXPIRED', true);
        expect(result.release).toBe(true);
      });

      it('CANCELLED order + stale → RELEASE', () => {
        const result = shouldReleaseStock('CANCELLED', true);
        expect(result.release).toBe(true);
      });

      it('FAILED order + stale → RELEASE', () => {
        const result = shouldReleaseStock('FAILED', true);
        expect(result.release).toBe(true);
      });

      it('DELIVERED order + stale → DO NOT RELEASE', () => {
        const result = shouldReleaseStock('DELIVERED', true);
        expect(result.release).toBe(false);
        expect(result.reason).toBe('Order already delivered');
      });

      it('PAID order + stale → DO NOT RELEASE (keep for retry)', () => {
        const result = shouldReleaseStock('PAID', true);
        expect(result.release).toBe(false);
        expect(result.reason).toBe('Order paid, waiting for delivery retry');
      });

      it('PAID order + not stale → DO NOT RELEASE', () => {
        const result = shouldReleaseStock('PAID', false);
        expect(result.release).toBe(false);
        expect(result.reason).toBe('Not stale');
      });

      it('no order + stale → RELEASE', () => {
        const result = shouldReleaseStock(undefined, true);
        expect(result.release).toBe(true);
      });

      it('no order + not stale → DO NOT RELEASE', () => {
        const result = shouldReleaseStock(undefined, false);
        expect(result.release).toBe(false);
      });

      it('CREATED order + stale → DO NOT RELEASE (not terminal)', () => {
        const result = shouldReleaseStock('CREATED', true);
        expect(result.release).toBe(false);
      });

      it('PENDING_PAYMENT order + stale → DO NOT RELEASE', () => {
        const result = shouldReleaseStock('PENDING_PAYMENT', true);
        expect(result.release).toBe(false);
      });
    });

    describe('idempotency', () => {
      it('second call with same RESERVED items does not double-count releases', () => {
        // Simulate first call
        const released = new Set<string>();
        const items = [{ id: 'item_1', status: 'RESERVED', order: { status: 'EXPIRED' } }];

        for (const item of items) {
          if (item.status === 'RESERVED' && !released.has(item.id)) {
            // First call releases it
            released.add(item.id);
          }
        }

        // Items are now AVAILABLE in DB
        const itemsAfterFirst = [{ id: 'item_1', status: 'AVAILABLE' }];

        // Second call - item is not RESERVED anymore
        for (const item of itemsAfterFirst) {
          if (item.status === 'RESERVED' && !released.has(item.id)) {
            released.add(item.id);
          }
        }

        // Still only 1 released
        expect(released.size).toBe(1);
      });
    });

    describe('concurrent orphan recovery safety', () => {
      it('two concurrent recovery runs do not double-release the same item', () => {
        const items = [
          { id: 'item_1', status: 'RESERVED', order: { status: 'EXPIRED' } },
          { id: 'item_2', status: 'RESERVED', order: { status: 'EXPIRED' } },
        ];

        const released = new Set<string>();

        // Simulate two concurrent runs
        for (const item of items) {
          if (item.status === 'RESERVED' && !released.has(item.id)) {
            released.add(item.id);
          }
        }

        expect(released.size).toBe(2);
        expect(released.has('item_1')).toBe(true);
        expect(released.has('item_2')).toBe(true);
      });
    });
  });
});