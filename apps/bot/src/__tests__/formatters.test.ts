import { describe, it, expect } from 'vitest';

// Mock types for testing formatters
interface MockOrder {
  publicOrderNo: string;
  product?: { title: string };
  status: string;
  paymentMethod: string | null;
  createdAt: Date;
  totalAmount: { toString: () => string };
  currency: string;
}

interface MockProduct {
  id: string;
  title: string;
  shortDescription: string;
  priceAmount: { toString: () => string };
  currency: string;
  deliveryType: string;
  isFeatured: boolean;
  imageUrl?: string | null;
}

// Helper formatters that replicate the bot logic for testing
function formatOrderSummary(order: MockOrder): string {
  const statusMap: Record<string, string> = {
    CREATED: 'Oluşturuldu',
    PENDING_PAYMENT: 'Ödeme Bekliyor',
    PAID: 'Ödendi',
    DELIVERED: 'Teslim Edildi',
    FAILED: 'Başarısız',
    EXPIRED: 'Süresi Doldu',
  };

  const payMethod = order.paymentMethod === 'STRIPE' ? 'Kart (Stripe)' : 'Kripto (USDT)';
  const statusText = statusMap[order.status] || order.status;

  return `${order.publicOrderNo} — ${order.product?.title || 'Ürün'}
   ${statusText} • ${payMethod}`;
}

function formatProductCard(product: MockProduct, index: number): string {
  const price = `${product.priceAmount} ${product.currency}`;
  const deliveryBadge = product.deliveryType === 'SINGLE_TEXT' ? '⚡' :
    product.deliveryType === 'FILE_DELIVERY' ? '📁' : '🎫';

  return `${index + 1}. ${product.title} — ${price} ${deliveryBadge}`;
}

function formatOrderDetail(order: MockOrder): string {
  const statusMap: Record<string, string> = {
    CREATED: 'Oluşturuldu',
    PENDING_PAYMENT: 'Ödeme Bekliyor',
    PAID: 'Ödendi',
    DELIVERED: 'Teslim Edildi',
    FAILED: 'Başarısız',
    EXPIRED: 'Süresi Doldu',
    REFUNDED: 'İade Edildi',
    CANCELLED: 'İptal Edildi',
  };

  const payMethod = order.paymentMethod === 'STRIPE' ? 'Kart (Stripe)' : 'Kripto (USDT)';
  const statusText = statusMap[order.status] || order.status;
  const date = order.createdAt.toLocaleDateString('tr-TR');

  return `Sipariş No: ${order.publicOrderNo}
Ürün: ${order.product?.title || 'Ürün'}
Durum: ${statusText}
Ödeme: ${payMethod}
Tarih: ${date}
Toplam: ${order.totalAmount} ${order.currency}`;
}

describe('formatters', () => {
  describe('formatOrderSummary()', () => {
    it('should format order with stripe payment', () => {
      const order: MockOrder = {
        publicOrderNo: 'PP-ABC123',
        product: { title: 'Test Ürün' },
        status: 'PENDING_PAYMENT',
        paymentMethod: 'STRIPE',
        createdAt: new Date(),
        totalAmount: { toString: () => '9.99' },
        currency: 'USD',
      };

      const result = formatOrderSummary(order);
      expect(result).toContain('PP-ABC123');
      expect(result).toContain('Test Ürün');
      expect(result).toContain('Ödeme Bekliyor');
      expect(result).toContain('Kart (Stripe)');
    });

    it('should format order with crypto payment', () => {
      const order: MockOrder = {
        publicOrderNo: 'PP-XYZ789',
        product: { title: 'Dijital Ürün' },
        status: 'PAID',
        paymentMethod: 'CRYPTO_TRC20',
        createdAt: new Date(),
        totalAmount: { toString: () => '19.99' },
        currency: 'USDT',
      };

      const result = formatOrderSummary(order);
      expect(result).toContain('PP-XYZ789');
      expect(result).toContain('Kripto (USDT)');
    });

    it('should handle missing product', () => {
      const order: MockOrder = {
        publicOrderNo: 'PP-NOPROD',
        product: undefined,
        status: 'CREATED',
        paymentMethod: 'STRIPE',
        createdAt: new Date(),
        totalAmount: { toString: () => '5.00' },
        currency: 'USD',
      };

      const result = formatOrderSummary(order);
      expect(result).toContain('PP-NOPROD');
      expect(result).toContain('Ürün');
    });
  });

  describe('formatProductCard()', () => {
    it('should format single text delivery product', () => {
      const product: MockProduct = {
        id: 'prod-1',
        title: 'Premium Key',
        shortDescription: 'Premium feature key',
        priceAmount: { toString: () => '29.99' },
        currency: 'USD',
        deliveryType: 'SINGLE_TEXT',
        isFeatured: true,
      };

      const result = formatProductCard(product, 0);
      expect(result).toContain('Premium Key');
      expect(result).toContain('29.99 USD');
      expect(result).toContain('⚡');
    });

    it('should format file delivery product', () => {
      const product: MockProduct = {
        id: 'prod-2',
        title: 'E-Book',
        shortDescription: 'Digital book',
        priceAmount: { toString: () => '9.99' },
        currency: 'EUR',
        deliveryType: 'FILE_DELIVERY',
        isFeatured: false,
      };

      const result = formatProductCard(product, 1);
      expect(result).toContain('E-Book');
      expect(result).toContain('📁');
    });

    it('should format stock pool product', () => {
      const product: MockProduct = {
        id: 'prod-3',
        title: 'Gift Card',
        shortDescription: 'Gift card code',
        priceAmount: { toString: () => '25.00' },
        currency: 'USDT',
        deliveryType: 'STOCK_POOL',
        isFeatured: true,
      };

      const result = formatProductCard(product, 2);
      expect(result).toContain('Gift Card');
      expect(result).toContain('🎫');
    });
  });

  describe('formatOrderDetail()', () => {
    it('should format full order detail', () => {
      const order: MockOrder = {
        publicOrderNo: 'PP-DETAIL123',
        product: { title: 'Full Detail Product' },
        status: 'DELIVERED',
        paymentMethod: 'STRIPE',
        createdAt: new Date('2026-05-20'),
        totalAmount: { toString: () => '49.99' },
        currency: 'USD',
      };

      const result = formatOrderDetail(order);
      expect(result).toContain('PP-DETAIL123');
      expect(result).toContain('Full Detail Product');
      expect(result).toContain('Teslim Edildi');
      expect(result).toContain('Kart (Stripe)');
      expect(result).toContain('49.99 USD');
    });
  });
});