"use client";

import { useState, useEffect } from "react";
import {
  parseHoursData, parseHoursTimezone, parseClosures, nowIn, isOpenNow, closureOn, upcomingClosures,
  type Closure,
} from "@/lib/hours";
import type { Theme } from "@/lib/themes";
import { useLocale, useTranslations } from "next-intl";

interface Props {
  title: string;
  metadata: unknown;
  theme: Theme;
  /** Exceptional closures are a Premium feature. */
  isPremium?: boolean;
}

interface Status {
  today: number;
  openNow: boolean;
  closure: Closure | null;
  upcoming: Closure[];
  /** Set when the visitor is in another time zone than the business. */
  foreignZone: string | null;
}

export function HoursBlock({ title, metadata, theme, isPremium = false }: Props) {
  const t = useTranslations("profile.hours");
  const locale = useLocale();
  const hours = parseHoursData(metadata);
  const [status, setStatus] = useState<Status>({ today: -1, openNow: false, closure: null, upcoming: [], foreignZone: null });

  // Computed in the browser only: the page is cached, the clock is not.
  useEffect(() => {
    const timeZone = parseHoursTimezone(metadata);
    const now = nowIn(timeZone);
    const closures = isPremium ? parseClosures(metadata) : [];
    const closure = closureOn(closures, now.date);
    let visitorZone = "";
    try { visitorZone = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch {}
    const sameOffset = nowIn(visitorZone || timeZone).time === now.time;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStatus({
      today: now.day,
      openNow: !closure && isOpenNow(hours, timeZone),
      closure,
      upcoming: upcomingClosures(closures, now.date),
      foreignZone: sameOffset ? null : (timeZone.split("/").pop() ?? timeZone).replace(/_/g, " "),
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const dayLabels = t.raw("days.labels") as string[];
  const { today, openNow, closure, upcoming, foreignZone } = status;

  const fmtDay = (iso: string) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, { day: "numeric", month: "short", timeZone: "UTC" });
  const closureText = (c: Closure) =>
    c.from === c.to ? t("closureOn", { date: fmtDay(c.from) }) : t("closureRange", { from: fmtDay(c.from), to: fmtDay(c.to) });

  return (
    <div className={`rounded-xl overflow-hidden ${theme.card}`}>
      <div className="px-4 py-3 flex items-center justify-between gap-3 border-b border-black/10">
        <span className={`text-sm font-semibold ${theme.text}`}>{title || t("defaultTitle")}</span>
        <span className={`text-xs px-2 py-0.5 rounded-full font-medium whitespace-nowrap ${
          closure ? "bg-amber-100 text-amber-800" : openNow ? "bg-green-100 text-green-700" : "bg-black/10 text-current opacity-60"
        }`}>
          {closure ? t("closedExceptionally") : openNow ? t("open") : t("closed")}
        </span>
      </div>

      {upcoming.length > 0 && (
        <ul className="px-4 pt-3 space-y-1.5">
          {upcoming.map((c, i) => (
            <li key={i} className="rounded-lg bg-amber-100/90 px-3 py-2 text-xs text-amber-900">
              <span className="font-semibold">{closureText(c)}</span>
              {c.label && <span> · {c.label}</span>}
            </li>
          ))}
        </ul>
      )}

      <div className="px-4 py-2 space-y-0.5">
        {hours.map((day, i) => (
          <div
            key={i}
            className={`flex justify-between items-baseline gap-4 py-1 px-1 -mx-1 rounded text-sm ${
              i === today ? `${theme.button} ${theme.buttonText} font-semibold` : ""
            }`}
          >
            <span className={i === today ? "" : theme.subtext}>{dayLabels[i]}</span>
            <span className={`text-right ${i === today ? "" : `${theme.subtext} opacity-70`}`}>
              {day.closed
                ? t("closed")
                : day.slots.map((s) => `${s.open} – ${s.close}`).join(" · ")}
            </span>
          </div>
        ))}
        {foreignZone && (
          <p className={`pt-1 text-[11px] ${theme.subtext} opacity-70`}>{t("localTime", { zone: foreignZone })}</p>
        )}
      </div>
    </div>
  );
}
