/**
 * In-memory sliding-window rate limiter.
 *
 * Limits are per-key (typically IP, user ID, or `${ip}:${endpoint}`).
 * Counters auto-expire to keep memory bounded.
 *
 * Note: in-memory means counters reset on restart and don't sync across
 * instances. Sufficient for single-instance deployments to deter abuse;
 * for horizontal scaling, swap with Redis/Upstash.
 */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

// Garbage-collect expired buckets every 5 min
const GC_INTERVAL_MS = 5 * 60_000;
let gcTimer: NodeJS.Timeout | null = null;
function startGc() {
  if (gcTimer) return;
  gcTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt < now) buckets.delete(key);
    }
  }, GC_INTERVAL_MS);
  // Don't keep the process alive just for the GC
  gcTimer.unref?.();
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

/**
 * Check + increment a counter. Returns whether the request is allowed.
 *
 * @param key — identifier (e.g. `login:1.2.3.0`)
 * @param max — maximum requests in the window
 * @param windowMs — window duration in ms
 */
export function rateLimit(key: string, max: number, windowMs: number): RateLimitResult {
  startGc();
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt < now) {
    const fresh = { count: 1, resetAt: now + windowMs };
    buckets.set(key, fresh);
    return { allowed: true, remaining: max - 1, resetAt: fresh.resetAt };
  }

  if (bucket.count >= max) {
    return { allowed: false, remaining: 0, resetAt: bucket.resetAt };
  }

  bucket.count += 1;
  return { allowed: true, remaining: max - bucket.count, resetAt: bucket.resetAt };
}

/**
 * Extract the client IP from request headers, anonymized to /24 for IPv4.
 * Falls back to "unknown" — at which point the limiter applies globally to
 * unknown clients (which is intentional, prevents bypass via spoofing).
 */
export function clientIpKey(headers: Headers): string {
  const xff = headers.get("x-forwarded-for");
  const ip = xff?.split(",")[0]?.trim() ?? headers.get("x-real-ip")?.trim() ?? null;
  if (!ip) return "unknown";
  // Anonymize to /24 to bucket close-by clients together (still mostly unique)
  if (/^\d+\.\d+\.\d+\.\d+$/.test(ip)) return ip.replace(/\.\d+$/, ".0");
  return ip;
}
