import { test } from "node:test";
import assert from "node:assert/strict";
import { decryptToken, encryptToken, signState, verifyState } from "../crypto";
import { keepSyncedFields, parseSyncMarker, withoutSync } from "../marker";
import { downloadCalendar } from "../fetch-ical";
import { SyncError } from "../errors";

process.env.AUTH_SECRET ??= "test-secret";

test("tokens are encrypted and tamper-proof", () => {
  const enc = encryptToken("ya29.secret");
  assert.ok(!enc.includes("ya29"));
  assert.equal(decryptToken(enc), "ya29.secret");
  const parts = enc.split(".");
  parts[3] = Buffer.from("other").toString("base64url");
  assert.equal(decryptToken(parts.join(".")), null);
});

test("OAuth state is signed and expires", () => {
  const now = Date.now();
  const s = signState("user1", "link1", now);
  assert.deepEqual(verifyState(s, now + 1000), { userId: "user1", linkId: "link1" });
  assert.equal(verifyState(s, now + 16 * 60_000), null);
  assert.equal(verifyState(s.replace("user1", "user2"), now), null);
});

test("a synced block keeps the service's fields when edited by hand", () => {
  const stored = { events: [{ date: "2026-12-12", title: "Sync" }], sync: { provider: "ical", label: "x", lastSyncAt: null, error: null } };
  const out = keepSyncedFields("events", stored, { events: [{ date: "2026-12-13", title: "Main" }] });
  assert.deepEqual(out.events, stored.events);
  assert.deepEqual(out.sync, stored.sync);
  // Not synced: a forged "sync" key from the client is dropped.
  assert.equal(keepSyncedFields("events", { events: [] }, { events: [], sync: { provider: "ical" } }).sync, undefined);
  const hours = keepSyncedFields("hours", { hours: [1], closures: [2], timezone: "Europe/Paris", sync: { provider: "google" } }, { hours: [3], closures: [], timezone: "Indian/Reunion" });
  assert.deepEqual([hours.hours, hours.closures, hours.timezone], [[1], [2], "Indian/Reunion"]);
});

test("marker parsing", () => {
  assert.equal(parseSyncMarker({}), null);
  assert.equal(parseSyncMarker({ sync: { provider: "evil" } }), null);
  assert.equal(parseSyncMarker({ sync: { provider: "google", label: "Bistrot", choose: true } })?.choose, true);
  assert.deepEqual(withoutSync({ a: 1, sync: {} }), { a: 1 });
});

const ICS = "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR";

test("calendar download follows redirects and re-checks each host", async () => {
  const checked: string[] = [];
  const text = await downloadCalendar("https://short.example/cal", async (url) => {
    if (url === "https://short.example/cal") return new Response(null, { status: 302, headers: { location: "https://calendar.example/feed.ics" } });
    return new Response(ICS, { status: 200 });
  }, async (u) => { checked.push(u); return true; });
  assert.equal(text, ICS);
  assert.deepEqual(checked, ["https://short.example/cal", "https://calendar.example/feed.ics"]);
});

test("calendar download refuses private hosts and non-calendars", async () => {
  await assert.rejects(downloadCalendar("http://169.254.169.254/", async () => new Response(ICS), async () => false), (e: SyncError) => e.code === "invalid");
  await assert.rejects(downloadCalendar("https://a.example/", async () => new Response("<html>"), async () => true), (e: SyncError) => e.code === "invalid");
  await assert.rejects(downloadCalendar("https://a.example/", async () => new Response("", { status: 503 }), async () => true), (e: SyncError) => e.code === "unreachable");
});
