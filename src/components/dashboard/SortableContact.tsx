"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState, useRef, useEffect } from "react";
import type { Link } from "@prisma/client";
import { parseContactData, hasQuickActions, CONTACT_ICON_PATH, type ContactData } from "@/lib/contact";
import { useTranslations } from "next-intl";

type LinkWithClicks = Link & { _count: { clicks: number } };

interface Props {
  link: LinkWithClicks;
  onDelete: (id: string) => void;
  onToggle: (id: string, enabled: boolean) => void;
  onUpdate: (id: string, data: { title?: string; metadata?: unknown }) => void;
}

export function SortableContact({ link, onDelete, onToggle, onUpdate }: Props) {
  const t = useTranslations("contact");
  const tLink = useTranslations("link");
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: link.id });

  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(link.title);
  const [contact, setContact] = useState<ContactData>(parseContactData(link.metadata));
  const [quickActions, setQuickActions] = useState(hasQuickActions(link.metadata));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (editing) titleRef.current?.focus(); }, [editing]);

  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };

  const fields: { key: keyof ContactData; type: string; span?: boolean }[] = [
    { key: "name", type: "text" },
    { key: "organization", type: "text" },
    { key: "jobTitle", type: "text" },
    { key: "phone", type: "tel" },
    { key: "email", type: "email" },
    { key: "website", type: "url" },
  ];

  function handleCancel() {
    setTitle(link.title);
    setContact(parseContactData(link.metadata));
    setQuickActions(hasQuickActions(link.metadata));
    setError(false);
    setEditing(false);
  }

  async function handleSave() {
    setSaving(true);
    setError(false);
    // The API requires a non-empty title: fall back to the default label.
    const finalTitle = title.trim() || t("defaultTitle");
    const metadata = { ...((link.metadata as Record<string, unknown> | null) ?? {}), contact, quickActions };
    const res = await fetch(`/api/links/${link.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: finalTitle, metadata }),
    });
    if (res.ok) {
      setTitle(finalTitle);
      onUpdate(link.id, { title: finalTitle, metadata });
      setEditing(false);
    } else {
      setError(true);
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

  const display = parseContactData(link.metadata);
  const summary = [display.name, display.organization, display.phone, display.email].filter(Boolean).join(" · ");

  const inputCls = "mt-0.5 block w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent dark:bg-gray-800 px-3 py-1.5 text-sm font-normal text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-600 focus:border-gray-900 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-gray-400";

  return (
    <div ref={setNodeRef} style={style}>
      {editing ? (
        <div className="rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 p-4 space-y-4">
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
            {t("buttonLabel")}
            <input
              ref={titleRef}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("defaultTitle")}
              maxLength={100}
              className={inputCls}
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {fields.map(({ key, type }) => (
              <label key={key} className="block text-xs font-medium text-gray-600 dark:text-gray-400">
                {t(`fields.${key}`)}
                <input
                  type={type}
                  value={contact[key]}
                  onChange={(e) => setContact((prev) => ({ ...prev, [key]: e.target.value }))}
                  placeholder={t(`placeholders.${key}`)}
                  maxLength={200}
                  className={inputCls}
                />
              </label>
            ))}
          </div>
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={quickActions}
              onChange={(e) => setQuickActions(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-gray-900 dark:accent-gray-100"
            />
            <span>
              <span className="block text-sm text-gray-800 dark:text-gray-200">{t("quickActions")}</span>
              <span className="block text-xs text-gray-400 dark:text-gray-500 mt-0.5">{t("quickActionsHint")}</span>
            </span>
          </label>
          <p className="text-xs text-gray-400 dark:text-gray-500">{t("hint")}</p>
          {error && <p className="text-xs text-red-500">{t("error")}</p>}

          <div className="flex gap-2 pt-1">
            <button
              onClick={handleSave}
              disabled={saving}
              className="rounded-lg bg-gray-900 dark:bg-gray-100 px-3 py-1.5 text-xs font-medium text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-white disabled:opacity-50 transition-colors"
            >
              {saving ? t("saving") : t("save")}
            </button>
            <button
              onClick={handleCancel}
              className="rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-1.5 text-xs text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
            >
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
            <svg className="w-3.5 h-3.5 text-gray-400 dark:text-gray-600 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
              <path d={CONTACT_ICON_PATH} />
            </svg>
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
          <p className="pl-6 text-xs text-gray-500 dark:text-gray-400">
            {summary || <span className="italic text-gray-400 dark:text-gray-600">{t("empty")}</span>}
          </p>
        </div>
      )}
    </div>
  );
}
