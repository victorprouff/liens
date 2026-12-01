"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState, useRef, useEffect } from "react";
import type { Link } from "@prisma/client";
import { parseHoursData, parseHoursTimezone, parseClosures, formatSlots, isOvernight, type Closure, type DayHours, type TimeSlot } from "@/lib/hours";
import { useTranslations } from "next-intl";
import { SyncPanel } from "./SyncPanel";
import { parseSyncMarker } from "@/lib/sync/marker";
import NextLink from "next/link";

type LinkWithClicks = Link & { _count: { clicks: number } };

/** Time zones offered in the picker (all of them where the browser can list them). */
function timeZones(current: string): string[] {
  let all: string[] = [];
  try {
    all = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("timeZone") ?? [];
  } catch {}
  if (all.length === 0) all = ["Europe/Paris", "Europe/Brussels", "Europe/Zurich", "Europe/Luxembourg", "America/Montreal", "Indian/Reunion", "America/Martinique", "America/Guadeloupe", "Pacific/Tahiti", "Africa/Casablanca", "Africa/Dakar"];
  return all.includes(current) ? all : [current, ...all];
}

interface Props {
  link: LinkWithClicks;
  isPremium?: boolean;
  onDelete: (id: string) => void;
  onToggle: (id: string, enabled: boolean) => void;
  onUpdate: (id: string, data: { title?: string; metadata?: unknown }) => void;
}

