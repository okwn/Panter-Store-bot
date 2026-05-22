import { Redis } from 'ioredis';
import { env } from '@parapanteri/config';

let _redis: Redis | undefined;

export function getRedis(): Redis {
  if (!_redis) {
    _redis = new Redis(env.REDIS_URL, {
      maxRetriesPerRequest: null,
      lazyConnect: true,
    });
  }
  return _redis;
}

export const redis = getRedis();
