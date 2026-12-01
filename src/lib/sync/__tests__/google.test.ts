import { test } from "node:test";
import assert from "node:assert/strict";
import { getGoogleLocationHours, googleAuthUrl, googleClosures, googleHoursToDays, listGoogleLocations, refreshGoogleToken } from "../google";
import { SyncError } from "../errors";

// Shapes from the Business Information v1 reference (Location.regularHours,
// Location.specialHours) and Account Management v1 (accounts.list).
const cfg = { clientId: "cid.apps.googleusercontent.com", clientSecret: "sec", redirectUri: "https://liens.app/api/sync/google/callback" };

test("regular hours: split shifts, closed days, zero fields omitted", () => {
  const days = googleHoursToDays({
    periods: [
      { openDay: "TUESDAY", openTime: { hours: 12 }, closeDay: "TUESDAY", closeTime: { hours: 14, minutes: 30 } },
      { openDay: "TUESDAY", openTime: { hours: 19 }, closeDay: "TUESDAY", closeTime: { hours: 22, minutes: 30 } },
      { openDay: "MONDAY", openTime: { hours: 9, minutes: 30 }, closeDay: "MONDAY", closeTime: { hours: 18 } },
    ],
  })!;
  assert.equal(days.length, 7);
  assert.deepEqual(days[0], { day: "Lun", closed: false, slots: [{ open: "09:30", close: "18:00" }] });
  assert.deepEqual(days[1].slots, [{ open: "12:00", close: "14:30" }, { open: "19:00", close: "22:30" }]);
  assert.equal(days[2].closed, true);
  assert.equal(days[6].closed, true);
});

test("regular hours: past midnight and open 24 hours", () => {
  const days = googleHoursToDays({
    periods: [
      { openDay: "FRIDAY", openTime: { hours: 19 }, closeDay: "SATURDAY", closeTime: { hours: 2 } },
      { openDay: "SATURDAY", openTime: { hours: 18 }, closeDay: "SATURDAY", closeTime: { hours: 24 } },
      { openDay: "SUNDAY", openTime: {}, closeDay: "MONDAY", closeTime: { hours: 24 } },
    ],
  })!;
  assert.deepEqual(days[4].slots, [{ open: "19:00", close: "02:00" }]);
  assert.deepEqual(days[5].slots, [{ open: "18:00", close: "00:00" }]);
  assert.deepEqual(days[6].slots, [{ open: "00:00", close: "23:59" }]);
});

test("no regular hours on the listing → block keeps its own", () => {
  assert.equal(googleHoursToDays(undefined), null);
  assert.equal(googleHoursToDays({ periods: [] }), null);
});

test("closures: only closed periods to come, consecutive days merged", () => {
  const closures = googleClosures({
    specialHourPeriods: [
      { startDate: { year: 2026, month: 12, day: 25 }, closed: true },
      { startDate: { year: 2026, month: 12, day: 24 }, endDate: { year: 2026, month: 12, day: 24 }, closed: true },
      { startDate: { year: 2026, month: 12, day: 31 }, openTime: { hours: 10 }, closeTime: { hours: 16 } },
      { startDate: { year: 2027, month: 1, day: 1 }, closed: true },
      { startDate: { year: 2026, month: 11, day: 11 }, closed: true },
      { startDate: { year: 2027, month: 8, day: 1 }, endDate: { year: 2027, month: 8, day: 21 }, closed: true },
    ],
  }, "2026-12-01");
  assert.deepEqual(closures, [
    { from: "2026-12-24", to: "2026-12-25", label: "" },
    { from: "2027-01-01", to: "2027-01-01", label: "" },
    { from: "2027-08-01", to: "2027-08-21", label: "" },
  ]);
});

test("consent URL asks for offline access to business.manage", () => {
  const u = new URL(googleAuthUrl(cfg, "state123"));
  assert.equal(u.hostname, "accounts.google.com");
  assert.equal(u.searchParams.get("scope"), "https://www.googleapis.com/auth/business.manage");
  assert.equal(u.searchParams.get("access_type"), "offline");
  assert.equal(u.searchParams.get("redirect_uri"), cfg.redirectUri);
  assert.equal(u.searchParams.get("state"), "state123");
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

test("listGoogleLocations walks accounts and pages", async () => {
  const fetcher = async (url: string) => {
    if (url.startsWith("https://mybusinessaccountmanagement.googleapis.com/v1/accounts")) return json({ accounts: [{ name: "accounts/111", accountName: "Bistrot", type: "PERSONAL" }] });
    if (url.includes("accounts/111/locations") && !url.includes("pageToken")) {
      assert.match(url, /readMask=name,title,storefrontAddress/);
      return json({ locations: [{ name: "locations/1", title: "Le Bistrot", storefrontAddress: { addressLines: ["3 rue Neuve"], postalCode: "69001", locality: "Lyon" } }], nextPageToken: "p2" });
    }
    if (url.includes("pageToken=p2")) return json({ locations: [{ name: "locations/2", title: "Le Bistrot – Gare" }] });
    return json({}, 404);
  };
  assert.deepEqual(await listGoogleLocations("tok", fetcher), [
    { name: "locations/1", title: "Le Bistrot", address: "3 rue Neuve, 69001 Lyon" },
    { name: "locations/2", title: "Le Bistrot – Gare", address: "" },
  ]);
});

test("API errors map to plain codes", async () => {
  await assert.rejects(getGoogleLocationHours("locations/1", "tok", async () => json({ error: { code: 403, status: "PERMISSION_DENIED" } }, 403)), (e: SyncError) => e.code === "api_access");
  await assert.rejects(getGoogleLocationHours("locations/1", "tok", async () => json({}, 401)), (e: SyncError) => e.code === "auth");
  await assert.rejects(getGoogleLocationHours("../accounts", "tok", async () => json({})), (e: SyncError) => e.code === "not_found");
  await assert.rejects(refreshGoogleToken(cfg, "r", async () => json({ error: "invalid_grant" }, 400)), (e: SyncError) => e.code === "auth");
});

test("token refresh", async () => {
  const t = await refreshGoogleToken(cfg, "refresh", async (_url, init) => {
    assert.match(String(init?.body), /grant_type=refresh_token/);
    return json({ access_token: "new", expires_in: 3599, token_type: "Bearer" });
  });
  assert.equal(t.accessToken, "new");
  assert.ok(t.expiresAt.getTime() > Date.now());
});
