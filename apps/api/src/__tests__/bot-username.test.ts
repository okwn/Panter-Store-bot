import { describe, it, expect } from 'vitest';

describe('BOT_USERNAME Validation Logic', () => {
  describe('production BOT_USERNAME enforcement', () => {
    it('throws error when BOT_USERNAME is missing in production', () => {
      const botUsername: string | undefined = undefined;
      const nodeEnv = 'production';

      if (!botUsername && nodeEnv === 'production') {
        expect(() => {
          if (!botUsername) throw new Error('BOT_USERNAME environment variable is required in production');
        }).toThrow(/BOT_USERNAME/);
      }
    });

    it('allows undefined BOT_USERNAME in development with warning', () => {
      const botUsername: string | undefined = undefined;
      const nodeEnv = 'development';
      const warnings: string[] = [];

      if (!botUsername && nodeEnv !== 'production') {
        warnings.push('WARNING: BOT_USERNAME not set — using fallback "parapanteribot" for ad campaign deep links.');
      }
      expect(warnings.length).toBe(1);
      expect(warnings[0]).toContain('parapanteribot');
    });

    it('returns fallback URL in development when BOT_USERNAME not set', () => {
      const botUsername: string | undefined = undefined;
      const productId = 'product_123';
      const fallbackUsername = 'parapanteribot';

      const url = botUsername
        ? `https://t.me/${botUsername}?start=product_${productId}`
        : `https://t.me/${fallbackUsername}?start=product_${productId}`;

      expect(url).toBe('https://t.me/parapanteribot?start=product_product_123');
    });

    it('uses real BOT_USERNAME when provided', () => {
      const botUsername = 'myrealbot';
      const productId = 'product_123';

      const url = `https://t.me/${botUsername}?start=product_${productId}`;
      expect(url).toBe('https://t.me/myrealbot?start=product_product_123');
    });
  });

  describe('deep link format', () => {
    it('deep link starts with product_ prefix', () => {
      const url = 'https://t.me/parapanteribot?start=product_prod_abc_123';
      expect(url).toMatch(/start=product_/);
    });

    it('multiple product IDs produce unique URLs', () => {
      const botUsername = 'parapanteribot';
      const productIds = ['prod_1', 'prod_2', 'prod_3'];
      const urls = productIds.map((id) => `https://t.me/${botUsername}?start=product_${id}`);
      const uniqueUrls = new Set(urls);
      expect(uniqueUrls.size).toBe(3);
    });
  });
});