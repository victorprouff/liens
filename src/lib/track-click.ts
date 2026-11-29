/**
 * Records a click on a block of a public page (browser only).
 * sendBeacon survives the page being left or the tab switching to the
 * opened link, unlike a plain fetch that the browser may cancel.
 */
export function trackClick(linkId: string): void {
  const url = `/api/track/${encodeURIComponent(linkId)}`;
  try {
    if (navigator.sendBeacon?.(url)) return;
  } catch {
    // fall back to fetch
  }
  fetch(url, { method: "POST", keepalive: true }).catch(() => {});
}
