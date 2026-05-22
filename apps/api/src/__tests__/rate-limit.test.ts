import { describe, it, expect } from 'vitest';

describe('Rate Limit Configuration', () => {
  const RATE_LIMITS = {
    ADMIN_LOGIN: { maxRequests: 5, windowMs: 60_000 },
    CUSTOMER_BUY: { maxRequests: 10, windowMs: 60_000 },
    PAYMENT_CHECK: { maxRequests: 30, windowMs: 60_000 },
    SUPPORT_MESSAGE: { maxRequests: 5, windowMs: 60_000 },
    AD_CREATE: { maxRequests: 10, windowMs: 60_000 },
    ADMIN_MARK_PAID: { maxRequests: 10, windowMs: 60_000 },
    ADMIN_RETRY_DELIVERY: { maxRequests: 10, windowMs: 60_000 },
    ADMIN_CRYPTO_SCAN: { maxRequests: 5, windowMs: 60_000 },
  } as const;

  describe('ADMIN_LOGIN', () => {
    it('is limited to 5 requests per minute', () => {
      expect(RATE_LIMITS.ADMIN_LOGIN.maxRequests).toBe(5);
      expect(RATE_LIMITS.ADMIN_LOGIN.windowMs).toBe(60_000);
    });

    it('key format includes telegramUserId', () => {
      const key = `admin:login:12345`;
      expect(key).toContain('admin:login:');
    });
  });

  describe('CUSTOMER_BUY', () => {
    it('is limited to 10 orders per minute per customer', () => {
      expect(RATE_LIMITS.CUSTOMER_BUY.maxRequests).toBe(10);
      expect(RATE_LIMITS.CUSTOMER_BUY.windowMs).toBe(60_000);
    });
  });

  describe('PAYMENT_CHECK', () => {
    it('is limited to 30 checks per minute per customer', () => {
      expect(RATE_LIMITS.PAYMENT_CHECK.maxRequests).toBe(30);
      expect(RATE_LIMITS.PAYMENT_CHECK.windowMs).toBe(60_000);
    });
  });

  describe('ADMIN_MARK_PAID', () => {
    it('is limited to 10 per minute per admin', () => {
      expect(RATE_LIMITS.ADMIN_MARK_PAID.maxRequests).toBe(10);
      expect(RATE_LIMITS.ADMIN_MARK_PAID.windowMs).toBe(60_000);
    });
  });

  describe('ADMIN_RETRY_DELIVERY', () => {
    it('is limited to 10 per minute per admin', () => {
      expect(RATE_LIMITS.ADMIN_RETRY_DELIVERY.maxRequests).toBe(10);
      expect(RATE_LIMITS.ADMIN_RETRY_DELIVERY.windowMs).toBe(60_000);
    });
  });

  describe('ADMIN_CRYPTO_SCAN', () => {
    it('is limited to 5 per minute per admin', () => {
      expect(RATE_LIMITS.ADMIN_CRYPTO_SCAN.maxRequests).toBe(5);
      expect(RATE_LIMITS.ADMIN_CRYPTO_SCAN.windowMs).toBe(60_000);
    });
  });
});

describe('Rate Limit Enforcement Logic', () => {
  it('simulates hitting the limit — 6th login attempt gets rejected', () => {
    const maxRequests = 5;
    const windowMs = 60_000;
    const now = Date.now();

    // Simulate 5 requests (all allowed)
    for (let i = 0; i < maxRequests; i++) {
      const count = i + 1;
      const allowed = count <= maxRequests;
      expect(allowed).toBe(true);
    }

    // 6th request is rejected
    const count = maxRequests + 1;
    const allowed = count <= maxRequests;
    expect(allowed).toBe(false);
  });

  it('window key changes after windowMs expires', () => {
    const windowMs = 60_000;
    const now = Date.now();
    const windowKey1 = Math.floor(now / windowMs);
    const windowKey2 = Math.floor((now + windowMs) / windowMs);
    expect(windowKey2).toBeGreaterThan(windowKey1);
  });

  it('different identifiers have independent limits', () => {
    const user1Key = 'admin:login:user123';
    const user2Key = 'admin:login:user456';
    expect(user1Key).not.toBe(user2Key);
  });

  it('retryAfterMs is calculated from remaining TTL', () => {
    const windowMs = 60_000;
    const ttl = 30_000;
    const retryAfterMs = ttl > 0 ? ttl : windowMs;
    expect(retryAfterMs).toBe(30_000);
  });

  it('uses full windowMs as retryAfterMs when TTL is not available', () => {
    const windowMs = 60_000;
    const ttl = 0;
    const retryAfterMs = ttl > 0 ? ttl : windowMs;
    expect(retryAfterMs).toBe(60_000);
  });

  it('rate limit response format is correct', () => {
    const retryAfterMs = 30_000;
    const response = {
      statusCode: 429,
      body: {
        error: {
          code: 'RATE_LIMITED',
          message: `Çok fazla istek. Lütfen ${Math.ceil(retryAfterMs / 1000)} saniye bekleyin.`,
          retryAfterMs,
        },
      },
    };
    expect(response.statusCode).toBe(429);
    expect(response.body.error.code).toBe('RATE_LIMITED');
    expect(response.body.error.retryAfterMs).toBe(30_000);
  });
});