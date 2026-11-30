"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { Theme } from "@/lib/themes";
import { parseContactFormData, CONTACT_FORM_ICON_PATH, CONTACT_FORM_LIMITS as L } from "@/lib/contact-form";

interface Props {
  linkId: string;
  title: string;
  metadata: unknown;
  theme: Theme;
  /** Name of the page owner, for the consent sentence. */
  ownerName: string;
  /** Dashboard preview: the form can't be sent. */
  preview?: boolean;
  /** Example page: the form "works" but nothing is sent. */
  demo?: boolean;
}

type Status = "idle" | "sending" | "sent" | "error" | "rate" | "contact";

/** Contact form (Premium): the message is stored for the owner, who can be emailed. */
export function ContactFormBlock({ linkId, title, metadata, theme, ownerName, preview = false, demo = false }: Props) {
  const t = useTranslations("contactForm");
  const { intro, askPhone } = parseContactFormData(metadata);
  const [status, setStatus] = useState<Status>("idle");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (preview) return;
    const form = new FormData(e.currentTarget);
    const body = {
      name: String(form.get("name") ?? ""),
      email: String(form.get("email") ?? ""),
      phone: String(form.get("phone") ?? ""),
      message: String(form.get("message") ?? ""),
      consent: form.get("consent") === "on",
      website: String(form.get("website") ?? ""),
    };
    if (!body.email && !body.phone) { setStatus("contact"); return; }
    if (demo) { setStatus("sent"); return; }
    setStatus("sending");
    try {
      const res = await fetch(`/api/contact/${encodeURIComponent(linkId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      setStatus(res.ok ? "sent" : res.status === 429 ? "rate" : "error");
    } catch {
      setStatus("error");
    }
  }

  const field = "block w-full rounded-lg border border-current/20 bg-white/70 px-3 py-2 text-sm text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-current/30";

  return (
    <section className={`rounded-xl px-4 py-4 ${theme.card}`} aria-label={title || t("defaultTitle")}>
      <div className="flex items-center gap-3">
        <svg className={`w-5 h-5 shrink-0 ${theme.subtext}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden>
          <path d={CONTACT_FORM_ICON_PATH} />
        </svg>
        <h2 className={`text-sm font-semibold ${theme.text}`}>{title || t("defaultTitle")}</h2>
      </div>
      {intro && <p className={`mt-1.5 text-xs ${theme.subtext}`}>{intro}</p>}

      {status === "sent" ? (
        <p role="status" className={`mt-3 text-sm ${theme.text}`}>✓ {t("sent")}</p>
      ) : (
        <form onSubmit={handleSubmit} className={`mt-3 space-y-2 ${theme.text}`}>
          <input name="name" required maxLength={L.name} placeholder={t("name")} aria-label={t("name")} autoComplete="name" className={field} />
          <div className={askPhone ? "grid grid-cols-2 gap-2" : ""}>
            <input name="email" type="email" maxLength={L.email} placeholder={t("email")} aria-label={t("email")} autoComplete="email" className={field} />
            {askPhone && <input name="phone" type="tel" maxLength={L.phone} placeholder={t("phone")} aria-label={t("phone")} autoComplete="tel" className={field} />}
          </div>
          <textarea name="message" required maxLength={L.message} rows={3} placeholder={t("message")} aria-label={t("message")} className={`${field} resize-y`} />
          {/* Honeypot, hidden from people */}
          <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
          <label className={`flex items-start gap-2 text-[11px] leading-snug ${theme.subtext}`}>
            <input type="checkbox" name="consent" required className="mt-0.5" />
            <span>{t("consent", { name: ownerName })}</span>
          </label>
          {(status === "error" || status === "rate" || status === "contact") && (
            <p role="alert" className="text-xs text-red-600">{t(`error_${status}`)}</p>
          )}
          <button
            type="submit"
            disabled={status === "sending" || preview}
            className={`lb-btn w-full rounded-xl px-5 py-3 text-sm font-medium transition-all disabled:opacity-60 ${theme.button} ${theme.buttonText} ${theme.buttonHover}`}
          >
            {status === "sending" ? t("sending") : t("send")}
          </button>
        </form>
      )}
    </section>
  );
}
