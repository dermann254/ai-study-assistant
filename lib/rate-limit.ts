/**
 * In-memory rate limiter with per-key token buckets.
 * Shared across routes in the same process.
 * Limits are enforced per key per time window.
 *
 * Note: This is per-process. In a multi-instance deployment (containers,
 * serverless functions), each instance has its own state. For production
 * with multiple instances, use an external store (Redis, Upstash) or
 * Vercel's built-in rate limiting.
 */
const MAX_BUCKETS = 10000;

interface Bucket {
  hits: number;
  windowStart: number;
  timer: ReturnType<typeof setTimeout> | null;
}

const buckets: Map<string, Bucket> = new Map();

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; retryAfterMs: number } {
  const now = Date.now();
  const bucket = buckets.get(key);

  // Initialize or reset bucket if window has expired
  if (!bucket || now - bucket.windowStart >= windowMs) {
    // Clear old timer if it exists (prevents stale timer from deleting new bucket)
    if (bucket?.timer) {
      clearTimeout(bucket.timer);
    }

    // Evict oldest bucket if at capacity (Map iteration order = insertion order)
    if (buckets.size >= MAX_BUCKETS) {
      const oldestKey = buckets.keys().next().value;
      if (oldestKey) {
        const old = buckets.get(oldestKey);
        if (old?.timer) clearTimeout(old.timer);
        buckets.delete(oldestKey);
      }
    }

    // Schedule cleanup with a guarded timer that only deletes if the bucket
    // is still the same instance (prevents stale timer from deleting a
    // newer bucket created after a window reset).
    const timer = setTimeout(() => {
      const current = buckets.get(key);
      if (current && current.timer === timer) {
        buckets.delete(key);
      }
    }, windowMs);

    buckets.set(key, { hits: 1, windowStart: now, timer });
    return { allowed: true, retryAfterMs: 0 };
  }

  // Window still active, check hit count
  if (bucket.hits >= limit) {
    const retryAfterMs = Math.max(0, windowMs - (now - bucket.windowStart));
    return { allowed: false, retryAfterMs };
  }

  // Allow the request and increment counter
  bucket.hits += 1;
  return { allowed: true, retryAfterMs: 0 };
}

export function resetRateLimitBuckets(): void {
  for (const bucket of buckets.values()) {
    if (bucket.timer) clearTimeout(bucket.timer);
  }
  buckets.clear();
}
