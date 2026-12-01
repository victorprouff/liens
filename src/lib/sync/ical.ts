import type { EventItem } from "@/lib/events";
import { EVENTS_LIMITS } from "@/lib/events";
import { addDays, hm, instantToLocal, isValidTimeZone, localToInstant, ymd } from "./tz";

/**
 * iCalendar (.ics) feed → events of an "Events" block.
 *
 * Works with any public calendar link: Google Agenda, Apple Calendar,
 * Outlook, Infomaniak, Nextcloud, Bandsintown, Songkick, Shotgun… Only what
 * the block shows is read (date, time, title, place, link). Recurring events
 * (RRULE: daily, weekly, monthly, yearly) are expanded; cancelled events and
 * excluded dates (EXDATE) are left out.
 */

export interface ICalOptions {
  /** Business time zone: every date/time is shown in it. */
  timeZone: string;
  /** Today (YYYY-MM-DD) in that zone: past events are dropped. */
  today: string;
  /** How far ahead to look (days). */
  horizonDays?: number;
}

interface Prop {
  value: string;
  params: Record<string, string>;
}

type VEvent = Record<string, Prop[]>;

/** Joins folded lines (RFC 5545 §3.1). */
function unfold(text: string): string[] {
  return text.replace(/\r\n?/g, "\n").replace(/\n[ \t]/g, "").split("\n");
}

function parseLine(line: string): { name: string; prop: Prop } | null {
  // The value starts after the first ':' that is not inside a quoted parameter.
  let inQuotes = false;
  let colon = -1;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') inQuotes = !inQuotes;
    else if (c === ":" && !inQuotes) { colon = i; break; }
  }
  if (colon <= 0) return null;
  const [rawName, ...rawParams] = line.slice(0, colon).split(";");
  const params: Record<string, string> = {};
  for (const p of rawParams) {
    const eq = p.indexOf("=");
    if (eq > 0) params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1).replace(/^"|"$/g, "");
  }
  return { name: rawName.toUpperCase(), prop: { value: line.slice(colon + 1), params } };
}

function unescapeText(v: string): string {
  return v.replace(/\\([\;,nN])/g, (_, c: string) => (c === "n" || c === "N" ? " " : c)).replace(/\s+/g, " ").trim();
}

export function parseVEvents(text: string): VEvent[] {
  const events: VEvent[] = [];
  let current: VEvent | null = null;
  let depth = 0; // nested components inside a VEVENT (VALARM)
  for (const line of unfold(text)) {
    const parsed = parseLine(line);
    if (!parsed) continue;
    const { name, prop } = parsed;
    if (name === "BEGIN") {
      if (prop.value.toUpperCase() === "VEVENT" && !current) { current = {}; depth = 0; }
      else if (current) depth++;
      continue;
    }
    if (name === "END") {
      if (current && depth > 0) depth--;
      else if (current && prop.value.toUpperCase() === "VEVENT") { events.push(current); current = null; }
      continue;
    }
    if (current && depth === 0) (current[name] ??= []).push(prop);
  }
  return events;
}

interface LocalStart {
  time?: string;
  date: string;
  allDay: boolean;
}

const DT_RE = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/;

/** A DTSTART/RECURRENCE-ID/EXDATE value, converted to the business zone. */
export function toLocal(value: string, params: Record<string, string>, timeZone: string): LocalStart | null {
  const m = DT_RE.exec(value.trim());
  if (!m) return null;
  const [, y, mo, d, h, mi, , z] = m;
  if (h === undefined || params.VALUE === "DATE") return { date: `${y}-${mo}-${d}`, allDay: true };
  const nums = [Number(y), Number(mo), Number(d), Number(h), Number(mi)] as const;
  let instant: Date;
  if (z) instant = new Date(Date.UTC(nums[0], nums[1] - 1, nums[2], nums[3], nums[4]));
  else if (params.TZID && params.TZID !== timeZone && isValidTimeZone(params.TZID)) instant = localToInstant(...nums, params.TZID);
  // Floating time, same zone, or a zone Intl doesn't know (e.g. Outlook's
  // "Romance Standard Time"): read it as the business's wall-clock time.
  else return { date: ymd(nums[0], nums[1], nums[2]), time: hm(nums[3], nums[4]), allDay: false };
  const local = instantToLocal(instant, timeZone);
  return { date: local.date, time: local.time, allDay: false };
}

const WEEKDAYS: Record<string, number> = { MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6, SU: 0 };
const MAX_OCCURRENCES = 400;

