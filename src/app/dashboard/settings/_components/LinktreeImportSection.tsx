"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { SOCIAL_NETWORKS } from "@/lib/socials";
import { extractLinktree, type LinktreePreview } from "@/lib/linktree-import";
import { importLinktreeAction } from "../linktree-actions";

const box = "rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-6 space-y-4";
const btn = "rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50";

/**
 * Import links, headers, social icons and profile text from a Linktree page.
 * Linktree refuses requests from our server, so the user pastes the page
 * source and it is read here, in the browser.
 */
export function LinktreeImportSection() {
  const t = useTranslations("linktreeImport");
  const [input, setInput] = useState("");
  const [preview, setPreview] = useState<LinktreePreview | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [withSocials, setWithSocials] = useState(true);
  const [withProfile, setWithProfile] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<number | null>(null);
  const [pending, startTransition] = useTransition();

  function analyse(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setDone(null);
    if (/^\s*(https?:\/\/)?(www\.)?linktr\.ee\/\S*\s*$/i.test(input)) { setError("url"); setPreview(null); return; }
    const res = extractLinktree(input);
    if (!res) { setError("unreadable"); setPreview(null); return; }
    setPreview(res);
    setSelected(new Set(res.items.map((_, i) => i)));
    setWithSocials(true);
    setWithProfile(false);
  }

  function runImport() {
    if (!preview) return;
    startTransition(async () => {
      const res = await importLinktreeAction({
        items: preview.items.filter((_, i) => selected.has(i)),
        socials: withSocials ? preview.socials : {},
        displayName: withProfile ? preview.displayName : null,
        bio: withProfile ? preview.bio : null,
      });
      if ("error" in res) { setError("invalid"); return; }
      setDone(res.imported);
      setPreview(null);
      setInput("");
    });
  }

  const toggle = (i: number) => setSelected((s) => {
    const n = new Set(s);
    if (n.has(i)) n.delete(i); else n.add(i);
    return n;
  });

  const socialNames = preview
    ? SOCIAL_NETWORKS.filter((n) => preview.socials[n.id]).map((n) => n.name)
    : [];
  const count = selected.size + (withSocials ? socialNames.length : 0);

  return (
    <div id="linktree" className={`${box} scroll-mt-24`}>
      <div className="space-y-1">
        <h2 className="font-semibold text-gray-900 dark:text-gray-100">{t("title")}</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">{t("description")}</p>
      </div>

      <ol className="list-decimal pl-5 space-y-1 text-sm text-gray-600 dark:text-gray-400">
        <li>{t("step1")}</li>
        <li>{t("step2")}</li>
        <li>{t("step3")}</li>
      </ol>

      <form onSubmit={analyse} className="space-y-2">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t("placeholder")}
          aria-label={t("inputLabel")}
          required
          rows={4}
          spellCheck={false}
          className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 font-mono text-xs text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-gray-900/20"
        />
        <button type="submit" disabled={pending || !input.trim()} className={`${btn} border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800`}>
          {t("analyse")}
        </button>
      </form>

      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{t(`error_${error}`)}</p>}
      {done !== null && (
        <p role="status" className="text-sm text-green-600 dark:text-green-400">
          {t("done", { count: done })}{" "}
          <Link href="/dashboard/links" className="underline">{t("seeLinks")}</Link>
        </p>
      )}

      {preview && (
        <div className="space-y-3 rounded-lg border border-gray-100 dark:border-gray-800 p-4">
          {preview.items.length > 0 && (
            <ul className="space-y-1.5 max-h-80 overflow-y-auto">
              {preview.items.map((it, i) => (
                <li key={i}>
                  <label className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                    <input type="checkbox" checked={selected.has(i)} onChange={() => toggle(i)} className="mt-0.5" />
                    {it.type === "separator" ? (
                      <span className="text-xs font-medium uppercase tracking-wider text-gray-500">— {it.title} —</span>
                    ) : (
                      <span className="min-w-0 flex items-start gap-2">
                        {it.iconUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={it.iconUrl} alt="" className="w-8 h-8 shrink-0 rounded object-cover" />
                        )}
                        <span className="min-w-0">
                          <span className="font-medium">{it.title}</span>
                          {it.isDocument && <span className="ml-1.5 rounded bg-gray-100 dark:bg-gray-800 px-1 text-[10px] font-medium text-gray-500">PDF</span>}
                          <span className="block truncate text-xs text-gray-400">{it.url}</span>
                        </span>
                      </span>
                    )}
                  </label>
                </li>
              ))}
            </ul>
          )}
          {socialNames.length > 0 && (
            <label className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
              <input type="checkbox" checked={withSocials} onChange={(e) => setWithSocials(e.target.checked)} className="mt-0.5" />
              <span>{t("socials", { list: socialNames.join(", ") })}</span>
            </label>
          )}
          {(preview.displayName || preview.bio) && (
            <label className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
              <input type="checkbox" checked={withProfile} onChange={(e) => setWithProfile(e.target.checked)} className="mt-0.5" />
              <span>
                {t("profile")}
                <span className="block text-xs text-gray-400 line-clamp-2">
                  {[preview.displayName, preview.bio].filter(Boolean).join(" · ")}
                </span>
              </span>
            </label>
          )}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button type="button" onClick={runImport} disabled={pending || (count === 0 && !withProfile)} className={`${btn} bg-gray-900 text-white hover:bg-gray-700 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-200`}>
              {pending ? t("importing") : t("import", { count })}
            </button>
            <p className="text-xs text-gray-400">{t("appendNote")}</p>
          </div>
        </div>
      )}
    </div>
  );
}
