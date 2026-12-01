import { test } from "node:test";
import assert from "node:assert/strict";
import { icalToEvents, normalizeCalendarUrl, expandRRule } from "../ical";

// Samples follow RFC 5545 and what Google Agenda / Apple / Outlook export.
const TZ = "Europe/Paris";
const today = "2026-12-01";
const cal = (body: string) => `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Google Inc//Google Calendar 70.9054//EN\r\n${body}\r\nEND:VCALENDAR\r\n`;

test("event with TZID, location and URL", () => {
  const ics = cal([
    "BEGIN:VEVENT",
    "DTSTART;TZID=Europe/Paris:20261212T203000",
    "DTEND;TZID=Europe/Paris:20261212T230000",
    "SUMMARY:Concert de Noël",
    "LOCATION:La Cigale\\, 120 bd de Rochechouart\\, Paris",
    "URL:https://billets.example.com/noel",
    "UID:1@example.com",
    "END:VEVENT",
  ].join("\r\n"));
  assert.deepEqual(icalToEvents(ics, { timeZone: TZ, today }), [
    { date: "2026-12-12", time: "20:30", title: "Concert de Noël", place: "La Cigale", url: "https://billets.example.com/noel", soldOut: false },
  ]);
});

test("UTC times (Google export) are shown in the business time zone", () => {
  const ics = cal("BEGIN:VEVENT\r\nDTSTART:20261205T190000Z\r\nSUMMARY:Soirée jazz\r\nEND:VEVENT");
  const [ev] = icalToEvents(ics, { timeZone: TZ, today });
  assert.equal(ev.date, "2026-12-05");
  assert.equal(ev.time, "20:00"); // UTC+1 in winter
  const summer = cal("BEGIN:VEVENT\r\nDTSTART:20270705T190000Z\r\nSUMMARY:Été\r\nEND:VEVENT");
  assert.equal(icalToEvents(summer, { timeZone: TZ, today })[0].time, "21:00"); // UTC+2
});

test("another TZID is converted", () => {
  const ics = cal("BEGIN:VEVENT\r\nDTSTART;TZID=America/New_York:20261210T140000\r\nSUMMARY:Live NY\r\nEND:VEVENT");
  assert.equal(icalToEvents(ics, { timeZone: TZ, today })[0].time, "20:00");
});

test("Outlook's Windows zone names are read as local time", () => {
  const ics = cal("BEGIN:VEVENT\r\nDTSTART;TZID=\"Romance Standard Time\":20261210T183000\r\nSUMMARY:Atelier\r\nEND:VEVENT");
  assert.equal(icalToEvents(ics, { timeZone: TZ, today })[0].time, "18:30");
});

test("all-day events have no time", () => {
  const ics = cal("BEGIN:VEVENT\r\nDTSTART;VALUE=DATE:20261224\r\nDTEND;VALUE=DATE:20261225\r\nSUMMARY:Marché de Noël\r\nEND:VEVENT");
  assert.deepEqual(icalToEvents(ics, { timeZone: TZ, today })[0].time, "");
});

test("past and cancelled events are left out, the rest is sorted", () => {
  const ics = cal([
    "BEGIN:VEVENT\r\nDTSTART:20261120T190000Z\r\nSUMMARY:Passé\r\nEND:VEVENT",
    "BEGIN:VEVENT\r\nDTSTART:20261220T190000Z\r\nSUMMARY:Annulé\r\nSTATUS:CANCELLED\r\nEND:VEVENT",
    "BEGIN:VEVENT\r\nDTSTART:20261215T190000Z\r\nSUMMARY:B\r\nEND:VEVENT",
    "BEGIN:VEVENT\r\nDTSTART:20261203T190000Z\r\nSUMMARY:A\r\nEND:VEVENT",
  ].join("\r\n"));
  assert.deepEqual(icalToEvents(ics, { timeZone: TZ, today }).map((e) => e.title), ["A", "B"]);
});

