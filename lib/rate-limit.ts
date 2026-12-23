/**
 * Rate limiter with optional Redis (Upstash) backend.
 *
 * When UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are set, limits
 * are enforced in Redis so they work across multiple serverless instances.
 * Otherwise, falls back to an in-memory per-process limiter.
 *
 * Note: The in-memory fallback is per-process. In a multi-instance
 * deployment without Upstash, each instance has its own state and limits
 * can be bypassed. For production, configure Upstash Redis.
 */

// In-memory fallback (same logic as before, with MAX_BUCKETS and timer guard)
const MAX_BUCKETS = 10000;

interface Bucket {
  hits: number;
  windowStart: number;
  timer: ReturnType<typeof setTimeout> | null;
}

const buckets: Map<string, Bucket> = new Map();

function checkRateLimitInMemory(
  key: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; retryAfterMs: number } {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || now - bucket.windowStart >= windowMs) {
    if (bucket?.timer) clearTimeout(bucket.timer);

    if (buckets.size >= MAX_BUCKETS) {
      const oldestKey = buckets.keys().next().value;
      if (oldestKey) {
        const old = buckets.get(oldestKey);
        if (old?.timer) clearTimeout(old.timer);
        buckets.delete(oldestKey);
      }
    }

    const timer = setTimeout(() => {
      const current = buckets.get(key);
      if (current && current.timer === timer) {
        buckets.delete(key);
      }
    }, windowMs);

    buckets.set(key, { hits: 1, windowStart: now, timer });
    return { allowed: true, retryAfterMs: 0 };
  }

  if (bucket.hits >= limit) {
    const retryAfterMs = Math.max(0, windowMs - (now - bucket.windowStart));
    return { allowed: false, retryAfterMs };
  }

  bucket.hits += 1;
  return { allowed: true, retryAfterMs: 0 };
}

// Upstash Redis backend
let upstashAvailable = false; // set after module-level try/export below
let redisClient: any = null;

// Try to import Upstash packages; if they fail, gracefully fall back to in-memory
let upstashRedis: any = null;
let upstashRatelimit: any = null;
try {
  upstashRedis = require(/*turbopackIgnore: true*/ "@upstash/redis");
  upstashRatelimit = require(/*turbopackIgnore: true*/ "@upstash/ratelimit");
  upstashAvailable = true;
} catch {
  // Packages not installed or not configured; in-memory will be used
}

// Initialize Upstash client if packages are available
if (upstashAvailable && process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
  redisClient = new upstashRedis({
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
  });
}

export async function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): Promise<{ allowed: boolean; retryAfterMs: number }> {
  // Try Upstash Redis first if configured
  if (upstashAvailable && redisClient) {
    try {
      const { Ratelimit } = upstashRatelimit;
      if (!Ratelimit) throw new Error("no Ratelimit");
      const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000));
      const rl = new Ratelimit({
        redis: redisClient,
        limiter: Ratelimit.slidingWindow(limit, `${windowSeconds} s`),
        analytics: false,
      });
      const result = await rl.limit(key);
      if (result.success) {
        return { allowed: true, retryAfterMs: 0 };
      }
      const retryAfterMs = Math.max(0, result.reset - Date.now());
      return { allowed: false, retryAfterMs };
    } catch {
      // Fall back to in-memory on Redis error
    }
  }
  return checkRateLimitInMemory(key, limit, windowMs);
}

export function resetRateLimitBuckets(): void {
  for (const bucket of buckets.values()) {
    if (bucket.timer) clearTimeout(bucket.timer);
  }
  buckets.clear();
}
