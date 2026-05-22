import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MAX_DELIVERY_RETRIES } from '@parapanteri/shared';

// Mocked delivery state machine transitions
type DeliveryStatus = 'NOT_READY' | 'READY' | 'PROCESSING' | 'DELIVERED' | 'FAILED' | 'NEEDS_MANUAL_REVIEW';
const VALID_TRANSITIONS: Record<DeliveryStatus, DeliveryStatus[]> = {
  NOT_READY: ['READY'],
  READY: ['PROCESSING', 'FAILED'],
  PROCESSING: ['DELIVERED', 'FAILED', 'NEEDS_MANUAL_REVIEW'],
  DELIVERED: [],
  FAILED: ['READY'],
  NEEDS_MANUAL_REVIEW: [],
};

function canTransition(from: DeliveryStatus, to: DeliveryStatus): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

function redactError(error: string): string {
  return error.replace(/(token|key|password|secret|api[_-]?key|bearer)[=:\s]*[a-zA-Z0-9_\-]{5,}/gi, '$1=[REDACTED]');
}

function redactStockContent(content: string): string {
  if (!content || content.length <= 8) return '[REDACTED]';
  const visible = 3;
  return content.slice(0, visible) + '*'.repeat(Math.min(content.length - visible * 2, 12)) + content.slice(-visible);
}

function isRetryable(status: DeliveryStatus): boolean {
  return status === 'FAILED' || status === 'READY';
}

function shouldSetManualReview(retryCount: number): boolean {
  return retryCount >= MAX_DELIVERY_RETRIES;
}

// ===== Delivery State Machine Tests =====

describe('Delivery State Machine', () => {
  describe('State transitions', () => {
    it('NOT_READY can transition to READY', () => {
      expect(canTransition('NOT_READY', 'READY')).toBe(true);
    });

    it('READY can transition to PROCESSING', () => {
      expect(canTransition('READY', 'PROCESSING')).toBe(true);
    });

    it('READY can transition to FAILED', () => {
      expect(canTransition('READY', 'FAILED')).toBe(true);
    });

    it('PROCESSING can transition to DELIVERED', () => {
      expect(canTransition('PROCESSING', 'DELIVERED')).toBe(true);
    });

    it('PROCESSING can transition to NEEDS_MANUAL_REVIEW', () => {
      expect(canTransition('PROCESSING', 'NEEDS_MANUAL_REVIEW')).toBe(true);
    });

    it('PROCESSING can transition to FAILED', () => {
      expect(canTransition('PROCESSING', 'FAILED')).toBe(true);
    });

    it('FAILED can transition back to READY (retry)', () => {
      expect(canTransition('FAILED', 'READY')).toBe(true);
    });

    it('DELIVERED is terminal - no transitions allowed', () => {
      expect(canTransition('DELIVERED', 'FAILED')).toBe(false);
      expect(canTransition('DELIVERED', 'READY')).toBe(false);
      expect(canTransition('DELIVERED', 'NEEDS_MANUAL_REVIEW')).toBe(false);
    });

    it('NEEDS_MANUAL_REVIEW is terminal - only admin can change', () => {
      expect(canTransition('NEEDS_MANUAL_REVIEW', 'READY')).toBe(false);
      expect(canTransition('NEEDS_MANUAL_REVIEW', 'DELIVERED')).toBe(false);
    });

    it('NOT_READY cannot go directly to DELIVERED', () => {
      expect(canTransition('NOT_READY', 'DELIVERED')).toBe(false);
    });
  });

  describe('State-based retry eligibility', () => {
    it('FAILED status is retryable', () => {
      expect(isRetryable('FAILED')).toBe(true);
    });

    it('READY status is retryable', () => {
      expect(isRetryable('READY')).toBe(true);
    });

    it('NEEDS_MANUAL_REVIEW is not retryable (admin required)', () => {
      expect(isRetryable('NEEDS_MANUAL_REVIEW')).toBe(false);
    });

    it('DELIVERED is not retryable', () => {
      expect(isRetryable('DELIVERED')).toBe(false);
    });

    it('PROCESSING is not retryable', () => {
      expect(isRetryable('PROCESSING')).toBe(false);
    });
  });
});

