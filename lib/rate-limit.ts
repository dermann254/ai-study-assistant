/**
 * In-memory rate limiter with per-key token buckets.
 * Shared across routes in the same process.
 * Limits are enforced per key per time window.
 */
const buckets: Map<string, { hits: number; windowStart: number }> = new Map();

export function checkRateLimit(key: string, limit: number, windowMs: number): { allowed: boolean; retryAfterMs: number } {
  const now = Date.now();
  const bucket = buckets.get(key);

  // Initialize or reset bucket if window has expired
  if (!bucket || now - bucket.windowStart >= windowMs) {
    buckets.set(key, { hits: 1, windowStart: now });
    // Schedule cleanup after window passes
    setTimeout(() => buckets.delete(key), windowMs);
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
  buckets.clear();
}