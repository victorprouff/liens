"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState, useRef, useEffect } from "react";
import NextLink from "next/link";
import type { Link } from "@prisma/client";
import { useTranslations } from "next-intl";
import {
  BOOKING_ICON_PATH, BOOKING_PROVIDER_NAMES, canEmbedBooking, getBookingProvider, parseBookingData, parseBookingUrl,
  type BookingDisplay,
} from "@/lib/booking";
import { MOBILE_BEHAVIORS, type MobileBehavior } from "@/lib/mobile-display";

type LinkWithClicks = Link & { _count: { clicks: number } };

interface Props {
  link: LinkWithClicks;
  isPremium: boolean;
  onDelete: (id: string) => void;
  onToggle: (id: string, enabled: boolean) => void;
  onUpdate: (id: string, data: { title?: string; url?: string; metadata?: unknown }) => void;
}

export function SortableBooking({ link, isPremium, onDelete, onToggle, onUpdate }: Props) {
  const t = useTranslations("booking");
  const tLink = useTranslations("link");
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: link.id });

  // A new block has no address yet: open it straight in edit mode.
  const [editing, setEditing] = useState(!link.url);
  const [title, setTitle] = useState(link.title);
  const [url, setUrl] = useState(link.url ?? "");
  const [display, setDisplay] = useState<BookingDisplay>(parseBookingData(link.metadata).display);
  const [mobile, setMobile] = useState<MobileBehavior>(parseBookingData(link.metadata).mobile);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const urlRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (editing) urlRef.current?.focus(); }, [editing]);

  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };
  const inputCls = "mt-1 block w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent dark:bg-gray-800 px-3 py-1.5 text-sm font-normal text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-600 focus:border-gray-900 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-gray-400";

  const draftUrl = url.trim() && !/^[a-z]+:\/\//i.test(url.trim()) ? `https://${url.trim()}` : url.trim();
  const provider = getBookingProvider(draftUrl);
  const embeddable = canEmbedBooking(draftUrl);

  function handleCancel() {
    setTitle(link.title);
    setUrl(link.url ?? "");
    setDisplay(parseBookingData(link.metadata).display);
    setMobile(parseBookingData(link.metadata).mobile);
    setError(null);
    setEditing(false);
  }

  async function handleSave() {
    if (!parseBookingUrl(draftUrl)) { setError(t("urlInvalid")); return; }
    const finalTitle = title.trim() || t("defaultTitle");
    const metadata = { display: embeddable && isPremium ? display : "button", mobile };
    setSaving(true);
    setError(null);
    const res = await fetch(`/api/links/${link.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: finalTitle, url: draftUrl, metadata }),
    });
    if (res.ok) {
      setTitle(finalTitle);
      setUrl(draftUrl);
      setDisplay(metadata.display as BookingDisplay);
      setMobile(metadata.mobile);
      onUpdate(link.id, { title: finalTitle, url: draftUrl, metadata });
      setEditing(false);
    } else {
      setError(t("saveError"));
    }
    setSaving(false);
  }

  async function handleDelete() {
    await fetch(`/api/links/${link.id}`, { method: "DELETE" });
    onDelete(link.id);
  }

  async function handleToggle() {
    const res = await fetch(`/api/links/${link.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: !link.enabled }),
    });
    if (res.ok) onToggle(link.id, !link.enabled);
  }

  const saved = parseBookingData(link.metadata);
  const savedProvider = BOOKING_PROVIDER_NAMES[getBookingProvider(link.url)];

  return (
    <div ref={setNodeRef} style={style}>
      {editing ? (
        <div className="rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 p-4 space-y-3">
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
            {t("urlLabel")}
            <input
              ref={urlRef}
              type="url"
              inputMode="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              maxLength={2048}
              placeholder="https://calendly.com/…"
              className={inputCls}
            />
            <span className="mt-1 block text-[11px] font-normal text-gray-400 dark:text-gray-500">
              {BOOKING_PROVIDER_NAMES[provider] ? t("detected", { provider: BOOKING_PROVIDER_NAMES[provider]! }) : t("urlHint")}
            </span>
          </label>
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
            {t("titleLabel")}
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder={t("defaultTitle")} className={inputCls} />
          </label>
          <fieldset className="text-xs font-medium text-gray-600 dark:text-gray-400">
            <legend>{t("displayLabel")}</legend>
            <div className="mt-1 grid gap-2 sm:grid-cols-2">
              {(["button", "embed"] as BookingDisplay[]).map((v) => {
                const locked = v === "embed" && (!isPremium || !embeddable);
                const selected = (isPremium && embeddable ? display : "button") === v;
                return (
                  <button
                    key={v}
                    type="button"
                    disabled={locked}
                    onClick={() => setDisplay(v)}
                    aria-pressed={selected}
                    className={`rounded-lg border px-3 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                      selected ? "border-gray-900 dark:border-gray-100 text-gray-900 dark:text-gray-100" : "border-gray-200 dark:border-gray-700 text-gray-500"
                    }`}
                  >
                    <span className="block text-xs font-medium">
                      {t(`display_${v}`)}
                      {v === "embed" && !isPremium && <span className="ml-1.5 rounded-full bg-amber-100 dark:bg-amber-900/40 px-1.5 py-0.5 text-[10px] text-amber-700 dark:text-amber-300">Premium</span>}
                    </span>
                    <span className="mt-0.5 block text-[11px] font-normal text-gray-400 dark:text-gray-500">{t(`display_${v}Hint`)}</span>
                  </button>
                );
              })}
            </div>
            {!isPremium ? (
              <p className="mt-1.5 text-[11px] font-normal text-gray-400 dark:text-gray-500">
                {t("embedPremium")} <NextLink href="/premium" className="underline">{t("seePremium")}</NextLink>
              </p>
            ) : draftUrl && !embeddable ? (
              <p className="mt-1.5 text-[11px] font-normal text-gray-400 dark:text-gray-500">{t("embedUnsupported")}</p>
            ) : null}
          </fieldset>
          {isPremium && embeddable && display === "embed" && (
            <fieldset className="text-xs font-medium text-gray-600 dark:text-gray-400">
              <legend>{t("mobileLabel")}</legend>
              <div className="mt-1 grid gap-2 sm:grid-cols-2">
                {MOBILE_BEHAVIORS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setMobile(v)}
                    aria-pressed={mobile === v}
                    className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                      mobile === v ? "border-gray-900 dark:border-gray-100 text-gray-900 dark:text-gray-100" : "border-gray-200 dark:border-gray-700 text-gray-500"
                    }`}
                  >
                    <span className="block text-xs font-medium">{t(`mobile_${v}`)}</span>
                    <span className="mt-0.5 block text-[11px] font-normal text-gray-400 dark:text-gray-500">{t(`mobile_${v}Hint`)}</span>
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {error && <p className="text-xs text-red-500">{error}</p>}
          <div className="flex gap-2 pt-1">
            <button onClick={handleSave} disabled={saving} className="rounded-lg bg-gray-900 dark:bg-gray-100 px-3 py-1.5 text-xs font-medium text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-white disabled:opacity-50 transition-colors">
              {saving ? t("saving") : t("save")}
            </button>
            <button onClick={link.url ? handleCancel : handleDelete} className="rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-1.5 text-xs text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
              {t("cancel")}
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 px-4 py-3 space-y-1">
          <div className="flex items-center gap-3">
            <button suppressHydrationWarning {...attributes} {...listeners} className="cursor-grab text-gray-300 dark:text-gray-700 hover:text-gray-500 dark:hover:text-gray-400 touch-none" aria-label={tLink("reorder")}>
              ⠿
            </button>
            <svg className="w-3.5 h-3.5 shrink-0 text-gray-400 dark:text-gray-600" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden>
              <path d={BOOKING_ICON_PATH} />
            </svg>
            <span className="flex-1 min-w-0 truncate text-sm font-medium text-gray-900 dark:text-gray-100">{link.title}</span>
            <span className="hidden sm:inline text-xs tabular-nums text-gray-400 dark:text-gray-600">{tLink("clicks", { count: link._count.clicks })}</span>
            <button onClick={() => setEditing(true)} className="text-gray-300 dark:text-gray-700 hover:text-gray-600 dark:hover:text-gray-400 transition-colors" aria-label={tLink("edit")}>
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
              </svg>
            </button>
            <button onClick={handleToggle} className={link.enabled ? "text-green-500 hover:text-green-700" : "text-gray-300 dark:text-gray-700 hover:text-gray-500"} aria-label={link.enabled ? tLink("disable") : tLink("enable")}>
              {link.enabled ? "●" : "○"}
            </button>
            <button onClick={handleDelete} className="text-gray-300 dark:text-gray-700 hover:text-red-500 transition-colors" aria-label={tLink("delete")}>✕</button>
          </div>
          <p className="pl-6 text-xs text-gray-500 dark:text-gray-400 truncate">
            {[
              savedProvider,
              saved.display === "embed" && isPremium && canEmbedBooking(link.url) ? t("display_embed") : t("display_button"),
              saved.display === "embed" && isPremium && canEmbedBooking(link.url) && saved.mobile === "link" ? t("mobile_linkShort") : null,
            ].filter(Boolean).join(" · ")}
            {link.url && <span className="text-gray-400 dark:text-gray-600"> · {link.url.replace(/^https:\/\//, "")}</span>}
          </p>
        </div>
      )}
    </div>
  );
}
