import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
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
      // Next.js inline scripts + Turbopack HMR require unsafe-inline in dev;
      // in prod Next injects a nonce — keep unsafe-inline for now, tighten later
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      // Images: self + data URIs + any https source (user avatars, favicons, thumbnails)
      "img-src 'self' data: https:",
      // Embeds: Spotify, YouTube, Vimeo, Deezer, Qobuz players
      "frame-src 'self' https://open.spotify.com https://www.youtube.com https://player.vimeo.com https://widget.deezer.com https://play.qobuz.com",
      // Fetch / XHR — OpenStreetMap for maps, Deezer/Spotify APIs
      "connect-src 'self' https://api.deezer.com https://open.spotify.com",
      "font-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join("; "),
  },
];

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
        headers: securityHeaders,
      },
    ];
  },
};

export default withNextIntl(nextConfig);
