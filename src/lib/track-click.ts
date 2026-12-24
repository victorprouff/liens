/**
 * Where a public page sends its visits and clicks (browser only).
 *
 * A page at name.liens.app reports to liens.app, not to its own address: the
 * session cookie only exists on liens.app, and it is how the owner's own
 * visits are left out. Both are the same site, so the browser sends the cookie.
 * Everywhere else (custom domain, self-hosted) the page reports to itself.
 */
let appOrigin = "";

export function statsOrigin(pageHostname: string, appUrl: string): string {
  const app = new URL(appUrl);
  return pageHostname.endsWith(`.${app.hostname}`) ? app.origin : "";
}

export function setStatsOrigin(origin: string): void {
  appOrigin = origin;
}

/** Sends without waiting for an answer: "no-cors" since nothing is read back. */
export function sendStat(path: string, body?: string): void {
  fetch(appOrigin + path, { method: "POST", body, mode: "no-cors", credentials: "include", keepalive: true }).catch(() => {});
}

/**
 * Records a click on a block of a public page.
 * sendBeacon survives the page being left or the tab switching to the
 * opened link, unlike a plain fetch that the browser may cancel.
 */
export function trackClick(linkId: string): void {
  const path = `/api/track/${encodeURIComponent(linkId)}`;
  try {
    if (navigator.sendBeacon?.(appOrigin + path)) return;
  } catch {
    // fall back to fetch
  }
  sendStat(path);
}
