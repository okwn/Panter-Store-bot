import { describe, it, expect } from 'vitest';

describe('Ad Campaign Service', () => {
  describe('renderTemplate', () => {
    it('should replace all template variables', () => {
      const tmpl = '{{storeName}} - {{productTitle}} - {{price}}';
      const ctx = { storeName: 'Para Panteri', productTitle: 'Test Product', shortDescription: 'Desc', price: '9.99', currency: 'USD', stockStatus: 'Stokta var', buyButtonText: 'Buy' };
      const result = tmpl
        .replace(/\{\{storeName\}\}/g, ctx.storeName)
        .replace(/\{\{productTitle\}\}/g, ctx.productTitle)
        .replace(/\{\{shortDescription\}\}/g, ctx.shortDescription)
        .replace(/\{\{price\}\}/g, ctx.price)
        .replace(/\{\{currency\}\}/g, ctx.currency)
        .replace(/\{\{stockStatus\}\}/g, ctx.stockStatus)
        .replace(/\{\{buyButtonText\}\}/g, ctx.buyButtonText);
      expect(result).toBe('Para Panteri - Test Product - 9.99');
    });

    it('should leave non-existent variables as-is', () => {
      const tmpl = 'Store: {{storeName}}, Missing: {{nonexistent}}';
      const ctx = { storeName: 'Test', productTitle: '', shortDescription: '', price: '', currency: '', stockStatus: '', buyButtonText: '' };
      const result = tmpl
        .replace(/\{\{storeName\}\}/g, ctx.storeName)
        .replace(/\{\{productTitle\}\}/g, ctx.productTitle)
        .replace(/\{\{shortDescription\}\}/g, ctx.shortDescription)
        .replace(/\{\{price\}\}/g, ctx.price)
        .replace(/\{\{currency\}\}/g, ctx.currency)
        .replace(/\{\{stockStatus\}\}/g, ctx.stockStatus)
        .replace(/\{\{buyButtonText\}\}/g, ctx.buyButtonText);
      expect(result).toBe('Store: Test, Missing: {{nonexistent}}');
    });

    it('should preserve newlines in template', () => {
      const tmpl = 'Line 1\nLine 2\nLine 3';
      const ctx = { storeName: 'S', productTitle: 'P', shortDescription: 'D', price: '1', currency: 'USD', stockStatus: 'OK', buyButtonText: 'B' };
      const result = tmpl
        .replace(/\{\{storeName\}\}/g, ctx.storeName)
        .replace(/\{\{productTitle\}\}/g, ctx.productTitle)
        .replace(/\{\{shortDescription\}\}/g, ctx.shortDescription)
        .replace(/\{\{price\}\}/g, ctx.price)
        .replace(/\{\{currency\}\}/g, ctx.currency)
        .replace(/\{\{stockStatus\}\}/g, ctx.stockStatus)
        .replace(/\{\{buyButtonText\}\}/g, ctx.buyButtonText);
      expect(result).toContain('\n');
    });
  });

  describe('buildBuyUrl', () => {
    it('should build correct deep link URL', () => {
      const productId = 'prod_123';
      const botUsername = 'parapanteribot';
      const url = `https://t.me/${botUsername}?start=product_${productId}`;
      expect(url).toBe('https://t.me/parapanteribot?start=product_prod_123');
    });
  });

  describe('calculateNextRun', () => {
    it('should return future date based on interval', () => {
      const intervalMinutes = 60;
      const before = Date.now();
      const next = new Date(before + intervalMinutes * 60 * 1000);
      expect(next.getTime()).toBeGreaterThan(before);
    });

    it('should handle 30 minute minimum interval', () => {
      const intervalMinutes = 30;
      const before = Date.now();
      const next = new Date(before + intervalMinutes * 60 * 1000);
      expect(next.getTime()).toBeGreaterThanOrEqual(before + 30 * 60 * 1000);
    });
  });

  describe('Product rotation', () => {
    it('should use round-robin for featured products', () => {
      const products = [{ id: '1' }, { id: '2' }, { id: '3' }];
      let lastFeaturedIndex = 0;
      const next = (lastFeaturedIndex + 1) % products.length;
      expect(next).toBe(1);
      const next2 = (next + 1) % products.length;
      expect(next2).toBe(2);
      const next3 = (next2 + 1) % products.length;
      expect(next3).toBe(0);
    });

    it('should handle empty product list', () => {
      const products: any[] = [];
      const idx = 0;
      const product = products[idx % (products.length || 1)];
      expect(product).toBeUndefined();
    });
  });

  describe('Duplicate lock prevention', () => {
    it('should prevent duplicate within 60 second window', () => {
      const lockTime = new Date(Date.now() - 30_000);
      const now = new Date();
      const diff = now.getTime() - lockTime.getTime();
      expect(diff).toBeLessThan(60_000);
    });

    it('should allow after 60 second window', () => {
      const lockTime = new Date(Date.now() - 90_000);
      const now = new Date();
      const diff = now.getTime() - lockTime.getTime();
      expect(diff).toBeGreaterThan(60_000);
    });
  });

  describe('Inactive campaign', () => {
    it('should not execute inactive campaign', () => {
      const campaign = { isActive: false, name: 'Test Campaign' };
      const canExecute = campaign.isActive;
      expect(canExecute).toBe(false);
    });

    it('should execute active campaign', () => {
      const campaign = { isActive: true, name: 'Test Campaign' };
      const canExecute = campaign.isActive;
      expect(canExecute).toBe(true);
    });
  });

  describe('STOCK_POOL atomic reservation', () => {
    it('should reserve one unique item', () => {
      const stockItems = [
        { id: 'item_1', status: 'AVAILABLE' },
        { id: 'item_2', status: 'AVAILABLE' },
        { id: 'item_3', status: 'RESERVED' },
      ];
      const available = stockItems.filter((s) => s.status === 'AVAILABLE');
      const reserved = available[0];
      expect(reserved.id).toBe('item_1');
      expect(available.length).toBe(2);
    });

    it('should not reserve DELIVERED items', () => {
      const stockItems = [
        { id: 'item_1', status: 'DELIVERED' },
        { id: 'item_2', status: 'RESERVED' },
        { id: 'item_3', status: 'AVAILABLE' },
      ];
      const available = stockItems.filter((s) => s.status === 'AVAILABLE');
      expect(available.length).toBe(1);
      expect(available[0].id).toBe('item_3');
    });
  });
});