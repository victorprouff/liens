/**
 * Content-Security-Policy of the app's pages.
 *
 * Scripts are allowed by a per-request nonce (set in proxy.ts): Next.js reads
 * it from the request's CSP header and adds it to its own scripts. With
 * 'strict-dynamic', scripts loaded by a trusted script (next/script: Umami,
 * Paddle.js) are allowed too, and inline scripts injected into a page (custom
 * CSS escaping its <style>, user content…) are not.
 */

/** Paths whose CSP is set in next.config.ts (files served in a sandbox). */
export function hasStaticCsp(pathname: string): boolean {
  return pathname.startsWith("/api/file/") || pathname === "/api/favicon";
}

export function createNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

export function buildCsp({ nonce, frameable = false, appOrigin }: { nonce?: string; frameable?: boolean; appOrigin?: string }): string {
  const isDev = process.env.NODE_ENV === "development";
  const scriptSrc = nonce
    ? // 'self' and the Paddle host are ignored by browsers that understand
      // 'strict-dynamic'; kept for older ones.
      `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://cdn.paddle.com${isDev ? " 'unsafe-eval'" : ""}`
    : "script-src 'self'";
  return [
    "default-src 'self'",
    scriptSrc,
    // Inline styles stay allowed (React style props, users' custom CSS).
    "style-src 'self' 'unsafe-inline' https://cdn.paddle.com",
    // Images: self + data URIs + any https source (user avatars, favicons, thumbnails)
    "img-src 'self' data: https:",
    // Embeds: Spotify, YouTube, Vimeo, Deezer, Qobuz players, booking calendars (Calendly, Cal.com — see lib/booking.ts), Paddle checkout
    "frame-src 'self' https://open.spotify.com https://www.youtube.com https://player.vimeo.com https://widget.deezer.com https://play.qobuz.com https://calendly.com https://cal.com https://app.cal.com https://cal.eu https://app.cal.eu https://buy.paddle.com https://sandbox-buy.paddle.com",
    // Fetch / XHR — the app itself (visits of a page on a subdomain), Deezer/Spotify APIs, Paddle checkout service
    `connect-src 'self'${appOrigin ? ` ${appOrigin}` : ""} https://api.deezer.com https://open.spotify.com https://*.paddle.com`,
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    // Paddle customer portal: the "manage subscription" form redirects there.
    "form-action 'self' https://*.paddle.com",
    // Example pages are shown in the landing's phone frame (same site only).
    frameable ? "frame-ancestors 'self'" : "frame-ancestors 'none'",
  ].join("; ");
}
