"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState, useRef, useEffect } from "react";
import type { Link } from "@prisma/client";
import { getVideoInfo } from "@/lib/video";
import { getAudioInfo } from "@/lib/audio";
import { getFaviconUrl, DEFAULT_FAVICON } from "@/lib/favicon";
import { useTranslations } from "next-intl";

type LinkWithClicks = Link & { _count: { clicks: number } };

interface Props {
  link: LinkWithClicks;
  onDelete: (id: string) => void;
  onToggle: (id: string, enabled: boolean) => void;
  onUpdate: (id: string, data: { title?: string; url?: string; showPreview?: boolean; metadata?: unknown }) => void;
}

export function SortableLink({ link, onDelete, onToggle, onUpdate }: Props) {
  const t = useTranslations("link");
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: link.id });

  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(link.title);
  const [url, setUrl] = useState(link.url ?? "");
  const [description, setDescription] = useState(
    () => (link.metadata as { description?: string } | null)?.description ?? ""
  );
  const [saving, setSaving] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const videoInfo = link.url ? getVideoInfo(link.url) : null;
  const audioInfo = link.url ? getAudioInfo(link.url) : null;
  const isPreviewable = !!(videoInfo || audioInfo);

  useEffect(() => {
    if (editing) titleRef.current?.focus();
  }, [editing]);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  function currentMeta(): Record<string, unknown> {
    return (link.metadata as Record<string, unknown> | null) ?? {};
  }

  function handleEdit() {
    setTitle(link.title);
    setUrl(link.url ?? "");
    setDescription((link.metadata as { description?: string } | null)?.description ?? "");
    setEditing(true);
  }

  function handleCancel() {
    setTitle(link.title);
    setUrl(link.url ?? "");
    setDescription((link.metadata as { description?: string } | null)?.description ?? "");
    setEditing(false);
  }

  async function handleSave() {
    if (!title.trim()) return;
    setSaving(true);
    const desc = description.trim() || undefined;
    const meta = { ...currentMeta(), description: desc };
    const res = await fetch(`/api/links/${link.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: title.trim(), url, metadata: meta }),
    });
    if (res.ok) {
      onUpdate(link.id, { title: title.trim(), url, metadata: meta });
      setEditing(false);
    }
    setSaving(false);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") { e.preventDefault(); handleSave(); }
    if (e.key === "Escape") handleCancel();
  }

  function getPreviewMode(): "none" | "thumbnail" | "full" {
    if (!link.showPreview) return "none";
    const m = link.metadata as { previewMode?: string } | null;
    return m?.previewMode === "thumbnail" ? "thumbnail" : "full";
  }

  async function handleTogglePreview() {
    const current = getPreviewMode();
    const base = currentMeta();
    const payload =
      current === "none"      ? { showPreview: true,  metadata: { ...base, previewMode: "thumbnail" } } :
      current === "thumbnail" ? { showPreview: true,  metadata: { ...base, previewMode: "full" } } :
                                { showPreview: false, metadata: { ...base, previewMode: "none" } };

    const res = await fetch(`/api/links/${link.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) onUpdate(link.id, payload);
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

  const inputCls = "w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent dark:bg-gray-800 px-3 py-1.5 text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-600 focus:border-gray-900 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-gray-400";

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`rounded-xl border bg-white dark:bg-gray-900 transition-shadow ${editing ? "border-gray-400 dark:border-gray-600 shadow-sm" : "border-gray-200 dark:border-gray-800"}`}
    >
      {editing ? (
        <div className="px-4 py-3 space-y-2">
          <input
            ref={titleRef}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Titre"
            maxLength={100}
            className={inputCls + " font-medium"}
          />
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="https://…"
            type="url"
            className={inputCls}
          />
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t("descriptionPlaceholder")}
            maxLength={200}
            className={inputCls + " text-xs"}
          />
          <div className="flex gap-2 pt-0.5">
            <button
              onClick={handleSave}
              disabled={saving || !title.trim()}
              className="rounded-lg bg-gray-900 dark:bg-gray-100 px-3 py-1.5 text-xs font-medium text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-white disabled:opacity-50 transition-colors"
            >
              {saving ? t("saving") : t("save")}
            </button>
            <button
              onClick={handleCancel}
              className="rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-1.5 text-xs font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
            >
              {t("cancel")}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3 px-4 py-3">
          <button
            suppressHydrationWarning
            {...attributes}
            {...listeners}
            className="cursor-grab text-gray-300 dark:text-gray-700 hover:text-gray-500 dark:hover:text-gray-400 touch-none"
            aria-label={t("reorder")}
          >
            ⠿
          </button>

          <div className="flex-1 min-w-0 flex items-center gap-2">
            {(() => {
              const favicon = link.iconUrl || getFaviconUrl(link.url);
              return favicon ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={favicon}
                  alt=""
                  aria-hidden
                  className="w-5 h-5 rounded shrink-0 object-contain"
                  onError={(e) => { (e.currentTarget as HTMLImageElement).src = DEFAULT_FAVICON; }}
                />
              ) : null;
            })()}
            <div className="min-w-0">
              <p className={`font-medium text-sm truncate ${!link.enabled ? "text-gray-400 dark:text-gray-600" : "text-gray-900 dark:text-gray-100"}`}>
                {link.title}
              </p>
              <p className="text-xs text-gray-400 dark:text-gray-600 truncate">{link.url}</p>
            </div>
          </div>

          <span className="text-xs text-gray-400 dark:text-gray-600 tabular-nums whitespace-nowrap">
            {t("clicks", { count: link._count.clicks })}
          </span>

          {isPreviewable && (() => {
            const mode = getPreviewMode();
            const colorCls =
              mode === "full"      ? "text-blue-500 hover:text-blue-700" :
              mode === "thumbnail" ? "text-amber-500 hover:text-amber-700" :
                                     "text-gray-300 dark:text-gray-700 hover:text-gray-600 dark:hover:text-gray-400";
            const titleKey =
              mode === "none"      ? "previewEnableThumbnail" :
              mode === "thumbnail" ? "previewEnableFull" :
                                     "previewDisable";
            return (
              <button onClick={handleTogglePreview} aria-label={t(titleKey)} className={`transition-colors ${colorCls}`}>
                {videoInfo ? (
                  mode === "thumbnail" ? (
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <rect x="2" y="5" width="9" height="8" rx="1.5" fill="currentColor" stroke="none" opacity="0.8"/>
                      <polygon points="4 7 4 11 8 9" fill="white" stroke="none"/>
                      <path d="M13 8h9M13 12h7" strokeLinecap="round"/>
                    </svg>
                  ) : (
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <polygon points="5 3 19 12 5 21 5 3" />
                    </svg>
                  )
                ) : (
                  mode === "thumbnail" ? (
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <rect x="2" y="5" width="9" height="8" rx="1.5" fill="currentColor" stroke="none" opacity="0.8"/>
                      <path d="M5 7.5v3M7 7v4" strokeLinecap="round"/>
                      <path d="M13 8h9M13 12h7" strokeLinecap="round"/>
                    </svg>
                  ) : (
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path d="M9 18V5l12-2v13" />
                      <circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" />
                    </svg>
                  )
                )}
              </button>
            );
          })()}

          <button
            onClick={handleEdit}
            className="text-gray-300 dark:text-gray-700 hover:text-gray-600 dark:hover:text-gray-400 transition-colors"
            aria-label={t("edit")}
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
            </svg>
          </button>

          <button
            onClick={handleToggle}
            className={link.enabled ? "text-green-500 hover:text-green-700" : "text-gray-300 dark:text-gray-700 hover:text-gray-500"}
            aria-label={link.enabled ? t("disable") : t("enable")}
          >
            {link.enabled ? "●" : "○"}
          </button>

          <button
            onClick={handleDelete}
            className="text-gray-300 dark:text-gray-700 hover:text-red-500 transition-colors"
            aria-label={t("delete")}
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
