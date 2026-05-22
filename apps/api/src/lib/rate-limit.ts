import { FastifyInstance } from 'fastify';
import { Redis } from 'ioredis';
import { env } from '@parapanteri/config';

let redis: Redis | null = null;

function getRedis(): Redis {
  if (!redis) {
    redis = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });
  }
  return redis;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterMs?: number;
}

export async function rateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): Promise<RateLimitResult> {
  const r = getRedis();
  const now = Date.now();
  const windowKey = `ratelimit:${key}:${Math.floor(now / windowMs)}`;

  const count = await r.incr(windowKey);
  if (count === 1) {
    await r.pexpire(windowKey, windowMs);
  }

  if (count > maxRequests) {
    const ttl = await r.pttl(windowKey);
    return { allowed: false, remaining: 0, retryAfterMs: ttl > 0 ? ttl : windowMs };
  }

  return { allowed: true, remaining: maxRequests - count };
}

export const RATE_LIMITS = {
  ADMIN_LOGIN: { maxRequests: 5, windowMs: 60_000 },
  CUSTOMER_BUY: { maxRequests: 10, windowMs: 60_000 },
  PAYMENT_CHECK: { maxRequests: 30, windowMs: 60_000 },
  SUPPORT_MESSAGE: { maxRequests: 5, windowMs: 60_000 },
  AD_CREATE: { maxRequests: 10, windowMs: 60_000 },
  ADMIN_MARK_PAID: { maxRequests: 10, windowMs: 60_000 },
  ADMIN_RETRY_DELIVERY: { maxRequests: 10, windowMs: 60_000 },
  ADMIN_CRYPTO_SCAN: { maxRequests: 5, windowMs: 60_000 },
} as const;

export async function checkRateLimit(name: keyof typeof RATE_LIMITS, identifier: string): Promise<RateLimitResult> {
  const limit = RATE_LIMITS[name];
  return rateLimit(`${name}:${identifier}`, limit.maxRequests, limit.windowMs);
}

export function rateLimitResponse(retryAfterMs: number) {
  return {
    statusCode: 429,
    body: {
      error: {
        code: 'RATE_LIMITED',
        message: `Çok fazla istek. Lütfen ${Math.ceil(retryAfterMs / 1000)} saniye bekleyin.`,
        retryAfterMs,
      },
    },
  };
}

export async function applyRateLimit(
  app: FastifyInstance,
  options: { maxRequests: number; windowMs: number; keyPrefix: string }
): Promise<void> {
  app.addHook('preHandler', async (request, reply) => {
    const identifier = request.ip || 'unknown';
    const key = `${options.keyPrefix}:${identifier}`;
    const result = await rateLimit(key, options.maxRequests, options.windowMs);

    if (!result.allowed) {
      reply.header('Retry-After', Math.ceil((result.retryAfterMs || options.windowMs) / 1000));
      return reply.status(429).send({
        error: {
          code: 'RATE_LIMITED',
          message: `Çok fazla istek. Lütfen bekleyin.`,
          retryAfterMs: result.retryAfterMs,
        },
      });
    }
  });
}