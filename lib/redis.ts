import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";

// Lazy initialization — avoids errors during build when env vars aren't set
let _redis: Redis | null = null;
let _ratelimit: Ratelimit | null = null;

export function getRedis(): Redis {
  if (!_redis) {
    _redis = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL!,
      token: process.env.UPSTASH_REDIS_REST_TOKEN!,
    });
  }
  return _redis;
}

export function getIntakeRatelimit(): Ratelimit {
  if (!_ratelimit) {
    _ratelimit = new Ratelimit({
      redis: getRedis(),
      limiter: Ratelimit.slidingWindow(5, "60 s"),
      analytics: true,
      prefix: "veloce:intake",
    });
  }
  return _ratelimit;
}

// Keep these as convenience aliases for existing code
export const redis = { 
  get: (key: string) => getRedis().get(key),
  setex: (key: string, ttl: number, value: unknown) => getRedis().setex(key, ttl, value),
  del: (...keys: string[]) => getRedis().del(...keys),
  keys: (pattern: string) => getRedis().keys(pattern),
};
export const intakeRatelimit = { limit: (id: string) => getIntakeRatelimit().limit(id) };

// Cache TTL constants
export const CACHE_TTL = {
  ANALYTICS: 60,       // 1 minute — invalidated on status change
  BRIEF_LIST: 30,      // 30 seconds
};

export const CACHE_KEYS = {
  analytics: () => "veloce:analytics:summary",
  briefList: (status?: string) => `veloce:briefs:${status ?? "all"}`,
};

export async function invalidateAnalyticsCache() {
  await redis.del(CACHE_KEYS.analytics());
  // Also clear all brief list caches
  const keys = await redis.keys("veloce:briefs:*");
  if (keys.length > 0) {
    await redis.del(...keys);
  }
}