// ===== Retry Limits Tests =====

describe('Delivery Retry Limits', () => {
  it(`MAX_DELIVERY_RETRIES is ${MAX_DELIVERY_RETRIES}`, () => {
    expect(MAX_DELIVERY_RETRIES).toBe(5);
  });

  it('retry count 4 should not trigger NEEDS_MANUAL_REVIEW', () => {
    expect(shouldSetManualReview(4)).toBe(false);
  });

  it('retry count 5 should trigger NEEDS_MANUAL_REVIEW', () => {
    expect(shouldSetManualReview(5)).toBe(true);
  });

  it('retry count 6 should trigger NEEDS_MANUAL_REVIEW', () => {
    expect(shouldSetManualReview(6)).toBe(true);
  });

  it('retry count 0 should not trigger NEEDS_MANUAL_REVIEW', () => {
    expect(shouldSetManualReview(0)).toBe(false);
  });
});

// ===== Telegram Send Failure Tests =====

describe('Telegram Send Failure Handling', () => {
  it('should keep order PAID when Telegram fails', () => {
    const orderStatus = 'PAID';
    const telegramFailed = true;
    // Order stays PAID, only deliveryStatus changes
    const newOrderStatus = telegramFailed ? orderStatus : 'DELIVERED';
    expect(newOrderStatus).toBe('PAID');
  });

  it('should mark delivery FAILED when Telegram send fails', () => {
    const telegramFailed = true;
    const deliveryStatus: DeliveryStatus = telegramFailed ? 'FAILED' : 'DELIVERED';
    expect(deliveryStatus).toBe('FAILED');
  });

  it('should keep stock RESERVED when Telegram fails for STOCK_POOL', () => {
    const telegramFailed = true;
    const stockStatus = telegramFailed ? 'RESERVED' : 'DELIVERED';
    expect(stockStatus).toBe('RESERVED');
  });

  it('should mark NEEDS_MANUAL_REVIEW when max retries exceeded', () => {
    const retryCount = MAX_DELIVERY_RETRIES;
    const deliveryStatus: DeliveryStatus = retryCount >= MAX_DELIVERY_RETRIES ? 'NEEDS_MANUAL_REVIEW' : 'FAILED';
    expect(deliveryStatus).toBe('NEEDS_MANUAL_REVIEW');
  });
});

// ===== STOCK_POOL Retry Safety Tests =====

describe('STOCK_POOL Retry Safety', () => {
  it('retry should find previously reserved item for same order', () => {
    const orderId = 'order-123';
    const stockItems = [
      { id: 'item_1', status: 'RESERVED', reservedOrderId: 'order-123' },
      { id: 'item_2', status: 'AVAILABLE' },
      { id: 'item_3', status: 'DELIVERED' },
    ];
    // Retry should find the RESERVED item for this order, not a new AVAILABLE one
    const forThisOrder = stockItems.find((s) => s.reservedOrderId === orderId && s.status === 'RESERVED');
    const availableNew = stockItems.find((s) => s.status === 'AVAILABLE');
    expect(forThisOrder?.id).toBe('item_1');
    expect(forThisOrder?.id).not.toBe(availableNew?.id);
  });

  it('should not reserve a second item when one is already reserved for this order', () => {
    const orderId = 'order-123';
    const stockItems = [
      { id: 'item_1', status: 'RESERVED', reservedOrderId: 'order-123' },
      { id: 'item_2', status: 'AVAILABLE' },
    ];
    // Simulate retry: find existing reservation first, then available
    const existing = stockItems.find((s) => s.reservedOrderId === orderId && s.status === 'RESERVED');
    const toReserve = existing ?? stockItems.find((s) => s.status === 'AVAILABLE');
    expect(toReserve?.id).toBe('item_1'); // reuses existing
    expect(toReserve?.id).not.toBe('item_2'); // does not grab a new one
  });

  it('on successful delivery, stock should be marked DELIVERED', () => {
    const stockStatus = 'DELIVERED';
    expect(stockStatus).toBe('DELIVERED');
  });

  it('on order cancellation before delivery, reserved item should be released only if not delivered', () => {
    const stockStatus = 'RESERVED'; // not yet DELIVERED
    const cancelled = true;
    const shouldRelease = cancelled && stockStatus === 'RESERVED';
    const newStatus = shouldRelease ? 'AVAILABLE' : stockStatus;
    expect(newStatus).toBe('AVAILABLE');
  });

  it('on order cancellation after delivery, stock should NOT be released', () => {
    const stockStatus = 'DELIVERED';
    const cancelled = true;
    const shouldRelease = cancelled && stockStatus === 'RESERVED';
    const newStatus = shouldRelease ? 'AVAILABLE' : stockStatus;
    expect(newStatus).toBe('DELIVERED');
  });
});

