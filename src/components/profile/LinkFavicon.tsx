"use client";

import { DEFAULT_FAVICON } from "@/lib/favicon-default";

/** Icon of a link button, replaced by a generic icon if it fails to load. */
export function LinkFavicon({ src, className }: { src: string; className: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      aria-hidden
      loading="lazy"
      className={className}
      onError={(e) => {
        const img = e.currentTarget;
        if (img.dataset.fallback) return;
        img.dataset.fallback = "1";
        img.src = DEFAULT_FAVICON;
      }}
    />
  );
}
