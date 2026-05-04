"use client";

import { useState, useEffect } from "react";
import { parseHoursData, todayIndex, isOpenNow } from "@/lib/hours";
import type { Theme } from "@/lib/themes";
import { useTranslations } from "next-intl";

interface Props {
  title: string;
  metadata: unknown;
  theme: Theme;
}

export function HoursBlock({ title, metadata, theme }: Props) {
  const t = useTranslations("profile.hours");
  const hours = parseHoursData(metadata);
  const [today, setToday] = useState(-1);
  const [openNow, setOpenNow] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setToday(todayIndex());
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpenNow(isOpenNow(hours));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const dayLabels = t.raw("days.labels") as string[];

  return (
    <div className={`rounded-xl overflow-hidden ${theme.card}`}>
      <div className="px-4 py-3 flex items-center justify-between border-b border-black/10">
        <span className={`text-sm font-semibold ${theme.text}`}>{title || t("defaultTitle")}</span>
        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
          openNow ? "bg-green-100 text-green-700" : "bg-black/10 text-current opacity-60"
        }`}>
          {openNow ? t("open") : t("closed")}
        </span>
      </div>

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
      </div>
    </div>
  );
}
