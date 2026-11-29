import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { RESERVED_USERNAMES } from "@/lib/reserved-usernames";
import { getAppUrl } from "@/lib/app-url";

const isMultiTenant = process.env.MULTI_TENANT === "true";

// Hostname of the main app (e.g. "liens.app" in prod, "localhost" in dev)
const appHostname = (() => {
  try {
    return new URL(getAppUrl("http://localhost:3000")).hostname;
  } catch {
    return "localhost";
  }
})();

const PUBLIC_PATHS = ["/login", "/api/paddle/webhook", "/register", "/verify", "/api/auth", "/api/track", "/api/view", "/api/vcard", "/api/stats", "/api/file/avatars", "/api/file/bg", "/api/file/media", "/api/favicon", "/images"];
const VALID_LOCALES = ["fr", "en", "es", "de", "it"];

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const host = req.headers.get("host") ?? "";
  const hostname = host.split(":")[0]; // strip port

  // ── Locale from magic link ─────────────────────────────────────────────────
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
    return NextResponse.rewrite(url);
  }

  // ── Redirect path-based profile URLs to subdomains (SaaS only) ───────────
  // liens.app/username → username.liens.app
  if (isMultiTenant && hostname === appHostname && /^\/[a-z0-9_-]+$/.test(pathname)) {
    const username = pathname.slice(1);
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
    // Link preview image of a public page
    /^\/[a-z0-9_-]+\/opengraph-image$/.test(pathname);

  if (isPublic) return NextResponse.next();

  const session =
    req.cookies.get("authjs.session-token") ??
    req.cookies.get("__Secure-authjs.session-token");

  if (!session) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt|sitemap.xml|public/).*)"],
};