test("folded lines, escapes and alarms", () => {
  const ics = cal([
    "BEGIN:VEVENT",
    "DTSTART:20261210T190000Z",
    "SUMMARY:Une très longue soirée de lancement avec plusieurs artistes inv",
    " ités\; entrée libre",
    "BEGIN:VALARM",
    "TRIGGER:-PT15M",
    "DESCRIPTION:Rappel",
    "SUMMARY:Ne doit pas remplacer le titre",
    "END:VALARM",
    "END:VEVENT",
  ].join("\r\n"));
  assert.equal(icalToEvents(ics, { timeZone: TZ, today })[0].title, "Une très longue soirée de lancement avec plusieurs artistes invités; entrée libre");
});

test("weekly recurrence with BYDAY, COUNT, EXDATE and a moved occurrence", () => {
  const ics = cal([
    "BEGIN:VEVENT",
    "UID:quiz@bar",
    "DTSTART;TZID=Europe/Paris:20261201T200000",
    "RRULE:FREQ=WEEKLY;BYDAY=TU,TH;COUNT=6",
    "EXDATE;TZID=Europe/Paris:20261208T200000",
    "SUMMARY:Quiz",
    "END:VEVENT",
    "BEGIN:VEVENT",
    "UID:quiz@bar",
    "RECURRENCE-ID;TZID=Europe/Paris:20261210T200000",
    "DTSTART;TZID=Europe/Paris:20261211T210000",
    "SUMMARY:Quiz (décalé)",
    "END:VEVENT",
  ].join("\r\n"));
  const got = icalToEvents(ics, { timeZone: TZ, today }).map((e) => `${e.date} ${e.time} ${e.title}`);
  assert.deepEqual(got, [
    "2026-12-01 20:00 Quiz",
    "2026-12-03 20:00 Quiz",
    "2026-12-11 21:00 Quiz (décalé)",
    "2026-12-15 20:00 Quiz",
    "2026-12-17 20:00 Quiz",
  ]);
});

test("recurrence started in the past only shows upcoming dates", () => {
  const ics = cal("BEGIN:VEVENT\r\nUID:x\r\nDTSTART;VALUE=DATE:20260105\r\nRRULE:FREQ=MONTHLY;INTERVAL=1\r\nSUMMARY:Brocante\r\nEND:VEVENT");
  const got = icalToEvents(ics, { timeZone: TZ, today, horizonDays: 70 }).map((e) => e.date);
  assert.deepEqual(got, ["2026-12-05", "2027-01-05", "2027-02-05"]);
});

test("expandRRule: UNTIL, interval, monthly on the 31st", () => {
  assert.deepEqual(expandRRule("2026-12-01", "FREQ=DAILY;INTERVAL=2;UNTIL=20261207T000000Z", "2027-12-31", TZ, "20:00"), ["2026-12-01", "2026-12-03", "2026-12-05"]);
  assert.deepEqual(expandRRule("2026-12-31", "FREQ=MONTHLY;COUNT=3", "2027-12-31", TZ), ["2026-12-31", "2027-01-31", "2027-03-31"]);
  assert.deepEqual(expandRRule("2026-12-25", "FREQ=YEARLY;COUNT=2", "2030-01-01", TZ), ["2026-12-25", "2027-12-25"]);
});

test("unsafe URLs are dropped, at most 50 events", () => {
  const many = Array.from({ length: 60 }, (_, i) => `BEGIN:VEVENT\r\nDTSTART;VALUE=DATE:2027${String(1 + Math.floor(i / 28)).padStart(2, "0")}${String(1 + (i % 28)).padStart(2, "0")}\r\nSUMMARY:E${i}\r\nURL:javascript:alert(1)\r\nEND:VEVENT`).join("\r\n");
  const got = icalToEvents(cal(many), { timeZone: TZ, today });
  assert.equal(got.length, 50);
  assert.equal(got[0].url, "");
});

test("normalizeCalendarUrl", () => {
  assert.equal(normalizeCalendarUrl("webcal://p01-calendars.icloud.com/published/2/abc"), "https://p01-calendars.icloud.com/published/2/abc");
  assert.equal(normalizeCalendarUrl("  https://calendar.google.com/calendar/ical/x%40group.calendar.google.com/public/basic.ics "), "https://calendar.google.com/calendar/ical/x%40group.calendar.google.com/public/basic.ics");
  assert.equal(normalizeCalendarUrl("mon agenda"), null);
  assert.equal(normalizeCalendarUrl("ftp://x.org/a.ics"), null);
});
