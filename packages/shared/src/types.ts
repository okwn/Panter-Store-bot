// Re-export all schemas
export * from './schemas.js';

// ===== API Response Types =====

export interface ApiResponse<T> {
  data: T;
  meta?: {
    total?: number;
    page?: number;
    perPage?: number;
  };
}

export interface ApiError {
  error: {
    code: string;
    message: string;
    details?: unknown;
    requestId?: string;
  };
}

// ===== Event Types for Internal Messaging =====

export type DomainEvent =
  | { type: 'ORDER_CREATED'; payload: { orderId: string; publicOrderNo: string; customerId: string; productId: string } }
  | { type: 'ORDER_PAID'; payload: { orderId: string; paymentIntentId?: string } }
  | { type: 'ORDER_DELIVERED'; payload: { orderId: string; deliveredCode: string } }
  | { type: 'PAYMENT_FAILED'; payload: { orderId: string; reason: string } }
  | { type: 'STOCK_LOW'; payload: { productId: string; remainingStock: number } }
  | { type: 'STOCK_EXHAUSTED'; payload: { productId: string } }
  | { type: 'ORDER_EXPIRED'; payload: { orderId: string } };