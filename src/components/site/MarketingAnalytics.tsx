import Script from "next/script";
import { getUmamiConfig } from "@/lib/umami";

/**
 * Umami tracker for the marketing pages only (home, Premium, legal pages,
 * signup). The dashboard and users' public pages never load it.
 * Clicks on elements with data-umami-event are recorded automatically.
 */
export function MarketingAnalytics() {
  const config = getUmamiConfig();
  if (!config) return null;
  return (
    <Script
      src="/api/stats/script.js"
      data-website-id={config.websiteId}
      data-host-url="/api/stats"
      data-do-not-track="true"
      strategy="afterInteractive"
    />
  );
}
