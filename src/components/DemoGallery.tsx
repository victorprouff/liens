"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";

export interface DemoCard {
  slug: string;
  name: string;
  label: string;
  /** false: the example uses only free features. */
  premium: boolean;
}

/** Size of the page inside the phone frame (a common phone viewport). */
const PHONE_W = 390;
const PHONE_H = 780;
/** Scale of the small previews on the landing. */
const PREVIEW_SCALE = 0.62;

/**
 * Example pages of the landing. Each card shows the real page, scaled down.
 * A click opens it full size in a phone frame that can be tried for real
 * (desktop), or opens the page itself (phones, where the frame would not fit).
 */
export function DemoGallery({ demos }: { demos: DemoCard[] }) {
  const t = useTranslations("demo");
  const [open, setOpen] = useState<DemoCard | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(null); };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function onCardClick(e: React.MouseEvent, demo: DemoCard) {
    // Let new-tab clicks and small screens follow the link.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    if (!window.matchMedia("(min-width: 640px) and (min-height: 700px)").matches) return;
    e.preventDefault();
    setOpen(demo);
  }

  return (
    <>
      <div className="overflow-x-auto snap-x snap-mandatory pb-10 scrollbar-hide">
        <div className="flex justify-center gap-6 px-6 min-w-full w-max">
          {demos.map((demo) => (
            <a
              key={demo.slug}
              href={`/exemples/${demo.slug}`}
              onClick={(e) => onCardClick(e, demo)}
              data-umami-event="demo-open"
              data-umami-event-demo={demo.slug}
              className="group flex flex-col items-center gap-3 snap-start shrink-0"
              aria-label={t("open", { name: demo.name })}
            >
              <div
                className="relative overflow-hidden rounded-[2rem] border-[6px] border-gray-900 bg-gray-900 shadow-xl transition-transform group-hover:-translate-y-1 dark:border-gray-700"
                style={{ width: PHONE_W * PREVIEW_SCALE + 12, height: PHONE_H * PREVIEW_SCALE + 12 }}
              >
                <iframe
                  src={`/exemples/${demo.slug}`}
                  title={demo.name}
                  loading="lazy"
                  tabIndex={-1}
                  aria-hidden
                  className="pointer-events-none origin-top-left rounded-[1.6rem] bg-white"
                  style={{ width: PHONE_W, height: PHONE_H, transform: `scale(${PREVIEW_SCALE})` }}
                />
                <span className="absolute inset-x-0 bottom-3 mx-auto w-fit rounded-full bg-gray-900/85 px-3 py-1.5 text-xs font-medium text-white opacity-0 shadow transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                  {t("try")}
                </span>
              </div>
              <span className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                {demo.label}
                {demo.premium ? (
                  <span className="rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                    <span aria-hidden>★</span> {t("premiumBadge")}
                  </span>
                ) : (
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                    {t("freeBadge")}
                  </span>
                )}
              </span>
            </a>
          ))}
        </div>
      </div>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={open.name}
          className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/80 p-6 backdrop-blur-sm"
          onClick={() => setOpen(null)}
        >
          <div className="flex items-center gap-8" onClick={(e) => e.stopPropagation()}>
            <div
              className="overflow-hidden rounded-[2.75rem] border-[10px] border-gray-900 bg-gray-900 shadow-2xl"
              style={{ width: PHONE_W + 20, height: `min(${PHONE_H + 20}px, calc(100vh - 3rem))` }}
            >
              <iframe
                src={`/exemples/${open.slug}`}
                title={open.name}
                className="h-full w-full rounded-[2rem] bg-white"
              />
            </div>
            <div className="hidden w-56 flex-col gap-4 text-white lg:flex">
              <p className="text-lg font-semibold">{open.name}</p>
              <p className="text-sm text-white/70">{t("hint")}</p>
              <p className="text-sm text-white/70">
                {open.premium ? (
                  <><span className="text-amber-400" aria-hidden>★</span> {t("premiumLegend")}</>
                ) : (
                  t("freeLegend")
                )}
              </p>
              <Link
                href="/register"
                data-umami-event="cta-register"
                data-umami-event-location="demo-modal"
                className="rounded-lg bg-white px-4 py-2.5 text-center text-sm font-medium text-gray-900 hover:bg-gray-100"
              >
                {t("cta")}
              </Link>
              <a href={`/exemples/${open.slug}`} target="_blank" rel="noopener" className="text-center text-xs text-white/60 underline-offset-2 hover:text-white hover:underline">
                {t("newTab")}
              </a>
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={() => setOpen(null)}
            className="absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
            aria-label={t("close")}
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden>
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}
    </>
  );
}
