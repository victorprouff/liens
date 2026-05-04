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
 *
 * Trust model: assumes a single trusted reverse proxy (nginx/Caddy) that:
 *   - sets X-Real-IP to the actual client IP, OR
 *   - appends the client IP to X-Forwarded-For (rightmost = added by proxy)
 *
 * We read X-Real-IP first, then the rightmost X-Forwarded-For entry.
 * Never read the leftmost XFF entry — it can be injected by the client.
 *
 * Falls back to "unknown" which applies the limit globally to all unknown
 * clients (intentional: prevents bypass by omitting headers entirely).
 */
export function clientIpKey(headers: Headers): string {
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) {
    return anonymize(realIp);
  }

  const xff = headers.get("x-forwarded-for");
  if (xff) {
    const parts = xff.split(",");
    // Rightmost entry is added by the trusted proxy — not client-controlled
    const ip = parts[parts.length - 1]?.trim();
    if (ip) return anonymize(ip);
  }

  return "unknown";
}

function anonymize(ip: string): string {
  // Anonymize IPv4 to /24 (last octet removed)
  if (/^\d+\.\d+\.\d+\.\d+$/.test(ip)) return ip.replace(/\.\d+$/, ".0");
  return ip;
}
