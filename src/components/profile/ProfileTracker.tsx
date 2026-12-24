"use client";

import { useEffect } from "react";
import { sendStat, setStatsOrigin, statsOrigin, trackClick } from "@/lib/track-click";

/**
 * The only script the public page needs for statistics: counts the visit and
 * the clicks on elements marked with data-track (plain links rendered by the
 * server, so they work and can be opened in a new tab even without JS).
 */
export function ProfileTracker({ username, appUrl }: { username: string; appUrl: string }) {
  useEffect(() => {
    const url = new URL(window.location.href);
    const src = url.searchParams.get("src");
    setStatsOrigin(statsOrigin(url.hostname, appUrl));
    sendStat(`/api/view/${encodeURIComponent(username)}`, JSON.stringify({ src, referrer: document.referrer || null }));
    // Drop the QR marker so a visitor who shares the page doesn't pass it on.
    if (src) {
      url.searchParams.delete("src");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
  }, [username, appUrl]);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      // Left click and middle click (open in a new tab).
      if (e.type === "auxclick" && e.button !== 1) return;
      const el = (e.target as Element | null)?.closest<HTMLElement>("[data-track]");
      if (el?.dataset.track) trackClick(el.dataset.track);
    }
    document.addEventListener("click", onClick);
    document.addEventListener("auxclick", onClick);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("auxclick", onClick);
    };
  }, []);

  return null;
}
