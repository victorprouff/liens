"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState, useRef, useEffect } from "react";
import type { Link } from "@prisma/client";
import { useTranslations } from "next-intl";
import { parseAnnouncementData, ANNOUNCEMENT_ICON_PATH, type AnnouncementTone } from "@/lib/announcement";

type LinkWithClicks = Link & { _count: { clicks: number } };

interface Props {
  link: LinkWithClicks;
  isPremium: boolean;
  onDelete: (id: string) => void;
  onToggle: (id: string, enabled: boolean) => void;
  onUpdate: (id: string, data: { title?: string; metadata?: unknown; startsAt?: Date | null; endsAt?: Date | null }) => void;
}

/** Date → <input type="datetime-local"> value, in local time. */
function toLocalInput(d: Date | string | null | undefined): string {
  if (!d) return "";
  const date = new Date(d);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function SortableAnnouncement({ link, isPremium, onDelete, onToggle, onUpdate }: Props) {
  const t = useTranslations("announcement");
  const tLink = useTranslations("link");
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: link.id });

  const initial = parseAnnouncementData(link.metadata);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(link.title);
  const [message, setMessage] = useState(initial.message);
  const [tone, setTone] = useState<AnnouncementTone>(initial.tone);
  const [startsAt, setStartsAt] = useState(() => toLocalInput(link.startsAt));
  const [endsAt, setEndsAt] = useState(() => toLocalInput(link.endsAt));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [now] = useState(() => Date.now());
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (editing) titleRef.current?.focus(); }, [editing]);

  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };
  const inputCls = "mt-1 block w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent dark:bg-gray-800 px-3 py-1.5 text-sm font-normal text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-600 focus:border-gray-900 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-gray-400";

  function handleCancel() {
    const d = parseAnnouncementData(link.metadata);
    setTitle(link.title);
    setMessage(d.message);
    setTone(d.tone);
    setStartsAt(toLocalInput(link.startsAt));
    setEndsAt(toLocalInput(link.endsAt));
    setError(null);
    setEditing(false);
  }

  async function handleSave() {
    const start = startsAt ? new Date(startsAt).toISOString() : null;
    const end = endsAt ? new Date(endsAt).toISOString() : null;
    if (start && end && end <= start) { setError(tLink("scheduleError")); return; }
    if (!title.trim()) { setError(t("titleRequired")); return; }
    setSaving(true);
    setError(null);
    const metadata = { message: message.trim(), tone };
    const res = await fetch(`/api/links/${link.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: title.trim(), metadata, startsAt: start, endsAt: end }),
    });
    if (res.ok) {
      onUpdate(link.id, { title: title.trim(), metadata, startsAt: start ? new Date(start) : null, endsAt: end ? new Date(end) : null });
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

  const startMs = link.startsAt ? new Date(link.startsAt).getTime() : null;
  const endMs = link.endsAt ? new Date(link.endsAt).getTime() : null;
  const fmt = (ms: number) => new Date(ms).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const badge =
    endMs !== null && endMs <= now
      ? { label: tLink("scheduleExpired"), cls: "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400" }
      : startMs !== null && startMs > now
        ? { label: `${tLink("scheduleUpcoming")} · ${fmt(startMs)}`, cls: "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300" }
        : endMs !== null
          ? { label: tLink("scheduleLive", { date: fmt(endMs) }), cls: "bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-300" }
          : null;
  const display = parseAnnouncementData(link.metadata);

  return (
    <div ref={setNodeRef} style={style}>
      {editing ? (
        <div className="rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 p-4 space-y-3">
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
            {t("titleLabel")}
            <input ref={titleRef} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder={t("titlePlaceholder")} className={inputCls} />
          </label>
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
            {t("messageLabel")}
            <textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={280} rows={3} placeholder={t("messagePlaceholder")} className={inputCls} />
          </label>
          <fieldset className="text-xs font-medium text-gray-600 dark:text-gray-400">
            <legend>{t("toneLabel")}</legend>
            <div className="mt-1 flex gap-2">
              {(["theme", "alert"] as AnnouncementTone[]).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setTone(v)}
                  aria-pressed={tone === v}
                  className={`rounded-lg border px-3 py-1.5 text-xs transition-colors ${
                    tone === v ? "border-gray-900 dark:border-gray-100 text-gray-900 dark:text-gray-100" : "border-gray-200 dark:border-gray-700 text-gray-500"
                  }`}
                >
                  {v === "alert" && <span className="mr-1 inline-block h-2 w-2 rounded-full bg-amber-400" aria-hidden />}
                  {t(`tone_${v}`)}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
              {tLink("scheduleStart")}
              <input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} className={inputCls + " text-xs"} />
            </label>
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
              {tLink("scheduleEnd")}
              <input type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} className={inputCls + " text-xs"} />
            </label>
          </div>
          <p className="text-[11px] text-gray-400 dark:text-gray-500">{t("scheduleHint")}</p>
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
            <svg className={`w-3.5 h-3.5 shrink-0 ${display.tone === "alert" ? "text-amber-500" : "text-gray-400 dark:text-gray-600"}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
              <path d={ANNOUNCEMENT_ICON_PATH} />
            </svg>
            <span className="flex-1 min-w-0 truncate text-sm font-medium text-gray-900 dark:text-gray-100">{link.title}</span>
            {badge && <span className={`hidden sm:inline rounded-full px-2 py-0.5 text-[10px] font-medium ${badge.cls}`}>{badge.label}</span>}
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
          {display.message && <p className="pl-6 text-xs text-gray-500 dark:text-gray-400 line-clamp-2">{display.message}</p>}
          {!isPremium && <p className="pl-6 text-xs text-amber-700 dark:text-amber-400">{t("premiumOnly")}</p>}
        </div>
      )}
    </div>
  );
}