export function SortableHours({ link, isPremium = false, onDelete, onToggle, onUpdate }: Props) {
  const t = useTranslations("hours");
  const tLink = useTranslations("link");
  const tSync = useTranslations("sync");
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: link.id });

  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(link.title);
  const [hours, setHours] = useState<DayHours[]>(parseHoursData(link.metadata));
  const [timezone, setTimezone] = useState(parseHoursTimezone(link.metadata));
  const [closures, setClosures] = useState<Closure[]>(parseClosures(link.metadata));
  const [saving, setSaving] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  const dayShort = t.raw("days.short") as string[];
  const synced = !!parseSyncMarker(link.metadata);

  useEffect(() => { if (editing) titleRef.current?.focus(); }, [editing]);

  // Back from Google's consent page: reopen this block's editor.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("block") !== link.id) return;
    const timer = setTimeout(() => setEditing(true), 0);
    return () => clearTimeout(timer);
  }, [link.id]);

  function handleSyncChange(metadata: Record<string, unknown>) {
    onUpdate(link.id, { metadata });
    setHours(parseHoursData(metadata));
    setClosures(parseClosures(metadata));
  }

  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };

  function setDay(index: number, patch: Partial<DayHours>) {
    setHours((prev) => prev.map((d, i) => (i === index ? { ...d, ...patch } : d)));
  }

  function setSlot(dayIdx: number, slotIdx: number, patch: Partial<TimeSlot>) {
    setHours((prev) =>
      prev.map((d, i) =>
        i === dayIdx
          ? { ...d, slots: d.slots.map((s, si) => (si === slotIdx ? { ...s, ...patch } : s)) }
          : d
      )
    );
  }

  function addSlot(dayIdx: number) {
    setHours((prev) =>
      prev.map((d, i) => {
        if (i !== dayIdx) return d;
        const last = d.slots[d.slots.length - 1];
        return { ...d, slots: [...d.slots, { open: last?.close ?? "09:00", close: "18:00" }] };
      })
    );
  }

  function removeSlot(dayIdx: number, slotIdx: number) {
    setHours((prev) =>
      prev.map((d, i) =>
        i === dayIdx && d.slots.length > 1
          ? { ...d, slots: d.slots.filter((_, si) => si !== slotIdx) }
          : d
      )
    );
  }

  function handleCancel() {
    setTitle(link.title);
    setHours(parseHoursData(link.metadata));
    setTimezone(parseHoursTimezone(link.metadata));
    setClosures(parseClosures(link.metadata));
    setEditing(false);
  }

  // A closing time before the opening time means the slot ends the next day (19:00–01:00).
  function isSlotValid(slot: TimeSlot): boolean {
    return !!slot.open && !!slot.close && slot.open !== slot.close;
  }

  function isClosureValid(c: Closure): boolean {
    return !!c.from && !!c.to && c.from <= c.to;
  }

  function hasErrors(): boolean {
    return hours.some((d) => !d.closed && d.slots.some((s) => !isSlotValid(s))) || closures.some((c) => !isClosureValid(c));
  }

  function setClosure(index: number, patch: Partial<Closure>) {
    setClosures((prev) => prev.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  }

  function addClosure() {
    const today = new Date().toISOString().slice(0, 10);
    setClosures((prev) => [...prev, { from: today, to: today, label: "" }]);
  }

  async function handleSave() {
    setSaving(true);
    const sync = (link.metadata as { sync?: unknown } | null)?.sync;
    const res = await fetch(`/api/links/${link.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, metadata: { hours, timezone, closures } }),
    });
    if (res.ok) {
      onUpdate(link.id, { title, metadata: { hours, timezone, closures, ...(sync ? { sync } : {}) } });
      setEditing(false);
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

  const displayHours = parseHoursData(link.metadata);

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
            className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent dark:bg-gray-800 px-3 py-1.5 text-sm font-medium text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-600 focus:border-gray-900 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-gray-400"
          />

          <SyncPanel linkId={link.id} type="hours" metadata={link.metadata} isPremium={isPremium} onChange={handleSyncChange} />

          <fieldset disabled={synced} className={`space-y-3 ${synced ? "opacity-60" : ""}`}>
            {synced && <legend className="mb-2 text-[11px] text-gray-500 dark:text-gray-400">{tSync("lockedField")}</legend>}
            {hours.map((day, i) => (
              <div key={i} className="space-y-1.5">
                <label className="flex items-center gap-2 cursor-pointer">
                  <span className="w-8 text-xs font-semibold text-gray-600 dark:text-gray-400">{dayShort[i]}</span>
                  <input
                    type="checkbox"
                    checked={!day.closed}
                    onChange={(e) => setDay(i, { closed: !e.target.checked })}
                    className="rounded accent-gray-900 dark:accent-gray-100"
                  />
                  <span className="text-xs text-gray-600 dark:text-gray-400">{t("open")}</span>
                </label>

                {!day.closed && (
                  <div className="ml-10 space-y-1">
                    {day.slots.map((slot, si) => {
                      const invalid = !isSlotValid(slot);
                      const inputCls = `rounded border px-1.5 py-0.5 text-xs bg-transparent dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-1 ${
                        invalid
                          ? "border-red-400 focus:ring-red-400"
                          : "border-gray-300 dark:border-gray-700 focus:ring-gray-900 dark:focus:ring-gray-400"
                      }`;
                      return (
                        <div key={si} className="flex items-center gap-1.5">
                          <input
                            type="time"
                            value={slot.open}
                            onChange={(e) => setSlot(i, si, { open: e.target.value })}
                            className={inputCls}
                          />
                          <span className={`text-xs ${invalid ? "text-red-400" : "text-gray-400 dark:text-gray-600"}`}>–</span>
                          <input
                            type="time"
                            value={slot.close}
                            onChange={(e) => setSlot(i, si, { close: e.target.value })}
                            className={inputCls}
                          />
                          {!invalid && isOvernight(slot) && (
                            <span className="text-[11px] text-gray-400 dark:text-gray-500">{t("nextDay")}</span>
                          )}
                          {day.slots.length > 1 && (
                            <button
                              onClick={() => removeSlot(i, si)}
                              className="text-gray-300 dark:text-gray-700 hover:text-red-500 text-xs transition-colors ml-0.5"
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      );
                    })}
                    {day.slots.length < 3 && (
                      <button
                        onClick={() => addSlot(i)}
                        className="text-xs text-gray-400 dark:text-gray-600 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
                      >
                        {t("addSlot")}
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </fieldset>

          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
            {t("timezone")}
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent dark:bg-gray-800 px-2 py-1.5 text-sm font-normal text-gray-900 dark:text-gray-100"
            >
              {timeZones(timezone).map((tz) => (
                <option key={tz} value={tz}>{tz.replace(/_/g, " ")}</option>
              ))}
            </select>
            <span className="mt-1 block font-normal text-[11px] text-gray-400 dark:text-gray-500">{t("timezoneHint")}</span>
          </label>

          <fieldset disabled={synced} className={`space-y-2 border-t border-gray-100 dark:border-gray-800 pt-3 ${synced ? "opacity-60" : ""}`}>
            <p className="text-xs font-medium text-gray-600 dark:text-gray-400">
              {t("closuresTitle")}{" "}
              <span className="ml-1 rounded-full bg-amber-100 dark:bg-amber-900/40 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">Premium</span>
            </p>
            {isPremium ? (
              <>
                {closures.map((c, ci) => (
                  <div key={ci} className="flex flex-wrap items-center gap-1.5">
                    <input
                      type="date"
                      value={c.from}
                      aria-label={t("closureFrom")}
                      onChange={(e) => setClosure(ci, { from: e.target.value, to: c.to < e.target.value ? e.target.value : c.to })}
                      className="rounded border border-gray-300 dark:border-gray-700 px-1.5 py-0.5 text-xs bg-transparent dark:bg-gray-800 text-gray-900 dark:text-gray-100"
                    />
                    <span className="text-xs text-gray-400">→</span>
                    <input
                      type="date"
                      value={c.to}
                      min={c.from}
                      aria-label={t("closureTo")}
                      onChange={(e) => setClosure(ci, { to: e.target.value })}
                      className={`rounded border px-1.5 py-0.5 text-xs bg-transparent dark:bg-gray-800 text-gray-900 dark:text-gray-100 ${isClosureValid(c) ? "border-gray-300 dark:border-gray-700" : "border-red-400"}`}
                    />
                    <input
                      value={c.label}
                      maxLength={80}
                      placeholder={t("closureLabelPlaceholder")}
                      onChange={(e) => setClosure(ci, { label: e.target.value })}
                      className="flex-1 min-w-[8rem] rounded border border-gray-300 dark:border-gray-700 px-1.5 py-0.5 text-xs bg-transparent dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400"
                    />
                    <button
                      onClick={() => setClosures((prev) => prev.filter((_, i) => i !== ci))}
                      className="text-gray-300 dark:text-gray-700 hover:text-red-500 text-xs transition-colors"
                      aria-label={t("closureRemove")}
                    >
                      ✕
                    </button>
                  </div>
                ))}
                {closures.length < 10 && (
                  <button onClick={addClosure} className="text-xs text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 transition-colors">
                    {t("closureAdd")}
                  </button>
                )}
                <p className="text-[11px] text-gray-400 dark:text-gray-500">{t("closuresHint")}</p>
              </>
            ) : (
              <NextLink href="/premium" className="block text-xs text-gray-500 dark:text-gray-400 hover:text-amber-600">{t("closuresLocked")}</NextLink>
            )}
          </fieldset>

          <div className="flex gap-2 pt-1">
            <button
              onClick={handleSave}
              disabled={saving || hasErrors()}
              title={hasErrors() ? t("invalidSlots") : undefined}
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
        <div className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 px-4 py-3 space-y-2">
          <div className="flex items-center gap-3">
            <button
              suppressHydrationWarning
              {...attributes}
              {...listeners}
              className="cursor-grab text-gray-300 dark:text-gray-700 hover:text-gray-500 dark:hover:text-gray-400 touch-none"
              aria-label={tLink("reorder")}
            >
              ⠿
            </button>
            <svg className="w-3.5 h-3.5 text-gray-400 dark:text-gray-600" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" />
            </svg>
            <span className="flex-1 text-sm font-medium text-gray-900 dark:text-gray-100">{link.title || t("defaultTitle")}</span>
            {synced && <span className="rounded-full bg-emerald-100 dark:bg-emerald-900/40 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">⟳ {tSync("badge")}</span>}
            <button
              onClick={() => setEditing(true)}
              className="text-gray-300 dark:text-gray-700 hover:text-gray-600 dark:hover:text-gray-400 transition-colors"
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
              className="text-gray-300 dark:text-gray-700 hover:text-red-500 transition-colors"
              aria-label={tLink("delete")}
            >
              ✕
            </button>
          </div>

          <div className="grid grid-cols-[2.5rem_1fr] gap-x-2 gap-y-0.5 text-xs pl-6">
            {displayHours.map((day, i) => (
              <div key={i} className="contents">
                <span className="text-gray-400 dark:text-gray-600 font-medium">{dayShort[i]}</span>
                <span className={day.closed ? "text-gray-300 dark:text-gray-700" : "text-gray-700 dark:text-gray-300"}>
                  {formatSlots(day)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
