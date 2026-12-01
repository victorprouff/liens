import { useTranslations } from "next-intl";
import type { Theme } from "@/lib/themes";
import { mailtoHref, telHref } from "@/lib/contact";

const PHONE_ICON = "M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z";
const MAIL_ICON = "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm18 2-10 7L2 6";

interface Props {
  phone: string;
  email: string;
  theme: Theme;
  /** Clicks are counted on the contact block. */
  linkId?: string;
  /** Dashboard preview: plain boxes, nothing clickable. */
  preview?: boolean;
  compact?: boolean;
}

/** "Call" and "Write" buttons of a contact block (tel: / mailto:), side by side. */
export function ContactActions({ phone, email, theme, linkId, preview = false, compact = false }: Props) {
  const t = useTranslations("profile.contact");
  const actions = [
    { key: "call", href: telHref(phone), icon: PHONE_ICON, label: t("call") },
    { key: "write", href: mailtoHref(email), icon: MAIL_ICON, label: t("write") },
  ].filter((a): a is typeof a & { href: string } => !!a.href);
  if (actions.length === 0) return null;

  const cls = `lb-btn w-full rounded-xl ${compact ? "px-2 py-2.5 text-xs" : "px-3 py-3.5 text-sm"} font-medium flex items-center justify-center gap-2 transition-all ${theme.button} ${theme.buttonText} ${theme.buttonHover}`;
  const icon = (d: string) => (
    <svg className={`${compact ? "w-3.5 h-3.5" : "w-4 h-4"} opacity-70 shrink-0`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden>
      <path d={d} />
    </svg>
  );

  return (
    <div className={`grid ${actions.length === 2 ? "grid-cols-2" : "grid-cols-1"} ${compact ? "gap-1.5" : "gap-2.5"}`}>
      {actions.map((a) =>
        preview ? (
          <div key={a.key} className={cls}>{icon(a.icon)}{a.label}</div>
        ) : (
          <a key={a.key} href={a.href} data-track={linkId} className={cls}>{icon(a.icon)}{a.label}</a>
        ),
      )}
    </div>
  );
}
