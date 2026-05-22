import { z } from 'zod';

// ===== Admin Schemas =====

export const AdminRoleSchema = z.enum(['OWNER', 'ADMIN', 'STAFF']);
export type AdminRole = z.infer<typeof AdminRoleSchema>;

export const CreateAdminSchema = z.object({
  telegramUserId: z.string(),
  username: z.string().nullable().optional(),
  displayName: z.string(),
  role: AdminRoleSchema.default('STAFF'),
});

export type CreateAdminSchemaType = z.infer<typeof CreateAdminSchema>;

// ===== Customer Schemas =====

export const CreateCustomerSchema = z.object({
  telegramUserId: z.string(),
  username: z.string().nullable().optional(),
  firstName: z.string(),
  lastName: z.string().nullable().optional(),
  languageCode: z.string().nullable().optional(),
});

export type CreateCustomerSchemaType = z.infer<typeof CreateCustomerSchema>;

// ===== Product Schemas =====

export const ProductStatusSchema = z.enum(['DRAFT', 'ACTIVE', 'PAUSED', 'ARCHIVED']);
export type ProductStatus = z.infer<typeof ProductStatusSchema>;

export const DeliveryTypeSchema = z.enum(['SINGLE_TEXT', 'FILE_DELIVERY', 'STOCK_POOL']);
export type DeliveryType = z.infer<typeof DeliveryTypeSchema>;

export const CurrencySchema = z.enum(['USD', 'EUR', 'TRY', 'USDT']);
export type Currency = z.infer<typeof CurrencySchema>;

export const CreateProductSchema = z.object({
  title: z.string().min(1).max(200),
  slug: z.string().min(1).max(220).regex(/^[a-z0-9-]+$/),
  shortDescription: z.string().min(1).max(500),
  fullDescription: z.string().max(10000).nullable().optional(),
  imageFileId: z.string().nullable().optional(),
  imageUrl: z.string().url().nullable().optional(),
  priceAmount: z.number().positive(),
  currency: CurrencySchema,
  status: ProductStatusSchema.default('DRAFT'),
  isFeatured: z.boolean().default(false),
  deliveryType: DeliveryTypeSchema,
  sortOrder: z.number().int().default(0),
  createdByAdminId: z.string().uuid().nullable().optional(),
});

export const UpdateProductSchema = CreateProductSchema.partial().omit({ slug: true });
export type CreateProductSchemaType = z.infer<typeof CreateProductSchema>;
export type UpdateProductSchemaType = z.infer<typeof UpdateProductSchema>;

// ===== Delivery Config Schemas =====

export const CreateDeliveryConfigSchema = z.object({
  productId: z.string().uuid(),
  singleTextContent: z.string().max(10000).nullable().optional(),
  fileTelegramFileId: z.string().nullable().optional(),
  fileName: z.string().max(255).nullable().optional(),
  fileMimeType: z.string().max(100).nullable().optional(),
  deliveryMessageTemplate: z.string().max(2000).nullable().optional(),
});

export const UpdateDeliveryConfigSchema = CreateDeliveryConfigSchema.omit({ productId: true }).partial();
export type CreateDeliveryConfigSchemaType = z.infer<typeof CreateDeliveryConfigSchema>;

// ===== Stock Schemas =====

export const StockStatusSchema = z.enum(['AVAILABLE', 'RESERVED', 'DELIVERED', 'DISABLED']);
export type StockStatus = z.infer<typeof StockStatusSchema>;

export const StockContentSchema = z.object({
  content: z.string().min(1).max(500),
});

export const BulkStockImportSchema = z.object({
  productId: z.string().uuid(),
  items: z.array(StockContentSchema).min(1).max(1000),
});

export type BulkStockImportSchemaType = z.infer<typeof BulkStockImportSchema>;

// ===== Order Schemas =====

export const OrderStatusSchema = z.enum(['CREATED', 'PENDING_PAYMENT', 'PAID', 'DELIVERED', 'FAILED', 'EXPIRED', 'REFUNDED', 'CANCELLED']);
export type OrderStatus = z.infer<typeof OrderStatusSchema>;

export const DeliveryStatusSchema = z.enum(['NOT_READY', 'READY', 'PROCESSING', 'DELIVERED', 'FAILED', 'NEEDS_MANUAL_REVIEW']);
export type DeliveryStatus = z.infer<typeof DeliveryStatusSchema>;

export const PaymentProviderSchema = z.enum(['STRIPE', 'CRYPTO_TRC20']);
export type PaymentProvider = z.infer<typeof PaymentProviderSchema>;

export const CreateOrderSchema = z.object({
  customerId: z.string().uuid(),
  productId: z.string().uuid(),
  quantity: z.number().int().positive().default(1),
  paymentMethod: PaymentProviderSchema,
});

export type CreateOrderSchemaType = z.infer<typeof CreateOrderSchema>;

// ===== Ad Campaign Schemas =====

export const AdModeSchema = z.enum(['FEATURED_PRODUCTS', 'SINGLE_PRODUCT', 'CUSTOM']);
export type AdMode = z.infer<typeof AdModeSchema>;

export const AdImageModeSchema = z.enum(['PRODUCT_IMAGE', 'CUSTOM_IMAGE', 'NONE']);
export type AdImageMode = z.infer<typeof AdImageModeSchema>;

export const CreateAdCampaignSchema = z.object({
  name: z.string().min(1).max(200),
  groupId: z.string().uuid(),
  productId: z.string().uuid().nullable().optional(),
  mode: AdModeSchema,
  isActive: z.boolean().default(true),
  intervalMinutes: z.number().int().positive(),
  messageTemplate: z.string().min(1).max(2000),
  buttonText: z.string().min(1).max(100),
  imageMode: AdImageModeSchema.default('PRODUCT_IMAGE'),
  customImageFileId: z.string().nullable().optional(),
});

export const UpdateAdCampaignSchema = CreateAdCampaignSchema.omit({ groupId: true }).partial();
export type CreateAdCampaignSchemaType = z.infer<typeof CreateAdCampaignSchema>;

// ===== Pagination =====

export const PaginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  perPage: z.coerce.number().int().positive().max(100).default(20),
  sort: z.string().optional().default('createdAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
});

export type Pagination = z.infer<typeof PaginationSchema>;

// ===== Audit Log =====

export const AuditActionSchema = z.enum([
  'PRODUCT_CREATED', 'PRODUCT_UPDATED', 'PRODUCT_ACTIVATED', 'PRODUCT_PAUSED', 'PRODUCT_ARCHIVED',
  'ORDER_CREATED', 'ORDER_PAID', 'ORDER_DELIVERED', 'ORDER_FAILED', 'ORDER_EXPIRED',
  'STOCK_ADDED', 'STOCK_RESERVED', 'STOCK_DELIVERED', 'STOCK_RELEASED',
  'ADMIN_CREATED', 'ADMIN_ROLE_CHANGED',
]);

export type AuditAction = z.infer<typeof AuditActionSchema>;

export const CreateAuditLogSchema = z.object({
  actorAdminId: z.string().uuid().nullable().optional(),
  action: AuditActionSchema,
  entityType: z.string(),
  entityId: z.string(),
  metadata: z.record(z.unknown()).nullable().optional(),
});

export type CreateAuditLogSchemaType = z.infer<typeof CreateAuditLogSchema>;