"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { saveLegalNoticeAction } from "../legal-actions";
import type { LegalNotice, LegalNoticeField } from "@/lib/legal-notice";

interface Props {
  initial: LegalNotice;
  published: boolean;
  noticeUrl: string;
  /** Host shown read-only (liens.app's operator). */
  host: string;
}

const FIELDS: { key: LegalNoticeField; type?: string; area?: boolean; full?: boolean }[] = [
  { key: "name", full: true },
  { key: "legalForm", full: true },
  { key: "address", area: true, full: true },
  { key: "registration" },
  { key: "vat" },
  { key: "director", full: true },
  { key: "email", type: "email" },
  { key: "phone", type: "tel" },
  { key: "extra", area: true, full: true },
];

/** Legal notice form: a few fields, the page gets a "Mentions légales" link once the name is filled in. */
export function LegalNoticeForm({ initial, published: initiallyPublished, noticeUrl, host }: Props) {
  const t = useTranslations("legalNotice");
  const [notice, setNotice] = useState<LegalNotice>(initial);
  const [published, setPublished] = useState(initiallyPublished);
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [pending, startTransition] = useTransition();

  const inputCls = "mt-1 block w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent dark:bg-gray-800 px-3 py-2 text-sm font-normal text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-600 focus:border-gray-900 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-gray-400";

  function save(next: LegalNotice) {
    setStatus("idle");
    startTransition(async () => {
      const res = await saveLegalNoticeAction(next);
      if (res.ok) {
        setPublished(next.name.trim() !== "");
        setStatus("saved");
      } else {
        setStatus("error");
      }
    });
  }

  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-6 space-y-5">
      <div className="space-y-1.5">
        <h2 className="font-semibold text-gray-900 dark:text-gray-100">{t("settingsTitle")}</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">{t("settingsIntro")}</p>
        {published && (
          <p className="text-sm">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 dark:bg-green-900/30 px-2 py-0.5 text-xs font-medium text-green-700 dark:text-green-300">● {t("published")}</span>{" "}
            <a href={noticeUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-gray-500 dark:text-gray-400 underline hover:text-gray-900 dark:hover:text-gray-100">{t("view")}</a>
          </p>
        )}
      </div>

      <form
        onSubmit={(e) => { e.preventDefault(); save(notice); }}
        className="space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {FIELDS.map(({ key, type, area, full }) => (
            <label key={key} className={`block text-xs font-medium text-gray-600 dark:text-gray-400 ${full ? "sm:col-span-2" : ""}`}>
              {t(`fields.${key}`)}
              {key === "name" && <span className="text-red-500"> *</span>}
              {area ? (
                <textarea
                  value={notice[key]}
                  onChange={(e) => setNotice((n) => ({ ...n, [key]: e.target.value }))}
                  placeholder={t(`placeholders.${key}`)}
                  rows={key === "extra" ? 3 : 2}
                  maxLength={key === "extra" ? 1000 : 300}
                  className={inputCls}
                />
              ) : (
                <input
                  type={type ?? "text"}
                  value={notice[key]}
                  onChange={(e) => setNotice((n) => ({ ...n, [key]: e.target.value }))}
                  placeholder={t(`placeholders.${key}`)}
                  maxLength={key === "vat" || key === "phone" ? 40 : 160}
                  required={key === "name" && Object.values(notice).some((v) => v.trim())}
                  className={inputCls}
                />
              )}
              <span className="mt-1 block text-[11px] font-normal text-gray-400 dark:text-gray-500">{t(`hints.${key}`)}</span>
            </label>
          ))}
        </div>

        {host && (
          <div className="rounded-lg bg-gray-50 dark:bg-gray-800/60 px-3 py-2.5 text-xs text-gray-500 dark:text-gray-400">
            <span className="font-medium text-gray-700 dark:text-gray-300">{t("hostTitle")} : </span>
            {host}
            <span className="block mt-0.5">{t("hostAuto")}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={pending}
            className="rounded-lg bg-gray-900 dark:bg-gray-100 px-4 py-2 text-sm font-medium text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-white disabled:opacity-50 transition-colors"
          >
            {pending ? t("saving") : t("save")}
          </button>
          {published && (
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                const empty = Object.fromEntries(Object.keys(notice).map((k) => [k, ""])) as LegalNotice;
                setNotice(empty);
                save(empty);
              }}
              className="text-sm text-gray-500 dark:text-gray-400 hover:text-red-600 transition-colors"
            >
              {t("remove")}
            </button>
          )}
          {status === "saved" && <span className="text-sm text-green-600 dark:text-green-400">{published ? t("saved") : t("removed")}</span>}
          {status === "error" && <span className="text-sm text-red-600">{t("error")}</span>}
        </div>
      </form>
    </div>
  );
}
