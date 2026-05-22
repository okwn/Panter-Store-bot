// ===== Telegram Bot =====

export const BOT_COMMANDS = {
  START: 'start',
  HELP: 'help',
  PRODUCTS: 'products',
  ORDERS: 'orders',
  ORDER: 'order',
  CANCEL: 'cancel',
} as const;

export const BOT_KEYBOARDS = {
  MAIN_MENU: 'main_menu',
  PRODUCT_LIST: 'product_list',
  PRODUCT_DETAIL: 'product_detail',
  PAYMENT_METHODS: 'payment_methods',
  MY_ORDERS: 'my_orders',
} as const;

// ===== Messages =====

export const MESSAGES = {
  WELCOME: 'Para Panteri Mağaza Bot\'a hoş geldiniz! 🐾',
  WELCOME_ADMIN: '👋 Admin paneline hoş geldiniz.',
  PRODUCT_NOT_FOUND: 'Ürün bulunamadı.',
  ORDER_NOT_FOUND: 'Sipariş bulunamadı.',
  PAYMENT_PENDING: 'Ödeme bekleniyor. Lütfen {amount} {currency} ödeyin.',
  PAYMENT_COMPLETED: 'Ödemeniz tamamlandı! Siparişiniz işleniyor.',
  DELIVERY_SUCCESS: '🎉 Ürününüz hazır!\n\n{content}',
  INVALID_AMOUNT: 'Geçersiz miktar.',
  STOCK_EMPTY: 'Bu ürün şu anda tükenmiştir.',
  HELP_TEXT: 'Mevcut komutlar:\n/start - Botu başlat\n/products - Ürünleri listele\n/orders - Siparişlerimi görüntüle\n/help - Yardım',
} as const;

// ===== HTTP Status Codes =====

export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
  INTERNAL_SERVER_ERROR: 500,
} as const;

// ===== Payment Providers =====

export const PAYMENT_PROVIDERS = {
  STRIPE: 'stripe',
  CRYPTO: 'crypto',
} as const;

// ===== Retry Config =====

export const RETRY_CONFIG = {
  MAX_ATTEMPTS: 3,
  INITIAL_DELAY_MS: 1000,
  MAX_DELAY_MS: 30000,
  BACKOFF_MULTIPLIER: 2,
} as const;

// ===== Delivery Job Config =====

export const DELIVERY_JOB_CONFIG = {
  MAX_ATTEMPTS: 5,
  INITIAL_DELAY_MS: 5000,
  MAX_DELAY_MS: 300000,
  BACKOFF_MULTIPLIER: 2,
} as const;

// ===== Max Delivery Retries (manual + auto combined) =====

export const MAX_DELIVERY_RETRIES = 5;

// ===== Queue Names =====

export const QUEUE_NAMES = {
  PAYMENT_CHECK: 'payment-check',
  DELIVERY: 'delivery',
  AD_POST: 'ad-post',
  STOCK_CHECK: 'stock-check',
} as const;

// ===== Ad Campaign =====

export const DEFAULT_AD_TEMPLATE = `🐆 {{storeName}}

🔥 {{productTitle}}

{{shortDescription}}

💸 Fiyat: {{price}} {{currency}}

Satın almak için aşağıdaki butona dokun.`;

export const DEFAULT_BUY_BUTTON_TEXT = 'Hemen Satın Al';

export const MIN_AD_INTERVAL_MINUTES = 30;

// ===== Admin Permissions =====

export const PERMISSIONS = {
  PRODUCT_CREATE: 'product:create',
  PRODUCT_UPDATE: 'product:update',
  PRODUCT_PUBLISH: 'product:publish',
  STOCK_MANAGE: 'stock:manage',
  ORDER_VIEW: 'order:view',
  ORDER_MANUAL_MARK_PAID: 'order:manual_mark_paid',
  ORDER_RETRY_DELIVERY: 'order:retry_delivery',
  ADS_MANAGE: 'ads:manage',
  GROUPS_MANAGE: 'groups:manage',
  SETTINGS_MANAGE: 'settings:manage',
  ADMINS_MANAGE: 'admins:manage',
} as const;

export type Permission = typeof PERMISSIONS[keyof typeof PERMISSIONS];

export const ROLE_PERMISSIONS: Record<string, Permission[]> = {
  OWNER: Object.values(PERMISSIONS),
  ADMIN: [
    PERMISSIONS.PRODUCT_CREATE,
    PERMISSIONS.PRODUCT_UPDATE,
    PERMISSIONS.PRODUCT_PUBLISH,
    PERMISSIONS.STOCK_MANAGE,
    PERMISSIONS.ORDER_VIEW,
    PERMISSIONS.ORDER_MANUAL_MARK_PAID,
    PERMISSIONS.ORDER_RETRY_DELIVERY,
    PERMISSIONS.ADS_MANAGE,
    PERMISSIONS.GROUPS_MANAGE,
  ],
  STAFF: [
    PERMISSIONS.ORDER_VIEW,
    PERMISSIONS.ORDER_RETRY_DELIVERY,
  ],
};