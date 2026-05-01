import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const isMultiTenant = process.env.MULTI_TENANT === "true";

// Hostname of the main app (e.g. "liens.app" in prod, "localhost" in dev)
const appHostname = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").hostname;
  } catch {
    return "localhost";
  }
})();

const PUBLIC_PATHS = ["/login", "/register", "/verify", "/api/auth", "/api/track", "/api/file/avatars", "/api/favicon", "/images"];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const host = req.headers.get("host") ?? "";
  const hostname = host.split(":")[0]; // strip port

  // ── Subdomain routing (SaaS / MULTI_TENANT only) ──────────────────────────
  // demo.liens.app/* → rewrite internally to /demo/*
  if (
    isMultiTenant &&
    hostname !== appHostname &&
    hostname !== `www.${appHostname}` &&
    hostname.endsWith(`.${appHostname}`)
  ) {
    const username = hostname.slice(0, -(appHostname.length + 1));
    const url = req.nextUrl.clone();
    url.pathname = `/${username}${pathname === "/" ? "" : pathname}`;
    return NextResponse.rewrite(url);
  }

  // ── Standard path-based routing ───────────────────────────────────────────
  const isPublic =
    pathname === "/" ||
    PUBLIC_PATHS.some((p) => pathname.startsWith(p)) ||
    /^\/[a-z0-9_-]+$/.test(pathname);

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
  matcher: ["/((?!_next/static|_next/image|favicon.ico|public/).*)"],
};
