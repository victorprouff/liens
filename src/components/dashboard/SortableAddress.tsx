"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState, useRef, useEffect } from "react";
import type { Link } from "@prisma/client";
import { parseAddressData, formatAddressLine, type AddressData } from "@/lib/address";
import { useTranslations } from "next-intl";

type LinkWithClicks = Link & { _count: { clicks: number } };

interface Props {
  link: LinkWithClicks;
  onDelete: (id: string) => void;
  onToggle: (id: string, enabled: boolean) => void;
  onUpdate: (id: string, data: { title?: string; metadata?: unknown }) => void;
}

export function SortableAddress({ link, onDelete, onToggle, onUpdate }: Props) {
  const t = useTranslations("address");
  const tLink = useTranslations("link");
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: link.id });

  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(link.title);
  const [address, setAddress] = useState<AddressData>(parseAddressData(link.metadata));
  const [saving, setSaving] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (editing) titleRef.current?.focus(); }, [editing]);

  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };

  const fields: { key: keyof AddressData; label: string; placeholder: string; required?: boolean }[] = [
    { key: "line1",      label: t("fields.line1"),      placeholder: t("placeholders.line1"),  required: true },
    { key: "line2",      label: t("fields.line2"),      placeholder: t("placeholders.line2") },
    { key: "postalCode", label: t("fields.postalCode"), placeholder: t("placeholders.postalCode"), required: true },
    { key: "city",       label: t("fields.city"),       placeholder: t("placeholders.city"),   required: true },
    { key: "country",    label: t("fields.country"),    placeholder: t("placeholders.country") },
    { key: "phone",      label: t("fields.phone"),      placeholder: t("placeholders.phone") },
  ];

  function setField(key: keyof AddressData, value: string) {
    setAddress((prev) => ({ ...prev, [key]: value }));
  }

  function handleCancel() {
    setTitle(link.title);
    setAddress(parseAddressData(link.metadata));
    setEditing(false);
  }

  async function handleSave() {
    setSaving(true);
    const res = await fetch(`/api/links/${link.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, metadata: { address } }),
    });
    if (res.ok) {
      onUpdate(link.id, { title, metadata: { address } });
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

  const displayAddress = parseAddressData(link.metadata);
  const summary = formatAddressLine(displayAddress);

  const inputCls = "mt-0.5 block w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent dark:bg-gray-800 px-3 py-1.5 text-sm font-normal text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-600 focus:border-gray-900 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-gray-400";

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

          <div className="grid grid-cols-2 gap-3">
            {fields.map(({ key, label, placeholder }) => (
              <label
                key={key}
                className={`block text-xs font-medium text-gray-600 dark:text-gray-400 ${key === "line1" || key === "line2" ? "col-span-2" : ""}`}
              >
                {label}
                <input
                  type={key === "phone" ? "tel" : "text"}
                  value={address[key]}
                  onChange={(e) => setField(key, e.target.value)}
                  placeholder={placeholder}
                  className={inputCls}
                />
              </label>
            ))}
          </div>

          <div className="flex gap-2 pt-1">
            <button
              onClick={handleSave}
              disabled={saving || !address.line1 || !address.city || !address.postalCode}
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
            <svg className="w-3.5 h-3.5 text-gray-400 dark:text-gray-600 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/><circle cx="12" cy="9" r="2.5"/>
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

          <div className="pl-6 text-xs text-gray-500 dark:text-gray-400 space-y-0.5">
            {summary ? (
              <>
                <p>{displayAddress.line1}{displayAddress.line2 ? `, ${displayAddress.line2}` : ""}</p>
                <p>{[displayAddress.postalCode, displayAddress.city].filter(Boolean).join(" ")}{displayAddress.country ? ` · ${displayAddress.country}` : ""}</p>
                {displayAddress.phone && <p className="text-gray-400 dark:text-gray-600">{displayAddress.phone}</p>}
              </>
            ) : (
              <p className="text-gray-300 dark:text-gray-700 italic">{t("noAddress")}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
