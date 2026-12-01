import { NextResponse } from "next/server";
import { headers as nextHeaders } from "next/headers";
import { safeFetch, isUrlSafe } from "@/lib/safe-fetch";
import { rateLimit, clientIpKey } from "@/lib/rate-limit";
import { DEFAULT_FAVICON } from "@/lib/favicon";

// Served when no favicon can be found. Answering with an image (instead of a
// 404) matters: an <img> that fails before React hydrates never runs its
// onError fallback, so visitors would see a broken-image icon.
const FALLBACK_SVG = decodeURIComponent(DEFAULT_FAVICON.slice(DEFAULT_FAVICON.indexOf(",") + 1));

// The icon comes from a site chosen by the user and is served from our own
// origin: opened directly in a tab, an SVG could run scripts as liens.app.
// This policy forbids any script or sub-resource inside the response.
const ISOLATION_HEADERS = {
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
  "X-Content-Type-Options": "nosniff",
  "Content-Disposition": "inline; filename=\"favicon\"",
};

// Image formats served as they are. Anything else (HTML, SVG with a script
// inside, unknown types…) gets the default icon.
const ALLOWED_TYPES = new Set([
  "image/x-icon",
  "image/vnd.microsoft.icon",
  "image/ico",
  "image/icon",
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "image/avif",
  "image/svg+xml",
]);

const MAX_ICON_BYTES = 512 * 1024;

function fallbackIcon() {
  return new NextResponse(FALLBACK_SVG, {
    headers: {
      ...ISOLATION_HEADERS,
      "Content-Type": "image/svg+xml",
      // Short cache: the site may add a favicon later.
      "Cache-Control": "public, max-age=3600",
    },
  });
}

// In-memory LRU cache: origin → { url, expiresAt }
// Bounded to MAX_ENTRIES to prevent unbounded memory growth.
const MAX_ENTRIES = 2000;
const CACHE_TTL_MS = 24 * 60 * 60_000; // 24 h

type CacheEntry = { url: string | null; expiresAt: number };
const cache = new Map<string, CacheEntry>();

function cacheGet(origin: string): string | null | undefined {
  const entry = cache.get(origin);
  if (!entry) return undefined;
  if (entry.expiresAt < Date.now()) { cache.delete(origin); return undefined; }
  // LRU: re-insert to move to end
  cache.delete(origin);
  cache.set(origin, entry);
  return entry.url;
}

function cacheSet(origin: string, url: string | null) {
  if (cache.has(origin)) cache.delete(origin);
  else if (cache.size >= MAX_ENTRIES) {
    // Evict oldest entry (first key in insertion order)
    cache.delete(cache.keys().next().value!);
  }
  cache.set(origin, { url, expiresAt: Date.now() + CACHE_TTL_MS });
}

const TIMEOUT_MS = 1500;

function withTimeout(ms: number): AbortController {
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller;
}

async function fetchImage(url: string): Promise<Response | null> {
  const res = await safeFetch(url, {
    signal: withTimeout(TIMEOUT_MS).signal,
    headers: { "User-Agent": "Mozilla/5.0 (compatible; liens-app/1.0)" },
  });
  if (!res || !res.ok) return null;
  const ct = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!ALLOWED_TYPES.has(ct)) return null;
  return res;
}

async function findInHtml(origin: string): Promise<string | null> {
  const res = await safeFetch(origin, {
    signal: withTimeout(TIMEOUT_MS).signal,
    headers: { "User-Agent": "Mozilla/5.0 (compatible; liens-app/1.0)" },
  });
  if (!res || !res.ok) return null;

  // Read only the first 8 KB to find <head>
  const reader = res.body?.getReader();
  if (!reader) return null;
  let html = "";
  try {
    while (html.length < 8192) {
      const { value, done } = await reader.read();
      if (done) break;
      html += new TextDecoder().decode(value);
    }
  } finally {
    reader.cancel().catch(() => {});
  }

  const match =
    html.match(/<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]+href=["']([^"']+)["']/i) ??
    html.match(/<link[^>]+href=["']([^"']+)["'][^>]+rel=["'][^"']*icon[^"']*["']/i);

  if (!match?.[1]) return null;
  const href = match[1];
  if (href.startsWith("http")) return href;
  if (href.startsWith("//")) return `https:${href}`;
  if (href.startsWith("/")) return `${origin}${href}`;
  return `${origin}/${href}`;
}

async function resolveFaviconUrl(origin: string): Promise<string | null> {
  const cached = cacheGet(origin);
  if (cached !== undefined) return cached;

  // 1. Try /favicon.ico directly — works for most sites, rarely blocked
  const directRes = await fetchImage(`${origin}/favicon.ico`);
  if (directRes) {
    cacheSet(origin, `${origin}/favicon.ico`);
    return `${origin}/favicon.ico`;
  }

  // 2. Only if that fails: parse HTML to find <link rel="icon">
  const htmlHref = await findInHtml(origin);
  if (htmlHref) {
    // Verify the discovered URL actually returns an image (and is safe)
    const htmlRes = await fetchImage(htmlHref);
    if (htmlRes) {
      cacheSet(origin, htmlHref);
      return htmlHref;
    }
  }

  cacheSet(origin, null);
  return null;
}

export async function GET(req: Request) {
  // 60 favicon proxy requests per /24 IP per minute
  const ipKey = clientIpKey(await nextHeaders());
  const rl = rateLimit(`favicon:${ipKey}`, 60, 60_000);
  if (!rl.allowed) return new NextResponse(null, { status: 429 });

  const { searchParams } = new URL(req.url);
  const url = searchParams.get("url");

  if (!url) return new NextResponse(null, { status: 400 });

  let origin: string;
  try {
    const parsed = new URL(url);
    origin = parsed.origin;
  } catch {
    return new NextResponse(null, { status: 400 });
  }

  // Validate the origin resolves to a public IP (SSRF protection)
  if (!(await isUrlSafe(origin))) {
    return fallbackIcon();
  }

  const faviconUrl = await resolveFaviconUrl(origin);
  if (!faviconUrl) return fallbackIcon();

  const res = await fetchImage(faviconUrl);
  if (!res) return fallbackIcon();

  const buffer = await res.arrayBuffer().catch(() => null);
  if (!buffer || buffer.byteLength === 0 || buffer.byteLength > MAX_ICON_BYTES) return fallbackIcon();
  const contentType = (res.headers.get("content-type") ?? "image/x-icon").split(";")[0].trim().toLowerCase();

  return new NextResponse(buffer, {
    headers: {
      ...ISOLATION_HEADERS,
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
    },
  });
}
