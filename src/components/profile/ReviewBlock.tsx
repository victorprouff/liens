import { useTranslations } from "next-intl";
import type { Theme } from "@/lib/themes";
import { REVIEW_PLATFORM_NAMES, REVIEW_STAR_PATH, getReviewPlatform } from "@/lib/review";

interface Props {
  linkId: string;
  title: string;
  url: string | null;
  theme: Theme;
  /** Dashboard preview: no navigation, no tracking. */
  preview?: boolean;
  compact?: boolean;
}

/** "Leave us a review" button: five stars, the title and the review site. */
export function ReviewBlock({ linkId, title, url, theme, preview = false, compact = false }: Props) {
  const t = useTranslations("profile.review");
  if (!url && !preview) return null;
  const platform = REVIEW_PLATFORM_NAMES[getReviewPlatform(url)];

  const content = (
    <>
      <span className="flex gap-0.5" aria-hidden>
        {Array.from({ length: 5 }, (_, i) => (
          <svg key={i} className={compact ? "w-3.5 h-3.5" : "w-4 h-4"} viewBox="0 0 24 24" fill="#FBBF24">
            <path d={REVIEW_STAR_PATH} />
          </svg>
        ))}
      </span>
      <span>{title}</span>
      {platform && <span className="text-[11px] font-normal opacity-70">{t("on", { platform })}</span>}
    </>
  );
  const cls = `lb-btn w-full rounded-xl ${compact ? "px-4 py-3 text-xs" : "px-5 py-4 text-sm"} font-medium flex flex-col items-center justify-center gap-1 text-center transition-all ${theme.button} ${theme.buttonText} ${preview ? "" : theme.buttonHover}`;

  if (preview || !url) return <div className={cls}>{content}</div>;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer nofollow ugc" data-track={linkId} className={cls}>
      {content}
    </a>
  );
}
