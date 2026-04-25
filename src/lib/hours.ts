export interface TimeSlot {
  open: string;
  close: string;
}

export interface DayHours {
  day: string;
  closed: boolean;
  slots: TimeSlot[];
}

export const DAY_LABELS = [
  "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche",
];
export const DAY_SHORT = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

export const DEFAULT_HOURS: DayHours[] = DAY_SHORT.map((day, i) => ({
  day,
  closed: i >= 5,
  slots: [{ open: "09:00", close: "18:00" }],
}));

export function parseHoursData(metadata: unknown): DayHours[] {
  try {
    const m = metadata as { hours?: unknown[] };
    if (!Array.isArray(m?.hours) || m.hours.length !== 7) return DEFAULT_HOURS;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return m.hours.map((d: any, i) => ({
      day: d.day ?? DAY_SHORT[i],
      closed: d.closed ?? false,
      // Backward compat: old format used open/close strings instead of slots[]
      slots: Array.isArray(d.slots) && d.slots.length > 0
        ? d.slots
        : [{ open: d.open ?? "09:00", close: d.close ?? "18:00" }],
    }));
  } catch {}
  return DEFAULT_HOURS;
}

export function todayIndex(): number {
  const d = new Date().getDay();
  return d === 0 ? 6 : d - 1;
}

export function isOpenNow(hours: DayHours[]): boolean {
  const today = hours[todayIndex()];
  if (!today || today.closed) return false;
  const now = new Date();
  const t = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  return today.slots.some((s) => t >= s.open && t < s.close);
}

export function formatSlots(day: DayHours): string {
  if (day.closed) return "—";
  return day.slots.map((s) => `${s.open}–${s.close}`).join(" / ");
}
