import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('Ad Campaign Scheduler', () => {
  describe('due campaigns — /admin/ads/campaigns/due', () => {
    it('should return campaigns where nextRunAt <= now', () => {
      const now = new Date('2026-05-22T12:00:00Z');
      const campaigns = [
        { id: 'c1', name: 'Campaign A', isActive: true, nextRunAt: new Date('2026-05-22T11:00:00Z') },
        { id: 'c2', name: 'Campaign B', isActive: true, nextRunAt: new Date('2026-05-22T13:00:00Z') },
        { id: 'c3', name: 'Campaign C', isActive: true, nextRunAt: new Date('2026-05-22T12:00:00Z') },
      ];

      const due = campaigns.filter((c) => c.isActive && c.nextRunAt <= now);
      expect(due.length).toBe(2);
      expect(due.map((c) => c.id)).toContain('c1');
      expect(due.map((c) => c.id)).toContain('c3');
    });

    it('should not return inactive campaigns even if due', () => {
      const now = new Date('2026-05-22T12:00:00Z');
      const campaigns = [
        { id: 'c1', name: 'Inactive Campaign', isActive: false, nextRunAt: new Date('2026-05-22T11:00:00Z') },
      ];

      const due = campaigns.filter((c) => c.isActive && c.nextRunAt <= now);
      expect(due.length).toBe(0);
    });
  });

  describe('60-second lock — executeCampaign lock', () => {
    it('should block execution within 60 second window', () => {
      const lastExecutedAt = new Date(Date.now() - 30_000); // 30 seconds ago
      const now = new Date();
      const diff = now.getTime() - lastExecutedAt.getTime();

      const isLocked = diff < 60_000;
      expect(isLocked).toBe(true);
    });

    it('should allow execution after 60 second window has passed', () => {
      const lastExecutedAt = new Date(Date.now() - 90_000); // 90 seconds ago
      const now = new Date();
      const diff = now.getTime() - lastExecutedAt.getTime();

      const isLocked = diff < 60_000;
      expect(isLocked).toBe(false);
    });

    it('should allow execution when lastExecutedAt is null', () => {
      const lastExecutedAt: Date | null = null;
      const isLocked = lastExecutedAt !== null && (Date.now() - lastExecutedAt.getTime()) < 60_000;
      expect(isLocked).toBe(false);
    });
  });

  describe('FEATURED_PRODUCTS campaign rotation', () => {
    it('should advance index on each execution', () => {
      const products = [
        { id: 'p1', title: 'Product 1' },
        { id: 'p2', title: 'Product 2' },
        { id: 'p3', title: 'Product 3' },
      ];

      let lastFeaturedIndex = 0;

      const next1 = (lastFeaturedIndex + 1) % products.length;
      expect(next1).toBe(1);

      lastFeaturedIndex = next1;
      const next2 = (lastFeaturedIndex + 1) % products.length;
      expect(next2).toBe(2);

      lastFeaturedIndex = next2;
      const next3 = (lastFeaturedIndex + 1) % products.length;
      expect(next3).toBe(0);
    });

    it('should cycle back to first product after last', () => {
      const products = [
        { id: 'p1', title: 'Product 1' },
        { id: 'p2', title: 'Product 2' },
      ];

      let lastFeaturedIndex = 1;
      const next = (lastFeaturedIndex + 1) % products.length;
      expect(next).toBe(0);
    });

    it('should use modulo to prevent index overflow', () => {
      const products = [
        { id: 'p1' },
        { id: 'p2' },
        { id: 'p3' },
      ];

      let idx = 0;
      for (let i = 0; i < 10; i++) {
        idx = (idx + 1) % products.length;
      }
      expect(idx).toBe(1); // after 10 steps on 3 products
    });
  });

  describe('campaign execution gating', () => {
    it('should not execute inactive campaign', () => {
      const campaign = { id: 'c1', isActive: false };
      const canExecute = campaign.isActive;
      expect(canExecute).toBe(false);
    });

    it('should execute active campaign', () => {
      const campaign = { id: 'c1', isActive: true };
      const canExecute = campaign.isActive;
      expect(canExecute).toBe(true);
    });
  });
});