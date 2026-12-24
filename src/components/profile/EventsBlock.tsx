import { useLocale, useTranslations } from "next-intl";
import type { Theme } from "@/lib/themes";
import { parseEventsData, upcomingEvents, EVENTS_ICON_PATH, EVENTS_VISIBLE, type EventItem } from "@/lib/events";

interface Props {
  linkId?: string;
  title: string;
  metadata: unknown;
  theme: Theme;
}

function EventRow({ event, theme, locale, linkId, soldOutLabel, ticketsLabel }: {
  event: EventItem; theme: Theme; locale: string; linkId?: string; soldOutLabel: string; ticketsLabel: string;
}) {
  // Noon UTC: the calendar date is the same in every time zone.
  const d = new Date(`${event.date}T12:00:00Z`);
  const day = new Intl.DateTimeFormat(locale, { day: "numeric", timeZone: "UTC" }).format(d);
  const month = new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" }).format(d).replace(".", "");
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(d);

  return (
    <li className="flex items-start gap-3">
      <div className={`w-12 shrink-0 rounded-lg py-1.5 text-center ${theme.button} ${theme.buttonText}`}>
        <div className="text-base font-bold leading-none">{day}</div>
        <div className="mt-0.5 text-[10px] font-medium uppercase tracking-wide">{month}</div>
      </div>
      <div className="min-w-0 flex-1">
        <p className={`text-sm font-medium leading-snug ${theme.text} ${event.soldOut ? "line-through opacity-60" : ""}`}>{event.title}</p>
        <p className={`text-xs ${theme.subtext}`}>
          <span className="capitalize">{weekday}</span>
          {event.time && ` · ${event.time.replace(":", "h")}`}
          {event.place && ` · ${event.place}`}
        </p>
        {event.soldOut ? (
          <p className={`mt-1 text-[11px] font-semibold uppercase tracking-wide ${theme.subtext}`}>{soldOutLabel}</p>
        ) : event.url ? (
          <a
            href={event.url}
            target="_blank"
            rel="noopener noreferrer nofollow ugc"
            data-track={linkId}
            className={`mt-1.5 inline-block rounded-full border border-current px-3 py-0.5 text-xs font-medium ${theme.text} opacity-80 hover:opacity-100`}
          >
            {ticketsLabel} →
          </a>
        ) : null}
      </div>
    </li>
  );
}

/** Upcoming dates (Premium). Past events are hidden on their own; no JavaScript. */
export function EventsBlock({ linkId, title, metadata, theme }: Props) {
  const t = useTranslations("events");
  const locale = useLocale();
  const events = upcomingEvents(parseEventsData(metadata).events);
  if (events.length === 0) return null;

  const first = events.slice(0, EVENTS_VISIBLE);
  const more = events.slice(EVENTS_VISIBLE);
  const rowProps = { theme, locale, linkId, soldOutLabel: t("soldOut"), ticketsLabel: t("tickets") };

  return (
    <section className={`rounded-xl ${theme.card}`} aria-label={title || t("defaultTitle")}>
      <div className="flex items-center gap-3 px-4 pt-3.5 pb-3">
        <svg className={`w-5 h-5 shrink-0 ${theme.subtext}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden>
          <path d={EVENTS_ICON_PATH} />
        </svg>
        <h2 className={`text-sm font-semibold ${theme.text}`}>{title || t("defaultTitle")}</h2>
      </div>
      <ul className="space-y-3 px-4 pb-4">
        {first.map((e, i) => <EventRow key={i} event={e} {...rowProps} />)}
      </ul>
      {more.length > 0 && (
        <details className="group border-t border-current/10">
          <summary className={`cursor-pointer list-none px-4 py-3 text-center text-xs font-medium [&::-webkit-details-marker]:hidden ${theme.subtext}`}>
            <span className="group-open:hidden">{t("moreDates", { count: more.length })}</span>
            <span className="hidden group-open:inline">{t("lessDates")}</span>
          </summary>
          <ul className="space-y-3 px-4 pb-4">
            {more.map((e, i) => <EventRow key={i} event={e} {...rowProps} />)}
          </ul>
        </details>
      )}
    </section>
  );
}
