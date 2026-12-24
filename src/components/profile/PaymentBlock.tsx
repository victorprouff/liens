import { useTranslations } from "next-intl";
import type { Theme } from "@/lib/themes";
import { PAYMENT_ICON_PATH, PAYMENT_PROVIDER_NAMES, getPaymentProvider } from "@/lib/payment";

interface Props {
  linkId: string;
  title: string;
  url: string | null;
  theme: Theme;
  /** Dashboard preview: no navigation, no tracking. */
  preview?: boolean;
  compact?: boolean;
}

/** Tip / payment button: opens the owner's payment page (PayPal, Lydia, Stripe…). */
export function PaymentBlock({ linkId, title, url, theme, preview = false, compact = false }: Props) {
  const t = useTranslations("profile.payment");
  if (!url && !preview) return null;
  const provider = PAYMENT_PROVIDER_NAMES[getPaymentProvider(url)];

  const content = (
    <>
      <svg className={`absolute ${compact ? "left-3 w-4 h-4" : "left-4 w-5 h-5"} opacity-70`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden>
        <path d={PAYMENT_ICON_PATH} />
      </svg>
      <span>{title}</span>
      {provider && <span className="text-[11px] font-normal opacity-70">{t("via", { provider })}</span>}
    </>
  );
  const cls = `lb-btn relative w-full rounded-xl ${compact ? "px-10 py-3 text-xs" : "px-12 py-4 text-sm"} font-medium flex flex-col items-center justify-center gap-0.5 text-center transition-all ${theme.button} ${theme.buttonText} ${preview ? "" : theme.buttonHover}`;

  if (preview || !url) return <div className={cls}>{content}</div>;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer nofollow ugc" data-track={linkId} className={cls}>
      {content}
    </a>
  );
}
