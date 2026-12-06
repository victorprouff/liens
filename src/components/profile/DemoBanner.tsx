"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";

/**
 * Bar at the top of an example page opened on its own (phones). Hidden when
 * the page is shown inside the landing's phone frame, which has its own.
 */
export function DemoBanner({ premium }: { premium: boolean }) {
  const t = useTranslations("demo");
  const [show, setShow] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShow(window.self === window.top);
  }, []);

  if (!show) return null;

  return (
    <div className="sticky top-0 z-40 flex items-center justify-between gap-3 bg-gray-900/95 px-4 py-2 text-xs text-white backdrop-blur">
      <Link href="/" className="flex items-center gap-1.5 opacity-80 hover:opacity-100">
        <span aria-hidden>←</span>
        {t("back")}
      </Link>
      <span className="hidden min-[400px]:inline opacity-80">
        {premium ? (
          <><span className="text-amber-400" aria-hidden>★</span> {t("premiumLegend")}</>
        ) : (
          t("freeLegend")
        )}
      </span>
      <Link href="/register" data-umami-event="cta-register" data-umami-event-location="demo-page" className="rounded-full bg-white px-3 py-1 font-medium text-gray-900 hover:bg-gray-100">
        {t("cta")}
      </Link>
    </div>
  );
}
