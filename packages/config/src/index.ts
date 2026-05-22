import { z } from 'zod';

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  API_PORT: z.coerce.number().default(8100),
  BOT_PORT: z.coerce.number().default(8101),
  ADMIN_PORT: z.coerce.number().default(4100),
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),
  BOT_TOKEN: z.string().min(1),
  OWNER_TELEGRAM_ID: z.string().default('123456789'),
  ADMIN_TELEGRAM_IDS: z.string().transform((s) => s.split(',').filter(Boolean)),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_SUCCESS_URL: z.string().url().optional(),
  STRIPE_CANCEL_URL: z.string().url().optional(),
  PUBLIC_BASE_URL: z.string().url().optional(),
  API_BASE_URL: z.string().url().optional(),
  CRYPTO_WALLET_ADDRESS: z.string().optional(),
  CRYPTO_WALLET_SECRET: z.string().optional(),
  CRYPTO_TRC20_USDT_ADDRESS: z.string().optional(),
  TRON_API_BASE_URL: z.string().url().optional(),
  TRON_API_KEY: z.string().optional(),
  CRYPTO_MIN_CONFIRMATIONS: z.coerce.number().default(19),
  CRYPTO_PAYMENT_EXPIRY_MINUTES: z.coerce.number().default(60),
  CRYPTO_SCAN_INTERVAL_SECONDS: z.coerce.number().default(30),
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default('7d'),
  ADMIN_USERNAME: z.string().optional(),
  ADMIN_PASSWORD: z.string().optional(),
  SUPPORT_CONTACT_URL: z.string().url().optional(),
  STORE_DISPLAY_NAME: z.string().optional(),
  STOCK_SECRET_KEY: z.string().optional(),
  STORE_NAME: z.string().default('Para Panteri'),
  MIN_AD_INTERVAL_MINUTES: z.coerce.number().default(30),
  BOT_USERNAME: z.string().min(1).optional(),
  OWNER_ALERTS_ENABLED: z.string().transform((s) => s === 'true').default('false'),
  PILOT_MODE: z.string().transform((s) => s === 'true').default('false'),
  PILOT_ALLOWED_TELEGRAM_IDS: z.string().transform((s) => s.split(',').filter(Boolean)).default(''),
  PILOT_MAX_DAILY_ORDERS: z.coerce.number().default(100),
  PILOT_MAX_ORDER_AMOUNT: z.coerce.number().default(99999),
  PILOT_CRYPTO_ENABLED: z.string().transform((s) => s === 'true').default('false'),
  PILOT_ADS_ENABLED: z.string().transform((s) => s === 'true').default('false'),
  // Public launch kill switches
  DISABLE_BUYING: z.string().transform((s) => s === 'true').default('false'),
  DISABLE_STRIPE: z.string().transform((s) => s === 'true').default('false'),
  DISABLE_CRYPTO: z.string().transform((s) => s === 'true').default('false'),
  DISABLE_ADS: z.string().transform((s) => s === 'true').default('false'),
  DISABLE_DELIVERY_AUTO_RETRY: z.string().transform((s) => s === 'true').default('false'),
  // Risk controls
  MAX_DAILY_ORDER_AMOUNT: z.coerce.number().default(999999),
  MAX_SINGLE_ORDER_AMOUNT: z.coerce.number().default(999999),
  MAX_CRYPTO_PENDING_AMOUNT: z.coerce.number().default(999999),
  // Audit
  AUDIT_RETENTION_DAYS: z.coerce.number().default(365),
});

export type Env = z.infer<typeof EnvSchema>;

let cachedEnv: Env | null = null;
let cachedWarnings: string[] = [];

export function getEnvWarnings(): string[] {
  return cachedWarnings;
}