/** Dates (YYYY-MM-DD) of a recurring event between its start and `until`. */
export function expandRRule(start: string, rule: string, until: string, timeZone: string, startTime = ""): string[] {
  const parts: Record<string, string> = {};
  for (const kv of rule.split(";")) {
    const [k, v] = kv.split("=");
    if (k && v) parts[k.toUpperCase()] = v;
  }
  const freq = parts.FREQ;
  const interval = Math.max(1, Number(parts.INTERVAL) || 1);
  const count = parts.COUNT ? Number(parts.COUNT) : Infinity;
  let end = until;
  if (parts.UNTIL) {
    const u = toLocal(parts.UNTIL, {}, timeZone);
    // UNTIL is an instant: an occurrence later that same day is past it.
    const last = u && !u.allDay && startTime && u.time && startTime > u.time ? addDays(u.date, -1) : u?.date;
    if (last && last < end) end = last;
  }
  const out: string[] = [];
  const push = (d: string) => { if (d >= start && d <= end && out.length < count) out.push(d); };

  if (freq === "DAILY") {
    for (let d = start, i = 0; d <= end && out.length < count && i < MAX_OCCURRENCES * interval; d = addDays(d, interval), i += interval) push(d);
  } else if (freq === "WEEKLY") {
    const byDay = (parts.BYDAY ?? "").split(",").map((s) => WEEKDAYS[s.slice(-2)]).filter((n) => n !== undefined);
    const startDow = new Date(`${start}T00:00:00Z`).getUTCDay();
    const days = byDay.length ? byDay : [startDow];
    // Week starts on Monday (WKST default).
    const weekStart = addDays(start, -((startDow + 6) % 7));
    for (let w = weekStart, i = 0; w <= end && out.length < count && i < MAX_OCCURRENCES; w = addDays(w, 7 * interval), i++) {
      const inWeek = days.map((dow) => addDays(w, (dow + 6) % 7)).sort();
      for (const d of inWeek) push(d);
    }
  } else if (freq === "MONTHLY" || freq === "YEARLY") {
    const [y, m, d] = start.split("-").map(Number);
    for (let i = 0; out.length < count && i < MAX_OCCURRENCES; i++) {
      const months = freq === "MONTHLY" ? i * interval : i * interval * 12;
      const date = new Date(Date.UTC(y, m - 1 + months, d));
      if (date.getUTCDate() !== d) continue; // e.g. the 31st in a 30-day month: skipped, as RFC 5545 says
      const iso = date.toISOString().slice(0, 10);
      if (iso > end) break;
      push(iso);
    }
  } else {
    push(start);
  }
  return out;
}

function first(ev: VEvent, name: string): Prop | undefined {
  return ev[name]?.[0];
}

function safeUrl(v: string | undefined): string {
  if (!v) return "";
  try {
    const u = new URL(v.trim());
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString().slice(0, EVENTS_LIMITS.url) : "";
  } catch {
    return "";
  }
}

/** Upcoming events of an iCalendar feed, soonest first. */
export function icalToEvents(text: string, opts: ICalOptions): EventItem[] {
  const { timeZone, today } = opts;
  const horizon = addDays(today, opts.horizonDays ?? 365);
  const vevents = parseVEvents(text);

  // Modified occurrences of a recurring event (RECURRENCE-ID) replace the original date.
  const overridden = new Set<string>();
  for (const ev of vevents) {
    const rid = first(ev, "RECURRENCE-ID");
    const uid = first(ev, "UID")?.value;
    if (rid && uid) {
      const l = toLocal(rid.value, rid.params, timeZone);
      if (l) overridden.add(`${uid}|${l.date}`);
    }
  }

  const items: EventItem[] = [];
  for (const ev of vevents) {
    if (first(ev, "STATUS")?.value.toUpperCase() === "CANCELLED") continue;
    const dt = first(ev, "DTSTART");
    const title = unescapeText(first(ev, "SUMMARY")?.value ?? "").slice(0, EVENTS_LIMITS.title);
    if (!dt || !title) continue;
    const start = toLocal(dt.value, dt.params, timeZone);
    if (!start) continue;

    const place = unescapeText(first(ev, "LOCATION")?.value ?? "").split(/,|\n/)[0].trim().slice(0, EVENTS_LIMITS.place);
    const url = safeUrl(first(ev, "URL")?.value);
    const base = { time: start.allDay ? "" : start.time ?? "", title, place, url, soldOut: false };

    const rrule = first(ev, "RRULE")?.value;
    const isOverride = !!first(ev, "RECURRENCE-ID");
    let dates = rrule && !isOverride ? expandRRule(start.date, rrule, horizon, timeZone, start.allDay ? "" : start.time) : [start.date];

    if (rrule && !isOverride) {
      const uid = first(ev, "UID")?.value ?? "";
      const excluded = new Set<string>();
      for (const ex of ev.EXDATE ?? []) {
        for (const v of ex.value.split(",")) {
          const l = toLocal(v, ex.params, timeZone);
          if (l) excluded.add(l.date);
        }
      }
      dates = dates.filter((d) => !excluded.has(d) && !overridden.has(`${uid}|${d}`));
    }

    for (const date of dates) {
      if (date >= today && date <= horizon) items.push({ date, ...base });
    }
  }

  return items
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
    .slice(0, EVENTS_LIMITS.events);
}

/**
 * Turns what the user pastes into a fetchable URL: webcal:// links (Apple,
 * Outlook "subscribe" buttons) become https://. Returns null if it isn't a link.
 */
export function normalizeCalendarUrl(input: string): string | null {
  const raw = input.trim().replace(/^webcals?:\/\//i, "https://");
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    return u.toString();
  } catch {
    return null;
  }
}

/** Does this look like an iCalendar file? */
export function isICalendar(text: string): boolean {
  return /BEGIN:VCALENDAR/i.test(text.slice(0, 2000));
}
