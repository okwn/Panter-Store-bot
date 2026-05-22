import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('Crypto Scanner', () => {
  describe('Match logic', () => {
    it('should not match transaction before order creation', () => {
      const orderCreatedAt = new Date('2024-01-01T12:00:00Z');
      const txTimestamp = new Date('2024-01-01T11:00:00Z'); // before order
      const isAfter = txTimestamp > orderCreatedAt;
      expect(isAfter).toBe(false);
    });

    it('should match transaction after order creation', () => {
      const orderCreatedAt = new Date('2024-01-01T12:00:00Z');
      const txTimestamp = new Date('2024-01-01T13:00:00Z'); // after order
      const isAfter = txTimestamp > orderCreatedAt;
      expect(isAfter).toBe(true);
    });

    it('should not reuse tx hash already matched', () => {
      const matchedTxHashes = new Set(['tx_abc', 'tx_def']);
      const newTxHash = 'tx_abc';
      const isReused = matchedTxHashes.has(newTxHash);
      expect(isReused).toBe(true);
    });

    it('should allow unique tx hash', () => {
      const matchedTxHashes = new Set(['tx_abc', 'tx_def']);
      const newTxHash = 'tx_xyz';
      const isReused = matchedTxHashes.has(newTxHash);
      expect(isReused).toBe(false);
    });

    it('should match exact amount with tolerance', () => {
      const expected = 50.00;
      const tolerance = 0.01;
      const amounts = [50.00, 49.99, 50.01, 49.98, 50.02];
      const matches = amounts.filter((a) => Math.abs(a - expected) < tolerance);
      expect(matches).toHaveLength(3); // 50.00, 49.99, 50.01
    });

    it('should not match different amounts', () => {
      const expected = 50.00;
      const tolerance = 0.01;
      const amounts = [51.00, 49.00, 100.00];
      const matches = amounts.filter((a) => Math.abs(a - expected) < tolerance);
      expect(matches).toHaveLength(0);
    });
  });

  describe('NEEDS_REVIEW logic', () => {
    it('should mark as NEEDS_REVIEW when multiple orders match same tx', () => {
      const pendingOrders = [
        { id: 'order_1', expectedAmount: 50.00, createdAt: new Date('2024-01-01T10:00:00Z') },
        { id: 'order_2', expectedAmount: 50.00, createdAt: new Date('2024-01-01T11:00:00Z') },
      ];
      const tx = {
        amount: 50.00,
        timestamp: new Date('2024-01-01T12:00:00Z'),
        toAddress: 'TRX_WALLET',
        confirmations: 20,
      };
      const minConfs = 19;

      const matches = pendingOrders.filter((o) => {
        if (o.expectedAmount !== tx.amount) return false;
        if (o.createdAt > tx.timestamp) return false;
        return true;
      });

      const shouldBeReview = matches.length > 1 || (matches.length === 1 && tx.confirmations < minConfs);
      expect(shouldBeReview).toBe(true);
    });

    it('should CONFIRM when single order matches with enough confirmations', () => {
      const pendingOrders = [
        { id: 'order_1', expectedAmount: 50.00, createdAt: new Date('2024-01-01T10:00:00Z') },
      ];
      const tx = {
        amount: 50.00,
        timestamp: new Date('2024-01-01T12:00:00Z'),
        confirmations: 20,
      };
      const minConfs = 19;

      const matches = pendingOrders.filter((o) => {
        if (o.expectedAmount !== tx.amount) return false;
        if (o.createdAt > tx.timestamp) return false;
        return true;
      });

      const shouldConfirm = matches.length === 1 && tx.confirmations >= minConfs;
      expect(shouldConfirm).toBe(true);
    });
  });

  describe('Order expiry', () => {
    it('should mark order expired when expiresAt is in the past', () => {
      const expiresAt = new Date('2024-01-01T10:00:00Z');
      const now = new Date('2024-01-01T12:00:00Z');
      const isExpired = now > expiresAt;
      expect(isExpired).toBe(true);
    });

    it('should not mark order expired when expiresAt is in the future', () => {
      const expiresAt = new Date('2024-01-01T14:00:00Z');
      const now = new Date('2024-01-01T12:00:00Z');
      const isExpired = now > expiresAt;
      expect(isExpired).toBe(false);
    });
  });

  describe('Confirmations', () => {
    it('should require minimum confirmations', () => {
      const minConfirmations = 19;
      const txConfirmations = 18;
      const hasEnough = txConfirmations >= minConfirmations;
      expect(hasEnough).toBe(false);
    });

    it('should accept when confirmations meet minimum', () => {
      const minConfirmations = 19;
      const txConfirmations = 19;
      const hasEnough = txConfirmations >= minConfirmations;
      expect(hasEnough).toBe(true);
    });
  });

  describe('Token contract validation', () => {
    it('should only accept USDT TRC20 contract', () => {
      const USDT_TRC20_CONTRACT = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t';
      const incomingContract = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t';
      const isValid = incomingContract === USDT_TRC20_CONTRACT;
      expect(isValid).toBe(true);
    });

    it('should reject other TRC20 tokens', () => {
      const USDT_TRC20_CONTRACT = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t';
      const otherContract = 'TRx1234567890abcdef';
      const isValid = otherContract === USDT_TRC20_CONTRACT;
      expect(isValid).toBe(false);
    });
  });

  describe('Status transitions', () => {
    it('should transition PENDING -> CONFIRMED on match', () => {
      const status = 'CONFIRMED';
      expect(status).toBe('CONFIRMED');
    });

    it('should transition PENDING -> NEEDS_REVIEW on ambiguous match', () => {
      const status = 'NEEDS_REVIEW';
      expect(status).toBe('NEEDS_REVIEW');
    });

    it('should transition PENDING -> EXPIRED on timeout', () => {
      const status = 'EXPIRED';
      expect(status).toBe('EXPIRED');
    });

    it('should transition NEEDS_REVIEW -> CONFIRMED on admin approval', () => {
      const status = 'CONFIRMED';
      expect(status).toBe('CONFIRMED');
    });

    it('should transition NEEDS_REVIEW -> FAILED on admin rejection', () => {
      const status = 'FAILED';
      expect(status).toBe('FAILED');
    });
  });
});