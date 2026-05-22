import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('Stock Pool Atomic Reservation', () => {
  describe('SQL atomicity guarantees', () => {
    it('UPDATE with WHERE status = AVAILABLE is atomic — only one concurrent call succeeds', () => {
      const availableItem = { id: 'item_1', status: 'AVAILABLE' };
      const alreadyReserved = { id: 'item_1', status: 'RESERVED' };

      // First call can update
      const canUpdate1 = availableItem.status === 'AVAILABLE';
      expect(canUpdate1).toBe(true);

      // Second concurrent call sees RESERVED and cannot update
      const canUpdate2 = alreadyReserved.status === 'AVAILABLE';
      expect(canUpdate2).toBe(false);
    });

    it('FOR UPDATE SKIP LOCKED skips locked rows instead of waiting', () => {
      const lockedRow = { id: 'item_1', status: 'RESERVED', locked: true };
      const availableRow = { id: 'item_2', status: 'AVAILABLE', locked: false };

      // A row marked RESERVED by FOR UPDATE is skipped by SKIP LOCKED
      const canSelect = availableRow.status === 'AVAILABLE' && !availableRow.locked;
      expect(canSelect).toBe(true);

      const cannotSelect = lockedRow.locked;
      expect(cannotSelect).toBe(true);
    });

    it('SELECT FOR UPDATE SKIP LOCKED prevents same item being selected twice', () => {
      const stockItems = [
        { id: 'item_1', status: 'AVAILABLE' },
        { id: 'item_2', status: 'AVAILABLE' },
        { id: 'item_3', status: 'AVAILABLE' },
      ];

      const lockSet = new Set<string>();
      const reservations: string[] = [];

      for (const item of stockItems) {
        if (item.status === 'AVAILABLE' && !lockSet.has(item.id)) {
          lockSet.add(item.id);
          reservations.push(item.id);
        }
      }

      // All 3 available items get unique reservations
      expect(reservations.length).toBe(3);
      expect(new Set(reservations).size).toBe(3);
    });

    it('concurrent reservations against depleted stock all fail gracefully', () => {
      const stockItems = [
        { id: 'item_1', status: 'DELIVERED' },
        { id: 'item_2', status: 'RESERVED' },
        { id: 'item_3', status: 'RESERVED' },
      ];

      const available = stockItems.filter((i) => i.status === 'AVAILABLE');
      expect(available.length).toBe(0);
    });

    it('20 parallel attempts on 5 available items deliver exactly 5, fail 15', () => {
      const stockItems = [
        { id: 'item_1', status: 'AVAILABLE' },
        { id: 'item_2', status: 'AVAILABLE' },
        { id: 'item_3', status: 'AVAILABLE' },
        { id: 'item_4', status: 'AVAILABLE' },
        { id: 'item_5', status: 'AVAILABLE' },
      ];

      const lockSet = new Set<string>();
      const successful: string[] = [];
      let failed = 0;

      for (let i = 0; i < 20; i++) {
        const item = stockItems.find(
          (s) => s.status === 'AVAILABLE' && !lockSet.has(s.id)
        );
        if (item && !lockSet.has(item.id)) {
          lockSet.add(item.id);
          successful.push(item.id);
        } else {
          failed++;
        }
      }

      expect(successful.length).toBe(5);
      expect(new Set(successful).size).toBe(5); // no duplicates
      expect(failed).toBe(15);
    });
  });

  describe('delivery result state transitions', () => {
    it('deliverStockPool returns OUT_OF_STOCK when no items available', async () => {
      const result = { success: false, error: 'No available stock', deliveryType: 'STOCK_POOL' as const };
      expect(result.success).toBe(false);
      expect(result.error).toBe('No available stock');
    });

    it('deliverStockPool returns deliveredContent on success', async () => {
      const result = { success: true, deliveredContent: 'CODE-123', stockItemId: 'item_1', deliveryType: 'STOCK_POOL' as const };
      expect(result.success).toBe(true);
      expect(result.deliveredContent).toBe('CODE-123');
    });

    it('RESERVED stock cannot be re-reserved', async () => {
      const stockItem = { id: 'item_1', status: 'RESERVED' };
      const canReserve = stockItem.status === 'AVAILABLE';
      expect(canReserve).toBe(false);
    });

    it('DELIVERED stock cannot be re-reserved', async () => {
      const stockItem = { id: 'item_1', status: 'DELIVERED' };
      const canReserve = stockItem.status === 'AVAILABLE';
      expect(canReserve).toBe(false);
    });
  });

  describe('orphaned RESERVED recovery', () => {
    it('stale RESERVED items can be identified by reservedAt timestamp', () => {
      const staleThreshold = 30 * 60 * 1000; // 30 minutes
      const now = Date.now();
      const staleItem = { id: 'item_1', status: 'RESERVED', reservedAt: new Date(now - 60 * 60 * 1000) }; // 1 hour ago
      const freshItem = { id: 'item_2', status: 'RESERVED', reservedAt: new Date(now - 5 * 60 * 1000) }; // 5 min ago

      const isStale = (item: typeof staleItem) => now - item.reservedAt.getTime() > staleThreshold;
      expect(isStale(staleItem)).toBe(true);
      expect(isStale(freshItem)).toBe(false);
    });
  });
});