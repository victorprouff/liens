import { NextResponse } from "next/server";

// In-memory cache: origin → resolved favicon URL (null = not found)
const cache = new Map<string, string | null>();

const TIMEOUT_MS = 1500;

function withTimeout(ms: number): AbortController {
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller;
}

async function fetchImage(url: string): Promise<Response | null> {
  try {
    const res = await fetch(url, {
      signal: withTimeout(TIMEOUT_MS).signal,
      headers: { "User-Agent": "Mozilla/5.0 (compatible; liens-app/1.0)" },
    });
    if (!res.ok) return null;
    const ct = res.headers.get("content-type") ?? "";
    if (!ct.startsWith("image/")) return null;
    return res;
  } catch {
    return null;
  }
}

async function findInHtml(origin: string): Promise<string | null> {
  try {
    const res = await fetch(origin, {
      signal: withTimeout(TIMEOUT_MS).signal,
      headers: { "User-Agent": "Mozilla/5.0 (compatible; liens-app/1.0)" },
    });
    if (!res.ok) return null;

    // Read only the first 8 KB to find <head>
    const reader = res.body?.getReader();
    if (!reader) return null;
    let html = "";
    while (html.length < 8192) {
      const { value, done } = await reader.read();
      if (done) break;
      html += new TextDecoder().decode(value);
    }
    reader.cancel();

    const match =
      html.match(/<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]+href=["']([^"']+)["']/i) ??
      html.match(/<link[^>]+href=["']([^"']+)["'][^>]+rel=["'][^"']*icon[^"']*["']/i);

    if (!match?.[1]) return null;
    const href = match[1];
    if (href.startsWith("http")) return href;
    if (href.startsWith("//")) return `https:${href}`;
    if (href.startsWith("/")) return `${origin}${href}`;
    return `${origin}/${href}`;
  } catch {
    return null;
  }
}

async function resolveFaviconUrl(origin: string): Promise<string | null> {
  if (cache.has(origin)) return cache.get(origin)!;

  // 1. Try /favicon.ico directly — works for most sites, rarely blocked
  const directRes = await fetchImage(`${origin}/favicon.ico`);
  if (directRes) {
    cache.set(origin, `${origin}/favicon.ico`);
    return `${origin}/favicon.ico`;
  }

  // 2. Only if that fails: parse HTML to find <link rel="icon">
  const htmlHref = await findInHtml(origin);
  if (htmlHref) {
    // Verify the discovered URL actually returns an image
    const htmlRes = await fetchImage(htmlHref);
    if (htmlRes) {
      cache.set(origin, htmlHref);
      return htmlHref;
    }
  }

  cache.set(origin, null);
  return null;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const url = searchParams.get("url");

  if (!url) return new NextResponse(null, { status: 400 });

  let origin: string;
  try {
    const parsed = new URL(url);
    if (!["http:", "https:"].includes(parsed.protocol)) {
      return new NextResponse(null, { status: 400 });
    }
    origin = parsed.origin;
  } catch {
    return new NextResponse(null, { status: 400 });
  }

  const faviconUrl = await resolveFaviconUrl(origin);
  if (!faviconUrl) return new NextResponse(null, { status: 404 });

  try {
    const res = await fetchImage(faviconUrl);
    if (!res) return new NextResponse(null, { status: 404 });

    const buffer = await res.arrayBuffer();
    if (buffer.byteLength === 0) return new NextResponse(null, { status: 404 });

    return new NextResponse(buffer, {
      headers: {
        "Content-Type": res.headers.get("content-type") ?? "image/x-icon",
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      },
    });
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}
