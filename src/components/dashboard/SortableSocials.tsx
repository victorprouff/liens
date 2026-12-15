"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState, useRef, useEffect } from "react";
import type { Link } from "@prisma/client";
import { SOCIAL_NETWORKS, parseSocialsData, getFilledNetworks } from "@/lib/socials";
import { useTranslations } from "next-intl";

type LinkWithClicks = Link & { _count: { clicks: number } };

interface Props {
  link: LinkWithClicks;
  onDelete: (id: string) => void;
  onToggle: (id: string, enabled: boolean) => void;
  onUpdate: (id: string, data: { title?: string; metadata?: unknown }) => void;
}

function SocialIcon({ path, size = 14 }: { path: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d={path} />
    </svg>
  );
}

function readMonochrome(metadata: unknown): boolean {
  return (metadata as { monochrome?: boolean } | null)?.monochrome ?? false;
}

export function SortableSocials({ link, onDelete, onToggle, onUpdate }: Props) {
  const t = useTranslations("socials");
  const tLink = useTranslations("link");
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: link.id });

  const [editing, setEditing] = useState(false);
  const [socials, setSocials] = useState(parseSocialsData(link.metadata));
  const [monochrome, setMonochrome] = useState(() => readMonochrome(link.metadata));
  const [saving, setSaving] = useState(false);
  const firstRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (editing) firstRef.current?.focus(); }, [editing]);

  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };

  function handleCancel() {
    setSocials(parseSocialsData(link.metadata));
    setMonochrome(readMonochrome(link.metadata));
    setEditing(false);
  }

  async function handleSave() {
    setSaving(true);
    const cleaned = Object.fromEntries(Object.entries(socials).filter(([, v]) => v));
    const res = await fetch(`/api/links/${link.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ metadata: { socials: cleaned, monochrome } }),
    });
    if (res.ok) {
      // The server completes the addresses (https://…) and drops the unusable ones.
      const saved = (await res.json()) as { metadata: unknown };
      onUpdate(link.id, { metadata: saved.metadata });
      setSocials(parseSocialsData(saved.metadata));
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

  const filled = getFilledNetworks(parseSocialsData(link.metadata));
  const displayMono = readMonochrome(link.metadata);

  return (
    <div ref={setNodeRef} style={style}>
      {editing ? (
        <div className="rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 p-4 space-y-4">
          <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{t("title")}</p>
          <div className="space-y-2">
            {SOCIAL_NETWORKS.map((network, i) => (
              <label key={network.id} className="flex items-center gap-3">
                <span
                  className="w-7 h-7 rounded-full shrink-0 flex items-center justify-center"
                  style={monochrome
                    ? { backgroundColor: "rgba(0,0,0,0.08)", color: "#374151" }
                    : { backgroundColor: network.color, color: network.lightIcon ? "#000" : "#fff" }}
                >
                  <SocialIcon path={network.icon} size={14} />
                </span>
                <span className="text-xs font-medium text-gray-600 dark:text-gray-400 w-20 shrink-0">{network.name}</span>
                <input
                  ref={i === 0 ? firstRef : undefined}
                  type="url"
                  value={socials[network.id] ?? ""}
                  onChange={(e) => setSocials((prev) => ({ ...prev, [network.id]: e.target.value }))}
                  placeholder={network.placeholder}
                  className="flex-1 rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent dark:bg-gray-800 px-3 py-1.5 text-xs text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-600 focus:border-gray-900 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-gray-400"
                />
              </label>
            ))}
          </div>

          <label className="flex items-center gap-2 cursor-pointer pt-1 border-t border-gray-100 dark:border-gray-800">
            <input
              type="checkbox"
              checked={monochrome}
              onChange={(e) => setMonochrome(e.target.checked)}
              className="rounded accent-gray-900 dark:accent-gray-100"
            />
            <span className="text-xs text-gray-600 dark:text-gray-400">{t("monochrome")}</span>
          </label>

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
        <div className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 px-4 py-3 space-y-2.5">
          <div className="flex items-center gap-3">
            <button suppressHydrationWarning {...attributes} {...listeners} className="cursor-grab text-gray-300 dark:text-gray-700 hover:text-gray-500 dark:hover:text-gray-400 touch-none" aria-label={tLink("reorder")}>
              ⠿
            </button>
            <span className="flex-1 text-sm font-medium text-gray-900 dark:text-gray-100">{t("title")}</span>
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

          {filled.length > 0 ? (
            <div className="pl-6 flex flex-wrap gap-1.5">
              {filled.map((n) => (
                displayMono ? (
                  <span key={n.id} title={n.name} className="w-6 h-6 flex items-center justify-center text-gray-400 dark:text-gray-600">
                    <SocialIcon path={n.icon} size={14} />
                  </span>
                ) : (
                  <span
                    key={n.id}
                    title={n.name}
                    className="w-6 h-6 rounded-full flex items-center justify-center"
                    style={{ backgroundColor: n.color, color: n.lightIcon ? "#000" : "#fff" }}
                  >
                    <SocialIcon path={n.icon} size={12} />
                  </span>
                )
              ))}
            </div>
          ) : (
            <p className="pl-6 text-xs text-gray-300 dark:text-gray-700 italic">{t("noNetworks")}</p>
          )}
        </div>
      )}
    </div>
  );
}
