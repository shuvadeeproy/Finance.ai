import { Redis } from "@upstash/redis";
import { revalidateTag } from "next/cache";

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  tags: string[];
}

export interface CacheResult<T> {
  data: T;
  cacheStatus: "HIT" | "MISS";
  cacheLayer: "UPSTASH_EDGE" | "MEMORY_EDGE";
  latencyMs: number;
}

const globalForCache = globalThis as unknown as {
  welthEdgeCache: Map<string, CacheEntry<unknown>> | undefined;
  welthRedis: Redis | null | undefined;
};

const memoryCache = globalForCache.welthEdgeCache ?? new Map<string, CacheEntry<unknown>>();
if (process.env.NODE_ENV !== "production") {
  globalForCache.welthEdgeCache = memoryCache;
}

function getRedisClient(): Redis | null {
  if (globalForCache.welthRedis !== undefined) {
    return globalForCache.welthRedis;
  }
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (url && token) {
    globalForCache.welthRedis = new Redis({ url, token });
  } else {
    globalForCache.welthRedis = null;
  }
  return globalForCache.welthRedis;
}

export function userCacheTag(userId: string): string {
  return `user:${userId}`;
}

export function accountCacheTag(userId: string, accountId: string): string {
  return `user:${userId}:account:${accountId}`;
}

/**
 * Per-user Edge-compatible cache lookup.
 * Uses Upstash Redis when configured (true Edge-global KV), otherwise falls back
 * to a strictly user-keyed in-memory LRU cache so private financial data is never
 * exposed via shared public CDN caching.
 */
export async function getOrSetUserCache<T>(
  key: string,
  tags: string[],
  ttlSeconds: number,
  loader: () => Promise<T>
): Promise<CacheResult<T>> {
  const started = performance.now();
  const redis = getRedisClient();

  if (redis) {
    try {
      const cached = await redis.get<T>(key);
      if (cached !== null && cached !== undefined) {
        return {
          data: cached,
          cacheStatus: "HIT",
          cacheLayer: "UPSTASH_EDGE",
          latencyMs: Math.max(1, Math.round(performance.now() - started)),
        };
      }
      const fresh = await loader();
      await redis.set(key, fresh, { ex: ttlSeconds });
      for (const tag of tags) {
        await redis.sadd(`tag:${tag}`, key);
        await redis.expire(`tag:${tag}`, ttlSeconds * 2);
      }
      return {
        data: fresh,
        cacheStatus: "MISS",
        cacheLayer: "UPSTASH_EDGE",
        latencyMs: Math.max(1, Math.round(performance.now() - started)),
      };
    } catch {
      // Fall through to memory cache if Redis is temporarily unreachable
    }
  }

  const now = Date.now();
  const hit = memoryCache.get(key) as CacheEntry<T> | undefined;
  if (hit && hit.expiresAt > now) {
    return {
      data: hit.value,
      cacheStatus: "HIT",
      cacheLayer: "MEMORY_EDGE",
      latencyMs: Math.max(1, Math.round(performance.now() - started)),
    };
  }

  const fresh = await loader();
  if (memoryCache.size > 500) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey) memoryCache.delete(oldestKey);
  }
  memoryCache.set(key, {
    value: fresh,
    expiresAt: now + ttlSeconds * 1000,
    tags,
  });

  return {
    data: fresh,
    cacheStatus: "MISS",
    cacheLayer: "MEMORY_EDGE",
    latencyMs: Math.max(1, Math.round(performance.now() - started)),
  };
}

export async function invalidateUserCache(userId: string, accountId?: string): Promise<void> {
  const tagsToInvalidate = [userCacheTag(userId)];
  if (accountId) {
    tagsToInvalidate.push(accountCacheTag(userId, accountId));
  }

  for (const [k, entry] of memoryCache.entries()) {
    if (entry.tags.some((t) => tagsToInvalidate.includes(t))) {
      memoryCache.delete(k);
    }
  }

  const redis = getRedisClient();
  if (redis) {
    try {
      for (const tag of tagsToInvalidate) {
        const keys = await redis.smembers<string[]>(`tag:${tag}`);
        if (keys && keys.length > 0) {
          await redis.del(...keys);
        }
        await redis.del(`tag:${tag}`);
      }
    } catch {
      // Ignore Redis invalidation error
    }
  }

  try {
    for (const tag of tagsToInvalidate) {
      revalidateTag(tag);
    }
  } catch {
    // revalidateTag throws when called outside Next.js request lifecycle (e.g. unit tests)
  }
}

export const PRIVATE_CACHE_HEADERS = {
  "Cache-Control": "private, max-age=30, stale-while-revalidate=120",
  Vary: "Cookie",
} as const;
