import { headers } from "next/headers";
import { clientIpKey } from "@/lib/rate-limit";

/**
 * Umami analytics, read at runtime (NEXT_PUBLIC_* would be frozen at build).
 *
 * UMAMI_URL is the Umami instance (https://stats.example.com) or, for
 * backwards compatibility, the full tracker script URL. The browser never
 * talks to Umami directly: the tracker and its events go through
 * /api/stats/*, so the CSP stays 'self' and Umami never sees full IPs.
 */
export type UmamiConfig = { baseUrl: string; scriptUrl: string; websiteId: string };

export function getUmamiConfig(): UmamiConfig | null {
  const raw = (process.env.UMAMI_URL || process.env.NEXT_PUBLIC_UMAMI_URL || "").trim();
  const websiteId = (process.env.UMAMI_WEBSITE_ID || process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID || "").trim();
  if (!raw || !websiteId) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    url.search = "";
    url.hash = "";
    const href = url.href.replace(/\/+$/, "");
    if (/\.js$/i.test(url.pathname)) {
      return { scriptUrl: href, baseUrl: href.slice(0, href.lastIndexOf("/")), websiteId };
    }
    return { scriptUrl: `${href}/script.js`, baseUrl: href, websiteId };
  } catch {
    return null;
  }
}

/** Headers to send to Umami on behalf of a visitor (anonymised IP, same as the rate limiter). */
export function forwardedHeaders(incoming: Headers): Record<string, string> {
  const out: Record<string, string> = { "Content-Type": "application/json" };
  const ua = incoming.get("user-agent");
  if (ua) out["User-Agent"] = ua;
  const lang = incoming.get("accept-language");
  if (lang) out["Accept-Language"] = lang;
  const ip = clientIpKey(incoming);
  // Umami reads X-Client-IP before X-Forwarded-For, and reverse proxies leave it untouched.
  if (ip !== "unknown") {
    out["X-Client-IP"] = ip;
    out["X-Forwarded-For"] = ip;
  }
  return out;
}

/**
 * Record a funnel step from the server (signup, checkout) so the app itself
 * loads no tracker. Uses the visitor's IP and user agent, so Umami attaches it
 * to the same session as their visit to the marketing pages.
 * Never throws and never blocks for more than 3 s.
 */
export async function trackServerEvent(name: string, path: string, data?: Record<string, string | number | boolean>) {
  const config = getUmamiConfig();
  if (!config) return;
  try {
    const incoming = await headers();
    const hostname = (incoming.get("x-forwarded-host") || incoming.get("host") || "").split(":")[0];
    await fetch(`${config.baseUrl}/api/send`, {
      method: "POST",
      headers: forwardedHeaders(incoming),
      body: JSON.stringify({
        type: "event",
        payload: {
          website: config.websiteId,
          hostname,
          url: path,
          language: incoming.get("accept-language")?.split(",")[0] ?? undefined,
          name,
          ...(data ? { data } : {}),
        },
      }),
      signal: AbortSignal.timeout(3000),
      cache: "no-store",
    });
  } catch (err) {
    console.warn("[umami] event not sent:", name, err instanceof Error ? err.message : err);
  }
}
