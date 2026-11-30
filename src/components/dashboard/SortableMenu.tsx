"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState, useRef, useEffect } from "react";
import type { Link } from "@prisma/client";
import { useTranslations } from "next-intl";
import {
  parseMenuData, MENU_ICON_PATH, MENU_PHOTO_ICON_PATH, MENU_LIMITS, MENU_TAGS, MENU_TAG_EMOJI,
  type MenuData, type MenuItem, type MenuSection, type MenuTag,
} from "@/lib/menu";

type LinkWithClicks = Link & { _count: { clicks: number } };

interface Props {
  link: LinkWithClicks;
  isPremium: boolean;
  onDelete: (id: string) => void;
  onToggle: (id: string, enabled: boolean) => void;
  onUpdate: (id: string, data: { title?: string; metadata?: unknown }) => void;
}

const emptyItem = (): MenuItem => ({ name: "", description: "", price: "", tags: [], photo: "" });

function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [x] = next.splice(from, 1);
  next.splice(to, 0, x);
  return next;
}

export function SortableMenu({ link, isPremium, onDelete, onToggle, onUpdate }: Props) {
  const t = useTranslations("menu");
  const tLink = useTranslations("link");
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: link.id });

  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(link.title);
  const [data, setData] = useState<MenuData>(() => parseMenuData(link.metadata));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (editing) titleRef.current?.focus(); }, [editing]);

  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };
  const inputBase = "rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent dark:bg-gray-800 px-3 py-1.5 text-sm font-normal text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-600 focus:border-gray-900 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-gray-400";
  const inputCls = `block w-full ${inputBase}`;
  const iconBtn = "rounded p-1 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 disabled:opacity-30 disabled:hover:text-gray-400";

  function openEditor() {
    const d = parseMenuData(link.metadata);
    setData(d.sections.length ? d : { ...d, sections: [{ title: "", items: [emptyItem()] }] });
    setTitle(link.title);
    setError(null);
    setEditing(true);
  }

  const setSections = (fn: (s: MenuSection[]) => MenuSection[]) => setData((d) => ({ ...d, sections: fn(d.sections) }));
  const setSection = (si: number, patch: Partial<MenuSection>) => setSections((s) => s.map((x, i) => (i === si ? { ...x, ...patch } : x)));
  const setItem = (si: number, ii: number, patch: Partial<MenuItem>) =>
    setSections((s) => s.map((x, i) => (i === si ? { ...x, items: x.items.map((it, j) => (j === ii ? { ...it, ...patch } : it)) } : x)));
  const toggleTag = (si: number, ii: number, tag: MenuTag) =>
    setSections((s) => s.map((x, i) => i !== si ? x : {
      ...x,
      items: x.items.map((it, j) => j !== ii ? it : { ...it, tags: it.tags.includes(tag) ? it.tags.filter((g) => g !== tag) : [...it.tags, tag] }),
    }));

  async function uploadPhoto(si: number, ii: number, file: File) {
    const key = `${si}-${ii}`;
    setUploading(key);
    setError(null);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("linkId", link.id);
    const res = await fetch("/api/upload/menu-photo", { method: "POST", body: fd }).catch(() => null);
    const json = res?.ok ? ((await res.json()) as { url?: string }) : null;
    if (json?.url) setItem(si, ii, { photo: json.url });
    else setError(res?.status === 400 ? t("photoFormatError") : t("photoError"));
    setUploading(null);
  }

  async function handleSave() {
    if (!title.trim()) { setError(t("titleRequired")); return; }
    const metadata = parseMenuData(data);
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

  const summary = parseMenuData(link.metadata);
  const itemCount = summary.sections.reduce((n, s) => n + s.items.length, 0);

  return (
    <div ref={setNodeRef} style={style}>
      {editing ? (
        <div className="rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 p-4 space-y-4">
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
            {t("titleLabel")}
            <input ref={titleRef} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder={t("titlePlaceholder")} className={`mt-1 ${inputCls}`} />
          </label>

          {data.sections.map((section, si) => (
            <div key={si} className="rounded-lg border border-gray-200 dark:border-gray-800 p-3 space-y-3">
              <div className="flex items-center gap-1">
                <input
                  value={section.title}
                  onChange={(e) => setSection(si, { title: e.target.value })}
                  maxLength={MENU_LIMITS.sectionTitle}
                  placeholder={t("sectionPlaceholder")}
                  aria-label={t("sectionLabel")}
                  className={`min-w-0 flex-1 font-medium ${inputBase}`}
                />
                <button type="button" className={iconBtn} disabled={si === 0} onClick={() => setSections((s) => move(s, si, si - 1))} aria-label={t("moveUp")}>↑</button>
                <button type="button" className={iconBtn} disabled={si === data.sections.length - 1} onClick={() => setSections((s) => move(s, si, si + 1))} aria-label={t("moveDown")}>↓</button>
                <button type="button" className={`${iconBtn} hover:text-red-500`} onClick={() => setSections((s) => s.filter((_, i) => i !== si))} aria-label={t("removeSection")}>✕</button>
              </div>

              {section.items.map((item, ii) => (
                <div key={ii} className="rounded-lg bg-gray-50 dark:bg-gray-800/50 p-2.5 space-y-2">
                  <div className="flex items-center gap-1">
                    <input value={item.name} onChange={(e) => setItem(si, ii, { name: e.target.value })} maxLength={MENU_LIMITS.name} placeholder={t("itemName")} aria-label={t("itemName")} className={`min-w-0 flex-1 ${inputBase}`} />
                    <input value={item.price} onChange={(e) => setItem(si, ii, { price: e.target.value })} maxLength={MENU_LIMITS.price} placeholder={t("itemPrice")} aria-label={t("itemPrice")} className={`w-24 shrink-0 ${inputBase}`} />
                    <button type="button" className={iconBtn} disabled={ii === 0} onClick={() => setSection(si, { items: move(section.items, ii, ii - 1) })} aria-label={t("moveUp")}>↑</button>
                    <button type="button" className={iconBtn} disabled={ii === section.items.length - 1} onClick={() => setSection(si, { items: move(section.items, ii, ii + 1) })} aria-label={t("moveDown")}>↓</button>
                    <button type="button" className={`${iconBtn} hover:text-red-500`} onClick={() => setSection(si, { items: section.items.filter((_, j) => j !== ii) })} aria-label={t("removeItem")}>✕</button>
                  </div>
                  <textarea value={item.description} onChange={(e) => setItem(si, ii, { description: e.target.value })} maxLength={MENU_LIMITS.description} rows={1} placeholder={t("itemDescription")} aria-label={t("itemDescription")} className={`${inputCls} text-xs resize-y`} />
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.photo ? (
                      <span className="mr-1 inline-flex items-center gap-1">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={item.photo} alt="" className="h-8 w-8 rounded object-cover" />
                        <button type="button" className={`${iconBtn} hover:text-red-500`} onClick={() => setItem(si, ii, { photo: "" })} aria-label={t("removePhoto")}>✕</button>
                      </span>
                    ) : (
                      <label className={`mr-1 inline-flex cursor-pointer items-center gap-1 rounded-full border border-gray-200 dark:border-gray-700 px-2 py-0.5 text-[11px] text-gray-500 hover:border-gray-400 ${uploading ? "pointer-events-none opacity-50" : ""}`}>
                        <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden>
                          <path d={MENU_PHOTO_ICON_PATH} />
                        </svg>
                        {uploading === `${si}-${ii}` ? t("photoUploading") : t("addPhoto")}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif"
                          className="sr-only"
                          disabled={!!uploading}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = "";
                            if (f) uploadPhoto(si, ii, f);
                          }}
                        />
                      </label>
                    )}
                    {MENU_TAGS.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTag(si, ii, tag)}
                        aria-pressed={item.tags.includes(tag)}
                        className={`rounded-full border px-2 py-0.5 text-[11px] transition-colors ${
                          item.tags.includes(tag) ? "border-gray-900 dark:border-gray-100 text-gray-900 dark:text-gray-100" : "border-gray-200 dark:border-gray-700 text-gray-500"
                        }`}
                      >
                        {MENU_TAG_EMOJI[tag]} {t(`tag_${tag}`)}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              {section.items.length < MENU_LIMITS.itemsPerSection && (
                <button type="button" onClick={() => setSection(si, { items: [...section.items, emptyItem()] })} className="text-xs font-medium text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100">
                  + {t("addItem")}
                </button>
              )}
            </div>
          ))}

          {data.sections.length < MENU_LIMITS.sections && (
            <button type="button" onClick={() => setSections((s) => [...s, { title: "", items: [emptyItem()] }])} className="w-full rounded-lg border border-dashed border-gray-300 dark:border-gray-700 py-2 text-xs font-medium text-gray-600 dark:text-gray-400 hover:border-gray-400">
              + {t("addSection")}
            </button>
          )}

          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
            {t("noteLabel")}
            <textarea value={data.note} onChange={(e) => setData((d) => ({ ...d, note: e.target.value }))} maxLength={MENU_LIMITS.note} rows={2} placeholder={t("notePlaceholder")} className={`mt-1 ${inputCls} text-xs`} />
          </label>
          <p className="text-[11px] text-gray-400 dark:text-gray-500">{t("priceHint")}</p>

          {error && <p className="text-xs text-red-500">{error}</p>}
          <div className="flex gap-2 pt-1">
            <button onClick={handleSave} disabled={saving || !!uploading} className="rounded-lg bg-gray-900 dark:bg-gray-100 px-3 py-1.5 text-xs font-medium text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-white disabled:opacity-50 transition-colors">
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
              <path d={MENU_ICON_PATH} />
            </svg>
            <span className="flex-1 min-w-0 truncate text-sm font-medium text-gray-900 dark:text-gray-100">{link.title}</span>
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
            {itemCount === 0 ? t("empty") : t("summary", { sections: summary.sections.length, items: itemCount })}
          </p>
          {!isPremium && <p className="pl-6 text-xs text-amber-700 dark:text-amber-400">{t("premiumOnly")}</p>}
        </div>
      )}
    </div>
  );
}
