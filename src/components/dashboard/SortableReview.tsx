"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState, useRef, useEffect } from "react";
import type { Link } from "@prisma/client";
import { useTranslations } from "next-intl";
import { REVIEW_PLATFORM_NAMES, REVIEW_STAR_PATH, getReviewPlatform, parseReviewInput } from "@/lib/review";

type LinkWithClicks = Link & { _count: { clicks: number } };

interface Props {
  link: LinkWithClicks;
  onDelete: (id: string) => void;
  onToggle: (id: string, enabled: boolean) => void;
  onUpdate: (id: string, data: { title?: string; url?: string; metadata?: unknown }) => void;
}

/** Downloads a QR code of the review page, to print on a receipt, a table card or a flyer. */
async function downloadQr(url: string, format: "svg" | "png") {
  const QRCode = (await import("qrcode")).default;
  const opts = { errorCorrectionLevel: "M" as const, margin: 2, color: { dark: "#111827", light: "#ffffff" } };
  const href = format === "svg"
    ? URL.createObjectURL(new Blob([await QRCode.toString(url, { ...opts, type: "svg" })], { type: "image/svg+xml" }))
    : await QRCode.toDataURL(url, { ...opts, width: 1024 });
  const a = document.createElement("a");
  a.href = href;
  a.download = `qr-avis.${format}`;
  a.click();
  if (format === "svg") setTimeout(() => URL.revokeObjectURL(href), 1000);
}

export function SortableReview({ link, onDelete, onToggle, onUpdate }: Props) {
  const t = useTranslations("review");
  const tLink = useTranslations("link");
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: link.id });

  // A new block has no address yet: open it straight in edit mode.
  const [editing, setEditing] = useState(!link.url);
  const [title, setTitle] = useState(link.title);
  const [input, setInput] = useState(link.url ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const urlRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (editing) urlRef.current?.focus(); }, [editing]);

  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };
  const inputCls = "mt-1 block w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent dark:bg-gray-800 px-3 py-1.5 text-sm font-normal text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-600 focus:border-gray-900 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-gray-400";
  const smallBtn = "rounded-lg border border-gray-300 dark:border-gray-700 px-2.5 py-1 text-[11px] text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors";

  const draftUrl = parseReviewInput(input);
  const draftPlatform = REVIEW_PLATFORM_NAMES[getReviewPlatform(draftUrl)];

  function handleCancel() {
    setTitle(link.title);
    setInput(link.url ?? "");
    setError(null);
    setEditing(false);
  }

  async function handleSave() {
    if (!draftUrl) { setError(t("urlInvalid")); return; }
    const finalTitle = title.trim() || t("defaultTitle");
    setSaving(true);
    setError(null);
    const res = await fetch(`/api/links/${link.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: finalTitle, url: draftUrl }),
    });
    if (res.ok) {
      setTitle(finalTitle);
      setInput(draftUrl);
      onUpdate(link.id, { title: finalTitle, url: draftUrl });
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

  const savedPlatform = REVIEW_PLATFORM_NAMES[getReviewPlatform(link.url)];

  return (
    <div ref={setNodeRef} style={style}>
      {editing ? (
        <div className="rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 p-4 space-y-3">
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
            {t("urlLabel")}
            <input
              ref={urlRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={2048}
              placeholder="https://g.page/r/…/review"
              className={inputCls}
            />
            <span className="mt-1 block text-[11px] font-normal text-gray-400 dark:text-gray-500">
              {draftPlatform ? t("detected", { platform: draftPlatform }) : t("urlHint")}
            </span>
          </label>
          <details className="rounded-lg bg-gray-50 dark:bg-gray-800/60 px-3 py-2 text-[11px] text-gray-600 dark:text-gray-400">
            <summary className="cursor-pointer font-medium">{t("helpTitle")}</summary>
            <ol className="mt-1.5 list-decimal space-y-1 pl-4">
              <li>{t("help1")}</li>
              <li>{t("help2")}</li>
              <li>{t("help3")}</li>
            </ol>
          </details>
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
            {t("titleLabel")}
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder={t("defaultTitle")} className={inputCls} />
          </label>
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
        <div className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 px-4 py-3 space-y-1.5">
          <div className="flex items-center gap-3">
            <button suppressHydrationWarning {...attributes} {...listeners} className="cursor-grab text-gray-300 dark:text-gray-700 hover:text-gray-500 dark:hover:text-gray-400 touch-none" aria-label={tLink("reorder")}>
              ⠿
            </button>
            <svg className="w-3.5 h-3.5 shrink-0 text-amber-400" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
              <path d={REVIEW_STAR_PATH} />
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
            {savedPlatform ?? t("otherSite")}
            {link.url && <span className="text-gray-400 dark:text-gray-600"> · {link.url.replace(/^https:\/\//, "")}</span>}
          </p>
          {link.url && (
            <div className="pl-6 flex flex-wrap items-center gap-2">
              <span className="text-[11px] text-gray-400 dark:text-gray-500">{t("qrLabel")}</span>
              <button type="button" onClick={() => downloadQr(link.url!, "png")} className={smallBtn}>PNG</button>
              <button type="button" onClick={() => downloadQr(link.url!, "svg")} className={smallBtn}>SVG</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