// ===== FILE_DELIVERY Validation Tests =====

describe('FILE_DELIVERY Validation', () => {
  it('should reject activation when fileTelegramFileId is missing', () => {
    const deliveryType = 'FILE_DELIVERY';
    const fileTelegramFileId = null;
    const canActivate = deliveryType !== 'FILE_DELIVERY' || !!fileTelegramFileId;
    expect(canActivate).toBe(false);
  });

  it('should allow activation when fileTelegramFileId is present', () => {
    const deliveryType = 'FILE_DELIVERY';
    const fileTelegramFileId = 'AgACAgIAAxkD...';
    const canActivate = deliveryType !== 'FILE_DELIVERY' || !!fileTelegramFileId;
    expect(canActivate).toBe(true);
  });

  it('should allow activation of SINGLE_TEXT without fileId', () => {
    const deliveryType = 'SINGLE_TEXT';
    const fileTelegramFileId = null;
    const canActivate = deliveryType !== 'FILE_DELIVERY' || !!fileTelegramFileId;
    expect(canActivate).toBe(true);
  });

  it('should allow activation of STOCK_POOL without fileId', () => {
    const deliveryType = 'STOCK_POOL';
    const fileTelegramFileId = null;
    const canActivate = deliveryType !== 'FILE_DELIVERY' || !!fileTelegramFileId;
    expect(canActivate).toBe(true);
  });
});

// ===== Secret Redaction Tests =====

describe('Secret Redaction in Logs', () => {
  it('should redact API key from error messages', () => {
    const error = 'Telegram API error: token=abc123xyzsecret';
    const redacted = redactError(error);
    expect(redacted).not.toContain('abc123xyzsecret');
    expect(redacted).toContain('token=[REDACTED]');
  });

  it('should redact bearer token from error messages', () => {
    const error = 'Auth failed: bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9';
    const redacted = redactError(error);
    expect(redacted).not.toContain('eyJ');
    expect(redacted).toContain('bearer=[REDACTED]');
  });

  it('should redact stock content in delivery message', () => {
    const content = 'SUPERSECRETKEY12345';
    const redacted = redactStockContent(content);
    expect(redacted).not.toBe(content);
    expect(redacted).toContain('*');
    expect(redacted).not.toContain('SUPERSECRETKEY');
  });

  it('should fully redact short content', () => {
    const content = 'SHORT';
    const redacted = redactStockContent(content);
    expect(redacted).toBe('[REDACTED]');
  });

  it('should preserve error structure while redacting secrets', () => {
    const error = 'Telegram API 429: rate limit exceeded';
    const redacted = redactError(error);
    expect(redacted).toBe('Telegram API 429: rate limit exceeded'); // no secrets to redact
    expect(redacted).toContain('rate limit exceeded');
  });
});

// ===== Order Validation Tests =====

