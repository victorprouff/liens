import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { buildCsp } from "./src/lib/csp";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

// The pages' Content-Security-Policy (with a per-request nonce) is set in
// src/proxy.ts. Headers declared here override those a route handler sets.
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
  ];
}

const ISOLATED_FILE_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Content-Security-Policy", value: "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox" },
];

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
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
      // Files uploaded by users and favicons fetched from their sites are
      // served from our origin: no script may ever run in them (an SVG opened
      // in a tab would otherwise run as liens.app). The proxy sets no CSP on
      // these paths (lib/csp.ts, hasStaticCsp).
      {
        source: "/api/file/:path*",
        headers: ISOLATED_FILE_HEADERS,
      },
      {
        source: "/api/favicon",
        headers: ISOLATED_FILE_HEADERS,
      },
      // PDFs (media block): the browser's PDF viewer doesn't open in a
      // sandbox; served as application/pdf with nosniff, they can't run as a page.
      {
        source: "/api/file/:path(.*\\.pdf)",
        headers: [{ key: "Content-Security-Policy", value: buildCsp({}) }],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
