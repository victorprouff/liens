"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState, useRef, useEffect } from "react";
import type { Link } from "@prisma/client";
import { useTranslations } from "next-intl";
import { SyncPanel } from "./SyncPanel";
import { parseSyncMarker } from "@/lib/sync/marker";
import { parseEventsData, eventsToday, upcomingEvents, EVENTS_ICON_PATH, EVENTS_LIMITS, type EventItem } from "@/lib/events";

type LinkWithClicks = Link & { _count: { clicks: number } };

interface Props {
  link: LinkWithClicks;
  isPremium: boolean;
  onDelete: (id: string) => void;
  onToggle: (id: string, enabled: boolean) => void;
  onUpdate: (id: string, data: { title?: string; metadata?: unknown }) => void;
}

const emptyEvent = (): EventItem => ({ date: "", time: "", title: "", place: "", url: "", soldOut: false });

export function SortableEvents({ link, isPremium, onDelete, onToggle, onUpdate }: Props) {
  const t = useTranslations("events");
  const tLink = useTranslations("link");
  const tSync = useTranslations("sync");
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: link.id });

  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(link.title);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [today] = useState(() => eventsToday());
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (editing) titleRef.current?.focus(); }, [editing]);

  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };
  const inputBase = "rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent dark:bg-gray-800 px-3 py-1.5 text-sm font-normal text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-600 focus:border-gray-900 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-gray-400";
  const inputCls = `block w-full ${inputBase}`;

  function openEditor() {
    const list = parseEventsData(link.metadata).events;
    setEvents(list.length ? list : [emptyEvent()]);
    setTitle(link.title);
    setError(null);
    setEditing(true);
  }

  const setEvent = (i: number, patch: Partial<EventItem>) => setEvents((list) => list.map((e, j) => (j === i ? { ...e, ...patch } : e)));

  async function handleSave() {
    if (!title.trim()) { setError(t("titleRequired")); return; }
    const incomplete = events.some((e) => (e.title.trim() || e.date) && !(e.title.trim() && e.date));
    if (incomplete) { setError(t("incomplete")); return; }
    const badUrl = events.some((e) => e.url.trim() && !/^https?:\/\/\S+\.\S+/.test(e.url.trim()));
    if (badUrl) { setError(t("badUrl")); return; }
    const sync = (link.metadata as { sync?: unknown } | null)?.sync;
    const metadata = { ...parseEventsData({ events }), ...(sync ? { sync } : {}) };
    setSaving(true);
    setError(null);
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

  const synced = !!parseSyncMarker(link.metadata);

  // The sync changed the block: show its new dates in the open editor too.
  function handleSyncChange(metadata: Record<string, unknown>) {
    onUpdate(link.id, { metadata });
    const list = parseEventsData(metadata).events;
    setEvents(list.length ? list : [emptyEvent()]);
  }

  const all = parseEventsData(link.metadata).events;
  const upcoming = upcomingEvents(all, today);
  const hasPast = events.some((e) => e.date && e.date < today);

  return (
    <div ref={setNodeRef} style={style}>
      {editing ? (
        <div className="rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 p-4 space-y-4">
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
            {t("titleLabel")}
            <input ref={titleRef} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder={t("titlePlaceholder")} className={`mt-1 ${inputCls}`} />
          </label>

          <SyncPanel linkId={link.id} type="events" metadata={link.metadata} isPremium={isPremium} onChange={handleSyncChange} />

          <fieldset disabled={synced} className={`space-y-2 ${synced ? "opacity-60" : ""}`}>
            {synced && <legend className="mb-2 text-[11px] text-gray-500 dark:text-gray-400">{tSync("lockedField")}</legend>}
            {events.map((ev, i) => {
              const past = !!ev.date && ev.date < today;
              return (
                <div key={i} className={`rounded-lg bg-gray-50 dark:bg-gray-800/50 p-2.5 space-y-2 ${past ? "opacity-60" : ""}`}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <input type="date" value={ev.date} onChange={(e) => setEvent(i, { date: e.target.value })} aria-label={t("date")} className={`w-40 ${inputBase}`} />
                    <input type="time" value={ev.time} onChange={(e) => setEvent(i, { time: e.target.value })} aria-label={t("time")} className={`w-28 ${inputBase}`} />
                    {past && <span className="rounded-full bg-gray-200 dark:bg-gray-700 px-2 py-0.5 text-[10px] text-gray-600 dark:text-gray-300">{t("past")}</span>}
                    <label className="ml-auto flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-400">
                      <input type="checkbox" checked={ev.soldOut} onChange={(e) => setEvent(i, { soldOut: e.target.checked })} className="h-3.5 w-3.5 accent-gray-900 dark:accent-gray-100" />
                      {t("soldOut")}
                    </label>
                    <button type="button" className="rounded p-1 text-gray-400 hover:text-red-500" onClick={() => setEvents((list) => list.filter((_, j) => j !== i))} aria-label={t("remove")}>✕</button>
                  </div>
                  <input value={ev.title} onChange={(e) => setEvent(i, { title: e.target.value })} maxLength={EVENTS_LIMITS.title} placeholder={t("eventTitle")} aria-label={t("eventTitle")} className={inputCls} />
                  <div className="flex gap-1.5">
                    <input value={ev.place} onChange={(e) => setEvent(i, { place: e.target.value })} maxLength={EVENTS_LIMITS.place} placeholder={t("place")} aria-label={t("place")} className={`min-w-0 flex-1 ${inputBase}`} />
                    <input type="url" value={ev.url} onChange={(e) => setEvent(i, { url: e.target.value })} maxLength={EVENTS_LIMITS.url} placeholder={t("url")} aria-label={t("url")} className={`min-w-0 flex-1 ${inputBase}`} />
                  </div>
                </div>
              );
            })}
          </fieldset>

          {!synced && <div className="flex flex-wrap gap-3">
            {events.length < EVENTS_LIMITS.events && (
              <button type="button" onClick={() => setEvents((list) => [...list, emptyEvent()])} className="text-xs font-medium text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100">
                + {t("add")}
              </button>
            )}
            {hasPast && (
              <button type="button" onClick={() => setEvents((list) => list.filter((e) => !e.date || e.date >= today))} className="text-xs text-gray-500 hover:text-red-500">
                {t("removePast")}
              </button>
            )}
          </div>}
          <p className="text-[11px] text-gray-400 dark:text-gray-500">{t("hint")}</p>

          {error && <p className="text-xs text-red-500">{error}</p>}
          <div className="flex gap-2 pt-1">
            <button onClick={handleSave} disabled={saving} className="rounded-lg bg-gray-900 dark:bg-gray-100 px-3 py-1.5 text-xs font-medium text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-white disabled:opacity-50 transition-colors">
              {saving ? t("saving") : t("save")}
            </button>
            <button onClick={() => setEditing(false)} className="rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-1.5 text-xs text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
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
              <path d={EVENTS_ICON_PATH} />
            </svg>
            <span className="flex-1 min-w-0 truncate text-sm font-medium text-gray-900 dark:text-gray-100">{link.title}</span>
            {synced && <span className="rounded-full bg-emerald-100 dark:bg-emerald-900/40 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">⟳ {tSync("badge")}</span>}
            <span className="hidden sm:inline text-xs text-gray-400 dark:text-gray-600">{tLink("clicks", { count: link._count.clicks })}</span>
            {isPremium && (
              <button onClick={openEditor} className="text-gray-300 dark:text-gray-700 hover:text-gray-600 dark:hover:text-gray-400 transition-colors" aria-label={tLink("edit")}>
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
          <p className="pl-6 text-xs text-gray-500 dark:text-gray-400">
            {upcoming.length === 0 ? t("noUpcoming") : t("summary", { count: upcoming.length, date: upcoming[0].date.split("-").reverse().join("/") })}
          </p>
          {!isPremium && <p className="pl-6 text-xs text-amber-700 dark:text-amber-400">{t("premiumOnly")}</p>}
        </div>
      )}
    </div>
  );
}
