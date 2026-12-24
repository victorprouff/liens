import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { RESERVED_USERNAMES } from "@/lib/reserved-usernames";
import { getAppUrl } from "@/lib/app-url";
import { buildCsp, createNonce, hasStaticCsp } from "@/lib/csp";

const isMultiTenant = process.env.MULTI_TENANT === "true";

// Hostname of the main app (e.g. "liens.app" in prod, "localhost" in dev)
const appHostname = (() => {
  try {
    return new URL(getAppUrl("http://localhost:3000")).hostname;
  } catch {
    return "localhost";
  }
})();

// Pages on a subdomain report their visits to the app (lib/track-click.ts).
const appOrigin = isMultiTenant ? new URL(getAppUrl("http://localhost:3000")).origin : undefined;

const PUBLIC_PATHS = ["/login", "/api/paddle/webhook", "/api/v1/", "/api/mcp", "/docs/", "/.well-known/", "/api/oauth/", "/oauth/", "/api/recap/unsubscribe", "/api/emails/unsubscribe", "/api/contact", "/register", "/forgot-password", "/reset-password", "/confirm-email", "/api/auth", "/api/track", "/api/view", "/api/vcard", "/api/stats", "/api/domain-check", "/api/file/avatars", "/api/file/bg", "/api/file/media", "/api/file/menu", "/api/favicon", "/images", "/exemples/", "/pour/", "/alternative-linktree"];
// Legal notice of a public page (lib/legal-notice.ts, LEGAL_NOTICE_PATH).
const LEGAL_NOTICE_PATH = "mentions-legales";
const VALID_LOCALES = ["fr", "en", "es", "de", "it"];

/** A host that is neither liens.app, one of its subdomains, nor a local/IP address. */
function isForeignHost(hostname: string): boolean {
  if (!hostname || hostname === appHostname || hostname.endsWith(`.${appHostname}`)) return false;
  if (hostname === "localhost" || !hostname.includes(".")) return false;
  if (/^[\d.]+$/.test(hostname) || hostname.includes(":") || hostname.startsWith("[")) return false;
  return true;
}

/**
 * The app-wide HSTS header has includeSubDomains + preload, which on a
 * customer's apex domain would force HTTPS on all their other subdomains.
 * Custom domains get a plain HSTS header instead.
 */
function withDomainHsts(res: NextResponse): NextResponse {
  res.headers.set("Strict-Transport-Security", "max-age=63072000");
  return res;
}

function safeDecode(pathname: string): string {
  try {
    return decodeURIComponent(pathname);
  } catch {
    return pathname;
  }
}

function route(req: NextRequest, requestHeaders: Headers): NextResponse {
  const next = () => NextResponse.next({ request: { headers: requestHeaders } });
  const rewrite = (url: URL) => NextResponse.rewrite(url, { request: { headers: requestHeaders } });
  const { pathname } = req.nextUrl;
  const host = req.headers.get("host") ?? "";
  const hostname = host.split(":")[0]; // strip port

  // ── Locale from email links ─────────────────────────────────────────────────
  const localeParam = req.nextUrl.searchParams.get("locale");
  if (localeParam && VALID_LOCALES.includes(localeParam)) {
    const url = req.nextUrl.clone();
    url.searchParams.delete("locale");
    const response = NextResponse.redirect(url);
    response.cookies.set("NEXT_LOCALE", localeParam, {
      path: "/",
      maxAge: 365 * 24 * 60 * 60,
      sameSite: "lax",
    });
    return response;
  }

  // ── Subdomain routing (SaaS / MULTI_TENANT only) ──────────────────────────
  // demo.liens.app/* → rewrite internally to /demo/*
  if (
    isMultiTenant &&
    hostname !== appHostname &&
    hostname !== `www.${appHostname}` &&
    hostname.endsWith(`.${appHostname}`) &&
    !pathname.startsWith("/api/")
  ) {
    const username = hostname.slice(0, -(appHostname.length + 1));
    const url = req.nextUrl.clone();
    url.pathname = `/${username}${pathname === "/" ? "" : pathname}`;
    return rewrite(url);
  }

  // ── Custom domains (SaaS only) ─────────────────────────────────────────────
  // menu.monresto.fr/ → rewrite internally to /custom-domain/menu.monresto.fr
  if (isMultiTenant && isForeignHost(hostname)) {
    if (pathname.startsWith("/api/") || pathname.startsWith("/images/")) {
      // API calls of the public page (visits, clicks, files) and static images
      if (pathname.startsWith("/api/") && !PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
        return withDomainHsts(new NextResponse(null, { status: 404 }));
      }
      return withDomainHsts(next());
    }
    const url = req.nextUrl.clone();
    // The page's legal notice lives next to it.
    if (pathname === `/${LEGAL_NOTICE_PATH}`) {
      url.pathname = `/custom-domain/${hostname}/${LEGAL_NOTICE_PATH}`;
      return withDomainHsts(rewrite(url));
    }
    if (pathname !== "/") {
      // Only the page itself (and its legal notice) lives on the custom domain (no login, dashboard…).
      url.pathname = "/";
      return withDomainHsts(NextResponse.redirect(url));
    }
    url.pathname = `/custom-domain/${hostname}`;
    return withDomainHsts(rewrite(url));
  }

  // ── Redirect path-based profile URLs to subdomains (SaaS only) ───────────
  // liens.app/username → username.liens.app
  // The check runs on the decoded path: Next.js decodes "/%64emo" to the
  // "demo" page, which must not be served on the app's own origin either
  // (a page's custom CSS would then run next to the dashboard's cookies).
  const decodedPath = safeDecode(pathname);
  if (isMultiTenant && hostname === appHostname && /^\/[a-z0-9_-]+$/.test(decodedPath)) {
    const username = decodedPath.slice(1);
    if (!RESERVED_USERNAMES.has(username)) {
      const url = req.nextUrl.clone();
      url.hostname = `${username}.${appHostname}`;
      url.pathname = "/";
      if (appHostname !== "localhost") url.port = "";
      return NextResponse.redirect(url, 301);
    }
  }

  // ── Standard path-based routing ───────────────────────────────────────────
  const isPublic =
    pathname === "/" ||
    PUBLIC_PATHS.some((p) => pathname.startsWith(p)) ||
    /^\/[a-z0-9_-]+$/.test(pathname) ||
    // Legal notice of a public page
    new RegExp(`^/[a-z0-9_-]+/${LEGAL_NOTICE_PATH}$`).test(pathname) ||
    // Link preview image of a public page
    /^\/[a-z0-9_-]+\/opengraph-image$/.test(pathname);

  if (isPublic) return next();

  const session =
    req.cookies.get("authjs.session-token") ??
    req.cookies.get("__Secure-authjs.session-token");

  if (!session) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  return next();
}

export function proxy(req: NextRequest) {
  // A fresh nonce per request: Next.js reads it from the request's CSP header
  // and puts it on its scripts; the same policy goes on the response.
  const { pathname } = req.nextUrl;
  const csp = hasStaticCsp(pathname)
    ? null
    : buildCsp({ nonce: createNonce(), frameable: pathname.startsWith("/exemples/"), appOrigin });
  const requestHeaders = new Headers(req.headers);
  if (csp) requestHeaders.set("Content-Security-Policy", csp);
  const res = route(req, requestHeaders);
  if (csp) res.headers.set("Content-Security-Policy", csp);
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt|sitemap.xml|public/).*)"],
};