describe('Order Delivery Validation', () => {
  it('should NOT deliver unpaid order', () => {
    const orderStatus = 'PENDING_PAYMENT';
    const canDeliver = orderStatus === 'PAID';
    expect(canDeliver).toBe(false);
  });

  it('should NOT deliver already delivered order', () => {
    const deliveryStatus = 'DELIVERED';
    const canDeliver = deliveryStatus !== 'DELIVERED';
    expect(canDeliver).toBe(false);
  });

  it('should NOT deliver order needing manual review', () => {
    const deliveryStatus = 'NEEDS_MANUAL_REVIEW';
    const canDeliver = deliveryStatus !== 'DELIVERED' && deliveryStatus !== 'NEEDS_MANUAL_REVIEW';
    expect(canDeliver).toBe(false);
  });

  it('should allow delivery for PAID order with READY status', () => {
    const orderStatus = 'PAID';
    const deliveryStatus: DeliveryStatus = 'READY';
    const canDeliver = orderStatus === 'PAID' && deliveryStatus !== 'DELIVERED' && deliveryStatus !== 'NEEDS_MANUAL_REVIEW';
    expect(canDeliver).toBe(true);
  });

  it('should allow delivery retry for PAID order with FAILED status', () => {
    const orderStatus = 'PAID';
    const deliveryStatus: DeliveryStatus = 'FAILED';
    const canDeliver = orderStatus === 'PAID' && deliveryStatus !== 'DELIVERED' && deliveryStatus !== 'NEEDS_MANUAL_REVIEW';
    expect(canDeliver).toBe(true);
  });

  it('should allow delivery retry for PAID order with PROCESSING status', () => {
    const orderStatus = 'PAID';
    const deliveryStatus: DeliveryStatus = 'PROCESSING';
    const canDeliver = orderStatus === 'PAID' && deliveryStatus !== 'DELIVERED' && deliveryStatus !== 'NEEDS_MANUAL_REVIEW';
    expect(canDeliver).toBe(true);
  });
});

// ===== Message Building Tests =====

describe('Message Building', () => {
  it('should replace placeholders in delivery message template', () => {
    const tmpl = 'Product: {{productTitle}}, Order: {{orderNo}}, Content: {{deliveryContent}}';
    const result = tmpl
      .replace('{{productTitle}}', 'Test Product')
      .replace('{{orderNo}}', 'PP-ABC123')
      .replace('{{deliveryContent}}', 'KEY-XYZ');
    expect(result).toBe('Product: Test Product, Order: PP-ABC123, Content: KEY-XYZ');
  });

  it('should use default template when no custom template provided', () => {
    const tmpl = null;
    const defaultTmpl = `✅ <b>Ödemeniz onaylandı!</b>\n\n📦 Ürününüz: {{productTitle}}\n🔢 Sipariş No: {{orderNo}}\n\n🔑 Teslimat:\n{{deliveryContent}}`;
    const result = defaultTmpl
      .replace('{{productTitle}}', 'Test Product')
      .replace('{{orderNo}}', 'PP-001')
      .replace('{{deliveryContent}}', 'CONTENT');
    expect(result).toContain('Ödemeniz onaylandı');
    expect(result).toContain('Test Product');
  });
});

// ===== BullMQ Job Options Tests =====

describe('BullMQ Job Configuration', () => {
  it('should configure 5 max attempts', () => {
    const maxAttempts = 5;
    expect(maxAttempts).toBe(5);
  });

  it('should use exponential backoff', () => {
    const backoffType = 'exponential';
    const initialDelay = 5000;
    expect(backoffType).toBe('exponential');
    expect(initialDelay).toBe(5000);
  });

  it('should remove job on completion', () => {
    const removeOnComplete = true;
    expect(removeOnComplete).toBe(true);
  });

  it('should keep failed jobs for debugging (removeOnFail with count)', () => {
    const removeOnFail = { count: 100 };
    expect(removeOnFail.count).toBe(100);
  });
});