"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState, useRef, useEffect } from "react";
import type { Link } from "@prisma/client";
import { useTranslations } from "next-intl";
import { parseSeparatorColumns, type LinkColumns } from "@/lib/link-grid";

type LinkWithClicks = Link & { _count: { clicks: number } };

interface Props {
  link: LinkWithClicks;
  onDelete: (id: string) => void;
  onToggle: (id: string, enabled: boolean) => void;
  onUpdate: (id: string, data: { title: string; metadata?: unknown }) => void;
}

export function SortableSeparator({ link, onDelete, onToggle, onUpdate }: Props) {
  const t = useTranslations("separator");
  const tLink = useTranslations("link");
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: link.id });

  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(link.title);
  const [columns, setColumns] = useState<LinkColumns>(() => parseSeparatorColumns(link.metadata));
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  function handleCancel() {
    setTitle(link.title);
    setColumns(parseSeparatorColumns(link.metadata));
    setEditing(false);
  }

  async function handleSave() {
    setSaving(true);
    const metadata = { ...((link.metadata as object | null) ?? {}), columns };
    const res = await fetch(`/api/links/${link.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, metadata }),
    });
    if (res.ok) {
      onUpdate(link.id, { title, metadata });
      setEditing(false);
    }
    setSaving(false);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") { e.preventDefault(); handleSave(); }
    if (e.key === "Escape") handleCancel();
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

  return (
    <div ref={setNodeRef} style={style}>
      {editing ? (
        <div className="rounded-xl border border-dashed border-gray-400 dark:border-gray-600 bg-gray-50 dark:bg-gray-800 px-4 py-2.5 space-y-2.5">
        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t("titlePlaceholder")}
            maxLength={100}
            className="flex-1 bg-transparent text-sm font-medium text-gray-700 dark:text-gray-300 placeholder-gray-400 dark:placeholder-gray-600 outline-none"
          />
          <button
            onClick={handleSave}
            disabled={saving}
            className="rounded-lg bg-gray-900 dark:bg-gray-100 px-3 py-1 text-xs font-medium text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-white disabled:opacity-50 transition-colors"
          >
            {saving ? "…" : "OK"}
          </button>
          <button
            onClick={handleCancel}
            className="rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-1 text-xs text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
          >
            {t("cancel")}
          </button>
        </div>
        <fieldset>
          <legend className="text-xs font-medium text-gray-600 dark:text-gray-400">{t("columnsLabel")}</legend>
          <div className="mt-1 flex gap-2">
            {([1, 2, 3] as LinkColumns[]).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColumns(c)}
                aria-pressed={columns === c}
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition-colors ${
                  columns === c ? "border-gray-900 dark:border-gray-100 text-gray-900 dark:text-gray-100" : "border-gray-200 dark:border-gray-700 text-gray-500"
                }`}
              >
                <span className="flex gap-0.5" aria-hidden>
                  {Array.from({ length: c }, (_, i) => <span key={i} className="block h-3 w-1.5 rounded-sm bg-current opacity-60" />)}
                </span>
                {t(`columns_${c}`)}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[11px] text-gray-400 dark:text-gray-500">{t("columnsHint")}</p>
        </fieldset>
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-xl border border-dashed border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-4 py-2.5">
          <button
            suppressHydrationWarning
            {...attributes}
            {...listeners}
            className="cursor-grab text-gray-300 dark:text-gray-600 hover:text-gray-500 dark:hover:text-gray-400 touch-none"
            aria-label={tLink("reorder")}
          >
            ⠿
          </button>

          <div className="flex flex-1 items-center gap-2 min-w-0">
            <div className="h-px flex-1 bg-gray-300 dark:bg-gray-600" />
            <span className="text-xs font-medium uppercase tracking-wider text-gray-400 dark:text-gray-500 whitespace-nowrap">
              {link.title || t("defaultTitle")}
            </span>
            <div className="h-px flex-1 bg-gray-300 dark:bg-gray-600" />
          </div>
          {parseSeparatorColumns(link.metadata) > 1 && (
            <span className="rounded-full bg-gray-200 dark:bg-gray-700 px-2 py-0.5 text-[10px] font-medium text-gray-600 dark:text-gray-300 whitespace-nowrap">
              {t("columnsBadge", { count: parseSeparatorColumns(link.metadata) })}
            </span>
          )}

          <button
            onClick={() => setEditing(true)}
            className="text-gray-300 dark:text-gray-600 hover:text-gray-600 dark:hover:text-gray-400 transition-colors"
            aria-label={tLink("edit")}
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
            </svg>
          </button>

          <button
            onClick={handleToggle}
            className={link.enabled ? "text-green-500 hover:text-green-700" : "text-gray-300 dark:text-gray-700 hover:text-gray-500"}
            aria-label={link.enabled ? tLink("disable") : tLink("enable")}
          >
            {link.enabled ? "●" : "○"}
          </button>

          <button
            onClick={handleDelete}
            className="text-gray-300 dark:text-gray-600 hover:text-red-500 transition-colors"
            aria-label={tLink("delete")}
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
