"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState, useRef, useEffect } from "react";
import type { Link } from "@prisma/client";
import { useTranslations } from "next-intl";

type LinkWithClicks = Link & { _count: { clicks: number } };

interface MediaMeta {
  fileUrl?: string | null;
  fileType?: "image" | "pdf" | null;
}

interface Props {
  link: LinkWithClicks;
  isPremium: boolean;
  onDelete: (id: string) => void;
  onToggle: (id: string, enabled: boolean) => void;
  onUpdate: (id: string, data: { title?: string; metadata?: unknown }) => void;
}

export function SortableMedia({ link, isPremium, onDelete, onToggle, onUpdate }: Props) {
  const t = useTranslations("media");
  const tLink = useTranslations("link");
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: link.id });

  const meta = (link.metadata ?? {}) as MediaMeta;

  const [editing, setEditing] = useState(isPremium && !meta.fileUrl);
  const [title, setTitle] = useState(link.title);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [currentMeta, setCurrentMeta] = useState<MediaMeta>(meta);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };

  useEffect(() => { if (editing) titleRef.current?.focus(); }, [editing]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setError(null);
    if (file.type.startsWith("image/")) {
      setPreview(URL.createObjectURL(file));
    } else {
      setPreview(null);
    }
  }

  function handleCancel() {
    setTitle(link.title);
    setSelectedFile(null);
    setPreview(null);
    setCurrentMeta(meta);
    setError(null);
    setEditing(false);
  }

  async function handleSave() {
    setUploading(true);
    setError(null);
    let newMeta = currentMeta;

    if (selectedFile) {
      const fd = new FormData();
      fd.append("file", selectedFile);
      fd.append("linkId", link.id);
      const res = await fetch("/api/upload/media", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Erreur lors de l'envoi.");
        setUploading(false);
        return;
      }
      newMeta = { fileUrl: json.fileUrl, fileType: json.fileType };
    }

    const res = await fetch(`/api/links/${link.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, metadata: newMeta }),
    });

    if (res.ok) {
      setCurrentMeta(newMeta);
      onUpdate(link.id, { title, metadata: newMeta });
      setSelectedFile(null);
      setPreview(null);
      setEditing(false);
    }
    setUploading(false);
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

  const inputCls =
    "mt-0.5 block w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent dark:bg-gray-800 px-3 py-1.5 text-sm font-normal text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-600 focus:border-gray-900 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-gray-400";

  return (
    <div ref={setNodeRef} style={style}>
      {editing ? (
        <div className="rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 p-4 space-y-4">
          <input
            ref={titleRef}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t("titlePlaceholder")}
            maxLength={100}
            className={inputCls}
          />

          <div>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,application/pdf"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full rounded-lg border-2 border-dashed border-gray-300 dark:border-gray-700 px-4 py-6 text-center hover:border-gray-400 dark:hover:border-gray-500 transition-colors"
            >
              {preview ? (
                <img src={preview} alt="" className="mx-auto max-h-40 rounded-lg object-contain" />
              ) : selectedFile ? (
                <div className="flex flex-col items-center gap-1">
                  <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                    <polyline points="14 2 14 8 20 8"/>
                  </svg>
                  <span className="text-sm text-gray-600 dark:text-gray-400">{selectedFile.name}</span>
                </div>
              ) : currentMeta.fileUrl ? (
                <div className="flex flex-col items-center gap-1">
                  <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
                    {currentMeta.fileType === "pdf" ? "📄 PDF importé" : "🖼️ Image importée"}
                  </span>
                  <span className="text-xs text-gray-400 dark:text-gray-600">{t("uploadLabel")}</span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1">
                  <svg className="w-8 h-8 text-gray-300 dark:text-gray-700" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                    <polyline points="17 8 12 3 7 8"/>
                    <line x1="12" y1="3" x2="12" y2="15"/>
                  </svg>
                  <span className="text-sm text-gray-500 dark:text-gray-500">{t("uploadLabel")}</span>
                  <span className="text-xs text-gray-400 dark:text-gray-600">{t("uploadHint")}</span>
                </div>
              )}
            </button>
          </div>

          {error && <p className="text-xs text-red-500">{error}</p>}

          <div className="flex gap-2 pt-1">
            <button
              onClick={handleSave}
              disabled={uploading || !title}
              className="rounded-lg bg-gray-900 dark:bg-gray-100 px-3 py-1.5 text-xs font-medium text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-white disabled:opacity-50 transition-colors"
            >
              {uploading ? t("uploading") : t("save")}
            </button>
            <button
              onClick={handleCancel}
              className="rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-1.5 text-xs text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
            >
              {t("cancel")}
            </button>
          </div>
        </div>
      ) : !isPremium ? (
        <div className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 px-4 py-3 opacity-50">
          <div className="flex items-center gap-3">
            <span className="text-gray-300 dark:text-gray-700">⠿</span>
            <svg className="w-3.5 h-3.5 text-gray-400 dark:text-gray-600 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <rect x="3" y="3" width="18" height="18" rx="2"/>
              <circle cx="8.5" cy="8.5" r="1.5"/>
              <polyline points="21 15 16 10 5 21"/>
            </svg>
            <span className="flex-1 text-sm font-medium text-gray-400 dark:text-gray-600">{link.title || t("defaultTitle")}</span>
            <span className="text-xs font-medium text-amber-500 dark:text-amber-400">Premium</span>
            <button onClick={handleDelete} className="text-gray-300 dark:text-gray-700 hover:text-red-500 transition-colors" aria-label={tLink("delete")}>✕</button>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 px-4 py-3 space-y-1.5">
          <div className="flex items-center gap-3">
            <button suppressHydrationWarning {...attributes} {...listeners} className="cursor-grab text-gray-300 dark:text-gray-700 hover:text-gray-500 dark:hover:text-gray-400 touch-none" aria-label={tLink("reorder")}>
              ⠿
            </button>
            {currentMeta.fileType === "pdf" ? (
              <svg className="w-3.5 h-3.5 text-gray-400 dark:text-gray-600 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <polyline points="14 2 14 8 20 8"/>
              </svg>
            ) : (
              <svg className="w-3.5 h-3.5 text-gray-400 dark:text-gray-600 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <rect x="3" y="3" width="18" height="18" rx="2"/>
                <circle cx="8.5" cy="8.5" r="1.5"/>
                <polyline points="21 15 16 10 5 21"/>
              </svg>
            )}
            <span className="flex-1 text-sm font-medium text-gray-900 dark:text-gray-100">{link.title || t("defaultTitle")}</span>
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

          <div className="pl-6 text-xs text-gray-500 dark:text-gray-400">
            {currentMeta.fileUrl ? (
              <span>{currentMeta.fileType === "pdf" ? "PDF" : t("imageLabel")} · ✓</span>
            ) : (
              <span className="italic text-gray-300 dark:text-gray-700">{t("noFile")}</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
