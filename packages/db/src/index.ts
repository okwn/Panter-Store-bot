import { PrismaClient } from '@prisma/client';

let _prisma: PrismaClient | undefined;

export function getPrisma(): PrismaClient {
  if (!_prisma) {
    _prisma = new PrismaClient({
      log: process.env['NODE_ENV'] === 'development' ? ['error', 'warn'] : ['error'],
    });
  }
  return _prisma;
}

export const prisma: PrismaClient = (globalThis as Record<string, unknown>)['__prisma'] as PrismaClient ?? getPrisma();

if (process.env['NODE_ENV'] !== 'test') {
  (globalThis as Record<string, unknown>)['__prisma'] = prisma;
}

export { PrismaClient };

export type {
  AdminUser,
  Customer,
  Product,
  ProductDeliveryConfig,
  StockItem,
  Order,
  Payment,
  DeliveryLog,
  TelegramGroup,
  AdCampaign,
  AdDeliveryLog,
  AuditLog,
  Incident,
} from '@prisma/client';

export {
  AdminRole,
  Currency,
  DeliveryType,
  ProductStatus,
  StockStatus,
  OrderStatus,
  DeliveryStatus,
  PaymentProvider,
  PaymentStatus,
  DeliveryLogStatus,
  AdMode,
  AdImageMode,
  AdDeliveryStatus,
  IncidentType,
  IncidentSeverity,
  IncidentStatus,
} from '@prisma/client';

export * from './services/product.service.js';
export * from './services/order.service.js';
export * from './services/stock.service.js';
export { releaseStaleReservedStock } from './services/stock.service.js';
export * from './services/customer.service.js';
export * from './services/ad-campaign.service.js';
export * from './services/audit-log.service.js';