export function loadEnv(): Env {
  if (cachedEnv) return cachedEnv;

  const rawEnv = {
    NODE_ENV: process.env['NODE_ENV'],
    LOG_LEVEL: process.env['LOG_LEVEL'],
    API_PORT: process.env['API_PORT'],
    BOT_PORT: process.env['BOT_PORT'],
    ADMIN_PORT: process.env['ADMIN_PORT'],
    DATABASE_URL: process.env['DATABASE_URL'],
    REDIS_URL: process.env['REDIS_URL'],
    BOT_TOKEN: process.env['BOT_TOKEN'],
    OWNER_TELEGRAM_ID: process.env['OWNER_TELEGRAM_ID'],
    ADMIN_TELEGRAM_IDS: process.env['ADMIN_TELEGRAM_IDS'],
    STRIPE_SECRET_KEY: process.env['STRIPE_SECRET_KEY'],
    STRIPE_WEBHOOK_SECRET: process.env['STRIPE_WEBHOOK_SECRET'],
    STRIPE_SUCCESS_URL: process.env['STRIPE_SUCCESS_URL'],
    STRIPE_CANCEL_URL: process.env['STRIPE_CANCEL_URL'],
    PUBLIC_BASE_URL: process.env['PUBLIC_BASE_URL'],
    API_BASE_URL: process.env['API_BASE_URL'],
    CRYPTO_WALLET_ADDRESS: process.env['CRYPTO_WALLET_ADDRESS'],
    CRYPTO_WALLET_SECRET: process.env['CRYPTO_WALLET_SECRET'],
    CRYPTO_TRC20_USDT_ADDRESS: process.env['CRYPTO_TRC20_USDT_ADDRESS'],
    TRON_API_BASE_URL: process.env['TRON_API_BASE_URL'],
    TRON_API_KEY: process.env['TRON_API_KEY'],
    CRYPTO_MIN_CONFIRMATIONS: process.env['CRYPTO_MIN_CONFIRMATIONS'],
    CRYPTO_PAYMENT_EXPIRY_MINUTES: process.env['CRYPTO_PAYMENT_EXPIRY_MINUTES'],
    CRYPTO_SCAN_INTERVAL_SECONDS: process.env['CRYPTO_SCAN_INTERVAL_SECONDS'],
    JWT_SECRET: process.env['JWT_SECRET'],
    JWT_EXPIRES_IN: process.env['JWT_EXPIRES_IN'],
    ADMIN_USERNAME: process.env['ADMIN_USERNAME'],
    ADMIN_PASSWORD: process.env['ADMIN_PASSWORD'],
    SUPPORT_CONTACT_URL: process.env['SUPPORT_CONTACT_URL'],
    STORE_DISPLAY_NAME: process.env['STORE_DISPLAY_NAME'],
    STOCK_SECRET_KEY: process.env['STOCK_SECRET_KEY'],
    BOT_USERNAME: process.env['BOT_USERNAME'],
    STORE_NAME: process.env['STORE_NAME'],
    MIN_AD_INTERVAL_MINUTES: process.env['MIN_AD_INTERVAL_MINUTES'],
    PILOT_MODE: process.env['PILOT_MODE'],
    PILOT_ALLOWED_TELEGRAM_IDS: process.env['PILOT_ALLOWED_TELEGRAM_IDS'],
    PILOT_MAX_DAILY_ORDERS: process.env['PILOT_MAX_DAILY_ORDERS'],
    PILOT_MAX_ORDER_AMOUNT: process.env['PILOT_MAX_ORDER_AMOUNT'],
    PILOT_CRYPTO_ENABLED: process.env['PILOT_CRYPTO_ENABLED'],
    PILOT_ADS_ENABLED: process.env['PILOT_ADS_ENABLED'],
    DISABLE_BUYING: process.env['DISABLE_BUYING'],
    DISABLE_STRIPE: process.env['DISABLE_STRIPE'],
    DISABLE_CRYPTO: process.env['DISABLE_CRYPTO'],
    DISABLE_ADS: process.env['DISABLE_ADS'],
    DISABLE_DELIVERY_AUTO_RETRY: process.env['DISABLE_DELIVERY_AUTO_RETRY'],
    MAX_DAILY_ORDER_AMOUNT: process.env['MAX_DAILY_ORDER_AMOUNT'],
    MAX_SINGLE_ORDER_AMOUNT: process.env['MAX_SINGLE_ORDER_AMOUNT'],
    MAX_CRYPTO_PENDING_AMOUNT: process.env['MAX_CRYPTO_PENDING_AMOUNT'],
    AUDIT_RETENTION_DAYS: process.env['AUDIT_RETENTION_DAYS'],
  };

  const result = EnvSchema.safeParse(rawEnv);

  if (!result.success) {
    const errors = result.error.errors.map((e) => `${e.path.join('.')}: ${e.message}`).join(', ');
    throw new Error(`Invalid environment variables: ${errors}`);
  }

  cachedEnv = result.data;

  // Validate BOT_USERNAME in production
  cachedWarnings = [];
  if (env.NODE_ENV === 'production') {
    if (!env.BOT_USERNAME) {
      cachedWarnings.push('WARNING: BOT_USERNAME is not set. Ad campaign deep links will use fallback "parapanteribot" which may be incorrect.');
    }
  } else {
    if (!env.BOT_USERNAME) {
      cachedWarnings.push('WARNING: BOT_USERNAME not set — using fallback "parapanteribot" for ad campaign deep links. Set BOT_USERNAME in production.');
    }
  }

  // Pilot mode validation
  if (env.PILOT_MODE) {
    if (env.PILOT_ALLOWED_TELEGRAM_IDS.length === 0) {
      cachedWarnings.push('WARNING: PILOT_MODE is enabled but PILOT_ALLOWED_TELEGRAM_IDS is empty. No users can make purchases.');
    }
    if (!env.CRYPTO_TRC20_USDT_ADDRESS) {
      cachedWarnings.push('INFO: PILOT_CRYPTO_ENABLED has no effect — CRYPTO_TRC20_USDT_ADDRESS not set.');
    }
  }

  // Kill switch warnings in production
  if (env.NODE_ENV === 'production') {
    if (env.DISABLE_BUYING) cachedWarnings.push('CRITICAL: DISABLE_BUYING is active — all purchases blocked');
    if (env.DISABLE_STRIPE) cachedWarnings.push('WARNING: DISABLE_STRIPE is active — Stripe payments disabled');
    if (env.DISABLE_CRYPTO) cachedWarnings.push('WARNING: DISABLE_CRYPTO is active — crypto payments disabled');
    if (env.DISABLE_ADS) cachedWarnings.push('WARNING: DISABLE_ADS is active — ad campaigns disabled');
    if (env.DISABLE_DELIVERY_AUTO_RETRY) cachedWarnings.push('WARNING: DISABLE_DELIVERY_AUTO_RETRY is active — delivery auto-retry disabled');
  }

  return cachedEnv;
}

export function validateBotUsername(): void {
  if (!env.BOT_USERNAME) {
    if (env.NODE_ENV === 'production') {
      throw new Error('BOT_USERNAME environment variable is required in production when ad campaigns are enabled');
    }
    console.warn('[AdCampaign] BOT_USERNAME not set — ad links will use fallback "parapanteribot"');
  }
}

export const env = loadEnv();