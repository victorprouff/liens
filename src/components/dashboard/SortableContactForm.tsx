"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState, useRef, useEffect } from "react";
import type { Link } from "@prisma/client";
import { useTranslations } from "next-intl";
import { parseContactFormData, CONTACT_FORM_ICON_PATH, CONTACT_FORM_LIMITS } from "@/lib/contact-form";

type LinkWithClicks = Link & { _count: { clicks: number } };

interface Props {
  link: LinkWithClicks;
  isPremium: boolean;
  onDelete: (id: string) => void;
  onToggle: (id: string, enabled: boolean) => void;
  onUpdate: (id: string, data: { title?: string; metadata?: unknown }) => void;
}

export function SortableContactForm({ link, isPremium, onDelete, onToggle, onUpdate }: Props) {
  const t = useTranslations("contactFormEditor");
  const tLink = useTranslations("link");
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: link.id });

  const initial = parseContactFormData(link.metadata);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(link.title);
  const [intro, setIntro] = useState(initial.intro);
  const [askPhone, setAskPhone] = useState(initial.askPhone);
  const [notify, setNotify] = useState(initial.notify);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (editing) titleRef.current?.focus(); }, [editing]);

  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };
  const inputCls = "mt-1 block w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent dark:bg-gray-800 px-3 py-1.5 text-sm font-normal text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-600 focus:border-gray-900 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-gray-400";

  function handleCancel() {
    const d = parseContactFormData(link.metadata);
    setTitle(link.title); setIntro(d.intro); setAskPhone(d.askPhone); setNotify(d.notify);
    setError(null); setEditing(false);
  }

  async function handleSave() {
    if (!title.trim()) { setError(t("titleRequired")); return; }
    setSaving(true);
    setError(null);
    const metadata = { intro: intro.trim(), askPhone, notify };
    const res = await fetch(`/api/links/${link.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: title.trim(), metadata }),
    });
    if (res.ok) {
      onUpdate(link.id, { title: title.trim(), metadata });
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

  const check = "h-4 w-4 accent-gray-900 dark:accent-gray-100";

  return (
    <div ref={setNodeRef} style={style}>
      {editing ? (
        <div className="rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 p-4 space-y-3">
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
            {t("titleLabel")}
            <input ref={titleRef} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder={t("titlePlaceholder")} className={inputCls} />
          </label>
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
            {t("introLabel")}
            <textarea value={intro} onChange={(e) => setIntro(e.target.value)} maxLength={CONTACT_FORM_LIMITS.intro} rows={2} placeholder={t("introPlaceholder")} className={inputCls} />
          </label>
          <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
            <input type="checkbox" checked={askPhone} onChange={(e) => setAskPhone(e.target.checked)} className={check} />
            {t("askPhone")}
          </label>
          <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
            <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} className={check} />
            {t("notify")}
          </label>
          <p className="text-[11px] text-gray-400 dark:text-gray-500">{t("hint")}</p>
          {error && <p className="text-xs text-red-500">{error}</p>}
          <div className="flex gap-2 pt-1">
            <button onClick={handleSave} disabled={saving} className="rounded-lg bg-gray-900 dark:bg-gray-100 px-3 py-1.5 text-xs font-medium text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-white disabled:opacity-50 transition-colors">
              {saving ? t("saving") : t("save")}
            </button>
            <button onClick={handleCancel} className="rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-1.5 text-xs text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
              {t("cancel")}
            </button>
          </div>
        </div>
      ) : (
        <div className={`rounded-xl border bg-white dark:bg-gray-900 px-4 py-3 space-y-1.5 ${isPremium ? "border-gray-200 dark:border-gray-800" : "border-dashed border-amber-300 dark:border-amber-700 opacity-70"}`}>
          <div className="flex items-center gap-3">
            <button suppressHydrationWarning {...attributes} {...listeners} className="cursor-grab text-gray-300 dark:text-gray-700 hover:text-gray-500 dark:hover:text-gray-400 touch-none" aria-label={tLink("reorder")}>
              ⠿
            </button>
            <svg className="w-3.5 h-3.5 shrink-0 text-gray-400 dark:text-gray-600" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
              <path d={CONTACT_FORM_ICON_PATH} />
            </svg>
            <span className="flex-1 min-w-0 truncate text-sm font-medium text-gray-900 dark:text-gray-100">{link.title}</span>
            <a href="/dashboard/messages" className="hidden sm:inline text-xs text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 underline">{t("seeMessages")}</a>
            {isPremium && (
              <button onClick={() => setEditing(true)} className="text-gray-300 dark:text-gray-700 hover:text-gray-600 dark:hover:text-gray-400 transition-colors" aria-label={tLink("edit")}>
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                </svg>
              </button>
            )}
            <button onClick={handleToggle} className={link.enabled ? "text-green-500 hover:text-green-700" : "text-gray-300 dark:text-gray-700 hover:text-gray-500"} aria-label={link.enabled ? tLink("disable") : tLink("enable")}>
              {link.enabled ? "●" : "○"}
            </button>
            <button onClick={handleDelete} className="text-gray-300 dark:text-gray-700 hover:text-red-500 transition-colors" aria-label={tLink("delete")}>✕</button>
          </div>
          {!isPremium && <p className="pl-6 text-xs text-amber-700 dark:text-amber-400">{t("premiumOnly")}</p>}
        </div>
      )}
    </div>
  );
}
