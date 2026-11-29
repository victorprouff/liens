import { DEFAULT_HOURS_TIMEZONE, nowIn } from "@/lib/hours";

/**
 * "Events" block (Premium): concerts, shows, exhibitions, special evenings…
 * Past dates disappear from the public page on their own.
 */

export interface EventItem {
  /** YYYY-MM-DD, in the business time zone. */
  date: string;
  /** HH:MM, optional. */
  time: string;
  title: string;
  place: string;
  /** Tickets / details link, optional. */
  url: string;
  soldOut: boolean;
}

export interface EventsData {
  events: EventItem[];
}

export const EVENTS_LIMITS = { events: 50, title: 100, place: 100, url: 2048 } as const;
/** Upcoming events shown before the "more dates" fold. */
export const EVENTS_VISIBLE = 5;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function safeUrl(v: unknown): string {
  const s = str(v, EVENTS_LIMITS.url);
  try {
    const u = new URL(s);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : "";
  } catch {
    return "";
  }
}

/** Sanitised events, sorted by date then time. */
export function parseEventsData(metadata: unknown): EventsData {
  const raw = (metadata as { events?: unknown } | null)?.events;
  const events = (Array.isArray(raw) ? raw : [])
    .map((e) => {
      const ev = e as Record<string, unknown> | null;
      return {
        date: typeof ev?.date === "string" && DATE_RE.test(ev.date) ? ev.date : "",
        time: typeof ev?.time === "string" && TIME_RE.test(ev.time) ? ev.time : "",
        title: str(ev?.title, EVENTS_LIMITS.title),
        place: str(ev?.place, EVENTS_LIMITS.place),
        url: safeUrl(ev?.url),
        soldOut: ev?.soldOut === true,
      };
    })
    .filter((e) => e.date && e.title)
    .slice(0, EVENTS_LIMITS.events)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  return { events };
}

/** Today (YYYY-MM-DD) in the business time zone. */
export function eventsToday(now = new Date()): string {
  return nowIn(DEFAULT_HOURS_TIMEZONE, now).date;
}

export function upcomingEvents(events: EventItem[], today = eventsToday()): EventItem[] {
  return events.filter((e) => e.date >= today);
}

/** Calendar icon (stroke). */
export const EVENTS_ICON_PATH = "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z";

export const DEFAULT_EVENTS: EventsData = { events: [] };
