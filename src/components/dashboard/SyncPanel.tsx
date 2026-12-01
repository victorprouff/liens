"use client";

import { useEffect, useState } from "react";
import NextLink from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { parseSyncMarker, type SyncProvider } from "@/lib/sync/marker";

/**
 * "Update automatically" box at the top of an Events or Opening hours block
 * editor. One button per service, no jargon: paste a link or click
 * "Connect my Google listing", and the block keeps itself up to date.
 */

interface Props {
  linkId: string;
  type: "events" | "hours";
  metadata: unknown;
  isPremium: boolean;
  onChange: (metadata: Record<string, unknown>) => void;
}

interface Status {
  available: Record<SyncProvider, boolean>;
  locations?: { name: string; title: string; address: string }[];
  source: { error: string | null; status: string } | null;
}

function useRelative() {
  const locale = useLocale();
  return (iso: string) => {
    const diff = (Date.parse(iso) - Date.now()) / 1000;
    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
    const abs = Math.abs(diff);
    if (abs < 60) return rtf.format(0, "second");
    if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
    if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
    return rtf.format(Math.round(diff / 86400), "day");
  };
}

export function SyncPanel({ linkId, type, metadata, isPremium, onChange }: Props) {
  const t = useTranslations("sync");
  const relative = useRelative();
  const marker = parseSyncMarker(metadata);
  const [status, setStatus] = useState<Status | null>(null);
  const [open, setOpen] = useState(false);
  const [provider, setProvider] = useState<SyncProvider>(type === "hours" ? "google" : "ical");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Back from Google's consent page (the panel only renders in the browser, inside an open editor).
  const [notice, setNotice] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    const s = params.get("block") === linkId ? params.get("sync") : null;
    return s && s !== "connected" && s !== "choose" ? s : null;
  });

  useEffect(() => {
    if (!isPremium) return;
    fetch(`/api/sync/${linkId}`).then((r) => (r.ok ? r.json() : null)).then((s: Status | null) => s && setStatus(s)).catch(() => {});
  }, [linkId, isPremium, marker?.choose]);

  const inputCls = "block w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent dark:bg-gray-800 px-3 py-1.5 text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-600 focus:border-gray-900 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-gray-400";
  const btn = "rounded-lg bg-gray-900 dark:bg-gray-100 px-3 py-1.5 text-xs font-medium text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-white disabled:opacity-50 transition-colors";
  const btnGhost = "rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-1.5 text-xs text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50 transition-colors";

  async function call(method: "POST" | "DELETE", body?: object) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/sync/${linkId}`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      const json = await res.json().catch(() => ({}));
      if (json.metadata) onChange(json.metadata);
      if (!res.ok || json.ok === false) setError(json.error ?? "unreachable");
      else if (method === "POST") setOpen(false);
      return json;
    } catch {
      setError("unreachable");
    } finally {
      setBusy(false);
    }
  }

  const errorText = (code: string) => (t.has(`errors.${code}`) ? t(`errors.${code}`) : t("errors.unreachable"));

  if (!isPremium) {
    return (
      <NextLink href="/premium" className="flex items-center gap-2 rounded-lg bg-amber-50 dark:bg-amber-900/20 px-3 py-2 text-xs text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/30">
        <span aria-hidden>⟳</span>
        <span className="flex-1">{t(type === "hours" ? "lockedHours" : "lockedEvents")}</span>
        <span className="rounded-full bg-amber-100 dark:bg-amber-900/40 px-1.5 py-0.5 text-[10px] font-semibold">Premium</span>
      </NextLink>
    );
  }

  // ── Synced ────────────────────────────────────────────────────────────────
  if (marker) {
    const err = marker.error ?? (status?.source?.error && status.source.status !== "ok" ? status.source.error : null);
    return (
      <div className={`rounded-lg px-3 py-2.5 space-y-2 text-xs ${err ? "bg-red-50 dark:bg-red-900/20" : "bg-emerald-50 dark:bg-emerald-900/20"}`}>
        <p className="text-gray-800 dark:text-gray-200">
          <span aria-hidden className="mr-1">⟳</span>
          {t(`connected.${marker.provider}`, { name: marker.label })}
          {marker.lastSyncAt && <span className="text-gray-500 dark:text-gray-400"> · {t("updated", { when: relative(marker.lastSyncAt) })}</span>}
        </p>
        {marker.choose ? (
          <div className="space-y-1.5">
            <p className="font-medium text-gray-700 dark:text-gray-300">{t("chooseListing")}</p>
            {status?.locations?.map((l) => (
              <button key={l.name} disabled={busy} onClick={() => call("POST", { action: "location", name: l.name, title: l.title })}
                className="block w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-left hover:border-gray-900 dark:hover:border-gray-400 disabled:opacity-50">
                <span className="block font-medium text-gray-900 dark:text-gray-100">{l.title}</span>
                {l.address && <span className="block text-gray-500 dark:text-gray-400">{l.address}</span>}
              </button>
            ))}
            {!status && <p className="text-gray-500">{t("loading")}</p>}
          </div>
        ) : (
          <p className="text-gray-600 dark:text-gray-400">{t(type === "hours" ? "syncedHintHours" : "syncedHintEvents")}</p>
        )}
        {(error ?? err) && <p className="text-red-600 dark:text-red-400">{errorText((error ?? err)!)}</p>}
        <div className="flex flex-wrap gap-2">
          {!marker.choose && (
            marker.error === "auth" && marker.provider === "google"
              ? <a href={`/api/sync/google/start?linkId=${linkId}`} className={btn}>{t("reconnect")}</a>
              : <button className={btn} disabled={busy} onClick={() => call("POST", { action: "refresh" })}>{busy ? t("working") : t("refresh")}</button>
          )}
          <button className={btnGhost} disabled={busy} onClick={() => call("DELETE")}>{t("disconnect")}</button>
        </div>
      </div>
    );
  }

  // ── Not synced ────────────────────────────────────────────────────────────
  const available = status?.available;
  const choices = (type === "hours" ? ["google"] : ["ical", "helloasso"]).filter((p) => available?.[p as SyncProvider]) as SyncProvider[];
  if (!available || choices.length === 0) return null;

  if (type === "hours") {
    return (
      <div className="rounded-lg bg-gray-50 dark:bg-gray-800/50 px-3 py-2.5 space-y-2 text-xs">
        <p className="text-gray-700 dark:text-gray-300">{t("googleIntro")}</p>
        {notice && <p className="text-red-600 dark:text-red-400">{errorText(notice)}</p>}
        <a href={`/api/sync/google/start?linkId=${linkId}`} className={`inline-flex items-center gap-2 ${btn}`}>
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" aria-hidden><path fill="currentColor" d="M21.35 11.1H12v2.9h5.35c-.25 1.5-1.7 4.4-5.35 4.4-3.2 0-5.85-2.65-5.85-5.9S8.8 6.6 12 6.6c1.85 0 3.05.8 3.75 1.45l2.55-2.45C16.7 4.1 14.55 3 12 3 6.95 3 3 7 3 12s3.95 9 9 9c5.2 0 8.65-3.65 8.65-8.8 0-.6-.05-1.05-.15-1.5z"/></svg>
          {t("googleConnect")}
        </a>
      </div>
    );
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center gap-2 rounded-lg bg-gray-50 dark:bg-gray-800/50 px-3 py-2 text-left text-xs text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800">
        <span aria-hidden>⟳</span>
        <span className="flex-1">{t("autoEvents")}</span>
        <span className="text-gray-400">›</span>
      </button>
    );
  }

  return (
    <div className="rounded-lg bg-gray-50 dark:bg-gray-800/50 px-3 py-2.5 space-y-2.5 text-xs">
      <p className="font-medium text-gray-700 dark:text-gray-300">{t("autoEvents")}</p>
      {choices.length > 1 && (
        <div className="flex gap-1.5" role="tablist">
          {choices.map((p) => (
            <button key={p} type="button" role="tab" aria-selected={provider === p} onClick={() => { setProvider(p); setError(null); }}
              className={`rounded-full px-3 py-1 ${provider === p ? "bg-gray-900 text-white dark:bg-gray-100 dark:text-gray-900" : "bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-gray-700"}`}>
              {t(`choice.${p}`)}
            </button>
          ))}
        </div>
      )}
      <label className="block text-gray-600 dark:text-gray-400">
        {t(`label.${provider}`)}
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder={t(`placeholder.${provider}`)} className={`mt-1 ${inputCls}`} inputMode="url" />
      </label>
      <p className="text-[11px] text-gray-500 dark:text-gray-400">{t(`help.${provider}`)}</p>
      {error && <p className="text-red-600 dark:text-red-400">{errorText(error)}</p>}
      <div className="flex gap-2">
        <button className={btn} disabled={busy || !input.trim()} onClick={() => call("POST", { action: "connect", provider, input })}>{busy ? t("working") : t("connect")}</button>
        <button className={btnGhost} disabled={busy} onClick={() => { setOpen(false); setError(null); }}>{t("cancel")}</button>
      </div>
      <p className="text-[11px] text-gray-400 dark:text-gray-500">{t("replaceWarning")}</p>
    </div>
  );
}
