import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

function buildSecurityHeaders(frameable: boolean) {
  return [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: frameable ? "SAMEORIGIN" : "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      // unsafe-inline required by Next.js for inline event handlers and styles.
      // unsafe-eval removed: not needed in prod; Turbopack only uses it in dev HMR.
      process.env.NODE_ENV === "development"
        ? "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.paddle.com"
        : "script-src 'self' 'unsafe-inline' https://cdn.paddle.com",
      // Paddle.js (checkout overlay) loads its stylesheet from its CDN.
      "style-src 'self' 'unsafe-inline' https://cdn.paddle.com",
      // Images: self + data URIs + any https source (user avatars, favicons, thumbnails)
      "img-src 'self' data: https:",
      // Embeds: Spotify, YouTube, Vimeo, Deezer, Qobuz players, booking calendars (Calendly, Cal.com — see lib/booking.ts), Paddle checkout
      "frame-src 'self' https://open.spotify.com https://www.youtube.com https://player.vimeo.com https://widget.deezer.com https://play.qobuz.com https://calendly.com https://cal.com https://app.cal.com https://cal.eu https://app.cal.eu https://buy.paddle.com https://sandbox-buy.paddle.com",
      // Fetch / XHR — OpenStreetMap for maps, Deezer/Spotify APIs
      // Paddle.js talks to the Paddle checkout service.
      "connect-src 'self' https://api.deezer.com https://open.spotify.com https://*.paddle.com",
      "font-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      // Paddle customer portal: the "manage subscription" form redirects there.
      "form-action 'self' https://*.paddle.com",
      // Example pages are shown in the landing's phone frame (same site only).
      frameable ? "frame-ancestors 'self'" : "frame-ancestors 'none'",
    ].join("; "),
  },
  ];
}

const nextConfig: NextConfig = {
  output: "standalone",
  transpilePackages: ["react-markdown", "remark-breaks"],
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**" },
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: buildSecurityHeaders(false),
      },
      // Declared last: overrides the frame headers above for the example pages.
      {
        source: "/exemples/:path*",
        headers: buildSecurityHeaders(true),
      },
    ];
  },
};

export default withNextIntl(nextConfig);
