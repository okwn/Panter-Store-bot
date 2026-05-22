import { describe, it, expect } from 'vitest';
import { formatMessage, t, TR } from '../messages.js';

describe('messages', () => {
  describe('t()', () => {
    it('should return translation for valid key', () => {
      expect(t('WELCOME_TITLE')).toBe(TR.WELCOME_TITLE);
    });

    it('should return key itself for missing translation', () => {
      expect(t('NON_EXISTENT_KEY' as keyof typeof TR)).toBe('NON_EXISTENT_KEY');
    });
  });

  describe('formatMessage()', () => {
    it('should replace single variable', () => {
      const result = formatMessage('Hello {name}!', { name: 'World' });
      expect(result).toBe('Hello World!');
    });

    it('should replace multiple variables', () => {
      const result = formatMessage('{greeting} {name}!', { greeting: 'Hi', name: 'World' });
      expect(result).toBe('Hi World!');
    });

    it('should handle number variables', () => {
      const result = formatMessage('Page {page}', { page: 1 });
      expect(result).toBe('Page 1');
    });

    it('should replace same variable multiple times', () => {
      const result = formatMessage('{x} + {x} = 2{x}', { x: '1' });
      expect(result).toBe('1 + 1 = 21');
    });

    it('should not modify template when no vars match', () => {
      const result = formatMessage('Hello World!', { name: 'Test' });
      expect(result).toBe('Hello World!');
    });

    it('should handle empty vars', () => {
      const result = formatMessage('Hello {name}!', {});
      expect(result).toBe('Hello {name}!');
    });
  });

  describe('TR translations', () => {
    it('should have all required customer-facing messages', () => {
      expect(TR.WELCOME_TITLE).toBeDefined();
      expect(TR.MENU_PRODUCTS).toBeDefined();
      expect(TR.MENU_FEATURED).toBeDefined();
      expect(TR.MENU_MY_ORDERS).toBeDefined();
      expect(TR.MENU_SUPPORT).toBeDefined();
      expect(TR.PRODUCTS_TITLE).toBeDefined();
      expect(TR.ORDERS_TITLE).toBeDefined();
      expect(TR.BUY_CARD).toBeDefined();
      expect(TR.BUY_CRYPTO).toBeDefined();
    });

    it('should have all order status translations', () => {
      expect(TR.ORDER_STATUS_PAID).toBeDefined();
      expect(TR.ORDER_STATUS_DELIVERED).toBeDefined();
      expect(TR.ORDER_STATUS_PENDING).toBeDefined();
      expect(TR.ORDERS_EMPTY).toBeDefined();
    });
  });
});