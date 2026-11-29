import type { Theme } from "@/lib/themes";
import { parseAnnouncementData, ANNOUNCEMENT_ICON_PATH } from "@/lib/announcement";

interface Props {
  title: string;
  metadata: unknown;
  theme: Theme;
}

/** Highlighted message on the public page (Premium); its dates are applied by the page query. */
export function AnnouncementBlock({ title, metadata, theme }: Props) {
  const { message, tone } = parseAnnouncementData(metadata);
  const alert = tone === "alert";
  return (
    <div
      role="note"
      className={`rounded-xl px-4 py-3.5 flex gap-3 ${alert ? "bg-amber-100 text-amber-950 border border-amber-300" : `${theme.card}`}`}
    >
      <svg
        className={`w-5 h-5 shrink-0 mt-0.5 ${alert ? "text-amber-600" : `${theme.subtext}`}`}
        fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden
      >
        <path d={ANNOUNCEMENT_ICON_PATH} />
      </svg>
      <div className="min-w-0">
        <p className={`text-sm font-semibold ${alert ? "" : theme.text}`}>{title}</p>
        {message && (
          <p className={`mt-0.5 text-sm whitespace-pre-line ${alert ? "text-amber-900" : theme.subtext}`}>{message}</p>
        )}
      </div>
    </div>
  );
}
