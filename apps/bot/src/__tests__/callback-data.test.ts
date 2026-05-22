import { describe, it, expect } from 'vitest';
import {
  parseCallback,
  cb,
  getAction,
  getId,
  getId2,
  matchCallback,
} from '../callback-data.js';

describe('callback-data', () => {
  describe('cb()', () => {
    it('should build callback without id', () => {
      expect(cb('home')).toBe('home');
    });

    it('should build callback with id', () => {
      expect(cb('p', 'abc123')).toBe('p:abc123');
    });

    it('should handle action with multiple parts', () => {
      expect(cb('pay:sel', 'order123')).toBe('pay:sel:order123');
    });
  });

  describe('parseCallback()', () => {
    it('should parse simple action', () => {
      const result = parseCallback('home');
      expect(result).toEqual({ action: 'home', ids: [] });
    });

    it('should parse action with single id', () => {
      const result = parseCallback('p:abc123');
      expect(result).toEqual({ action: 'p', ids: ['abc123'] });
    });

    it('should parse action with multiple ids', () => {
      const result = parseCallback('pay:sel:order456:crypto');
      expect(result).toEqual({ action: 'pay', ids: ['sel', 'order456', 'crypto'] });
    });

    it('should return null for empty string', () => {
      expect(parseCallback('')).toBeNull();
    });

    it('should return null for undefined', () => {
      expect(parseCallback(undefined as unknown as string)).toBeNull();
    });
  });

  describe('getAction()', () => {
    it('should extract action from callback', () => {
      expect(getAction('p:abc123')).toBe('p');
    });

    it('should return empty string for invalid', () => {
      expect(getAction('')).toBe('');
    });
  });

  describe('getId()', () => {
    it('should get first id', () => {
      expect(getId('p:abc123')).toBe('abc123');
    });

    it('should return undefined when no id', () => {
      expect(getId('home')).toBeUndefined();
    });
  });

  describe('getId2()', () => {
    it('should get second id', () => {
      expect(getId2('pay:sel:order456')).toBe('order456');
    });

    it('should return undefined when no second id', () => {
      expect(getId2('p:abc123')).toBeUndefined();
    });
  });

  describe('matchCallback()', () => {
    it('should match exact string', () => {
      expect(matchCallback('home', 'home')).toBe(true);
    });

    it('should match prefix', () => {
      expect(matchCallback('p:abc123', 'p')).toBe(true);
    });

    it('should not match unrelated', () => {
      expect(matchCallback('home', 'p')).toBe(false);
    });

    it('should match regex pattern', () => {
      expect(matchCallback('p:abc123', /^p:/)).toBe(true);
    });

    it('should not match regex non-match', () => {
      expect(matchCallback('home', /^p:/)).toBe(false);
    });
  });
});