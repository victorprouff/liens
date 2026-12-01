import type { Closure, DayHours, TimeSlot } from "@/lib/hours";
import { DAY_SHORT } from "@/lib/hours";
import { SyncError, type Fetcher } from "./errors";
import { hm, ymd } from "./tz";

/**
 * Google Business Profile → "Opening hours" block (regular hours and
 * exceptional closures). The owner clicks "Connect my Google listing",
 * accepts on Google's page, and picks the listing if they have several.
 *
 * APIs (read only, scope business.manage):
 * - Account Management v1: accounts.list
 * - Business Information v1: accounts.locations.list, locations.get
 * Access must be requested from Google once for the whole app
 * (see docs/synchronisation.md).
 */

export const GOOGLE_SCOPE = "https://www.googleapis.com/auth/business.manage";
const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const ACCOUNTS_URL = "https://mybusinessaccountmanagement.googleapis.com/v1/accounts";
const INFO_BASE = "https://mybusinessbusinessinformation.googleapis.com/v1";

export interface GoogleConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

export function googleConfig(appUrl: string): GoogleConfig | null {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret, redirectUri: `${appUrl}/api/sync/google/callback` };
}

export function googleAuthUrl(cfg: GoogleConfig, state: string): string {
  const params = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: cfg.redirectUri,
    response_type: "code",
    scope: GOOGLE_SCOPE,
    access_type: "offline", // refresh token, so the sync runs without the owner
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `${AUTH_URL}?${params}`;
}

export interface GoogleTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt: Date;
}

async function tokenRequest(body: Record<string, string>, fetcher: Fetcher): Promise<GoogleTokens> {
  const res = await fetcher(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body).toString(),
  }).catch(() => null);
  if (!res) throw new SyncError("unreachable", "token network");
  const json = (await res.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; expires_in?: number; error?: string };
  // invalid_grant: the owner removed the access, or the refresh token expired.
  if (!res.ok || !json.access_token) throw new SyncError(json.error === "invalid_grant" || res.status === 400 || res.status === 401 ? "auth" : "unreachable", json.error ?? String(res.status));
  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token,
    expiresAt: new Date(Date.now() + ((json.expires_in ?? 3600) - 60) * 1000),
  };
}

export function exchangeGoogleCode(cfg: GoogleConfig, code: string, fetcher: Fetcher = fetch): Promise<GoogleTokens> {
  return tokenRequest({ code, client_id: cfg.clientId, client_secret: cfg.clientSecret, redirect_uri: cfg.redirectUri, grant_type: "authorization_code" }, fetcher);
}

export function refreshGoogleToken(cfg: GoogleConfig, refreshToken: string, fetcher: Fetcher = fetch): Promise<GoogleTokens> {
  return tokenRequest({ refresh_token: refreshToken, client_id: cfg.clientId, client_secret: cfg.clientSecret, grant_type: "refresh_token" }, fetcher);
}

async function getJson<T>(url: string, accessToken: string, fetcher: Fetcher): Promise<T> {
  const res = await fetcher(url, { headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" } }).catch(() => null);
  if (!res) throw new SyncError("unreachable", "network");
  if (res.status === 401) throw new SyncError("auth");
  // 403: API not enabled, or the project's access not approved yet (quota 0).
  if (res.status === 403 || res.status === 429) throw new SyncError("api_access", String(res.status));
  if (res.status === 404) throw new SyncError("not_found");
  if (!res.ok) throw new SyncError("unreachable", String(res.status));
  return (await res.json()) as T;
}

export interface GoogleLocationSummary {
  /** "locations/123…" */
  name: string;
  title: string;
  address: string;
}

interface GoogleLocation {
  name?: string;
  title?: string;
  storefrontAddress?: { addressLines?: string[]; locality?: string; postalCode?: string };
  regularHours?: { periods?: GooglePeriod[] };
  specialHours?: { specialHourPeriods?: GoogleSpecialPeriod[] };
}

/** Every listing the Google account manages (all its business accounts). */
export async function listGoogleLocations(accessToken: string, fetcher: Fetcher = fetch): Promise<GoogleLocationSummary[]> {
  const accounts = await getJson<{ accounts?: { name: string }[] }>(`${ACCOUNTS_URL}?pageSize=20`, accessToken, fetcher);
  const out: GoogleLocationSummary[] = [];
  for (const acc of (accounts.accounts ?? []).slice(0, 20)) {
    let pageToken = "";
    for (let page = 0; page < 5; page++) {
      const url = `${INFO_BASE}/${acc.name}/locations?readMask=name,title,storefrontAddress&pageSize=100${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ""}`;
      const json = await getJson<{ locations?: GoogleLocation[]; nextPageToken?: string }>(url, accessToken, fetcher);
      for (const l of json.locations ?? []) {
        if (!l.name) continue;
        const a = l.storefrontAddress;
        out.push({
          name: l.name,
          title: l.title ?? "",
          address: [a?.addressLines?.join(", "), [a?.postalCode, a?.locality].filter(Boolean).join(" ")].filter(Boolean).join(", "),
        });
      }
      if (!json.nextPageToken) break;
      pageToken = json.nextPageToken;
    }
  }
  return out;
}

export async function getGoogleLocationHours(locationName: string, accessToken: string, fetcher: Fetcher = fetch): Promise<GoogleLocation> {
  if (!/^locations\/[\w-]+$/.test(locationName)) throw new SyncError("not_found");
  return getJson<GoogleLocation>(`${INFO_BASE}/${locationName}?readMask=name,title,regularHours,specialHours`, accessToken, fetcher);
}

// ─── Mapping ──────────────────────────────────────────────────────────────────

interface GoogleTime { hours?: number; minutes?: number }
interface GoogleDate { year?: number; month?: number; day?: number }
export interface GooglePeriod { openDay?: string; openTime?: GoogleTime; closeDay?: string; closeTime?: GoogleTime }
export interface GoogleSpecialPeriod { startDate?: GoogleDate; endDate?: GoogleDate; openTime?: GoogleTime; closeTime?: GoogleTime; closed?: boolean }

const DAY_INDEX: Record<string, number> = { MONDAY: 0, TUESDAY: 1, WEDNESDAY: 2, THURSDAY: 3, FRIDAY: 4, SATURDAY: 5, SUNDAY: 6 };

// Google omits zero fields in JSON (proto3): {} is 00:00, and 24:00 means midnight.
const time = (t?: GoogleTime) => hm(Math.min(t?.hours ?? 0, 24) % 24, t?.minutes ?? 0);

/**
 * Google regular hours → the block's 7 days. Returns null when the listing
 * has no hours, so the block keeps what the owner typed.
 */
export function googleHoursToDays(regularHours: { periods?: GooglePeriod[] } | undefined): DayHours[] | null {
  const periods = regularHours?.periods ?? [];
  if (periods.length === 0) return null;
  const slots: TimeSlot[][] = DAY_SHORT.map(() => []);
  for (const p of periods) {
    const day = DAY_INDEX[p.openDay ?? ""];
    if (day === undefined) continue;
    const open = time(p.openTime);
    let close = time(p.closeTime);
    // Open 24 hours: 00:00 → 24:00 (or next day 00:00). The block needs open ≠ close.
    if (open === close) close = open === "00:00" ? "23:59" : close;
    if (open === close) continue;
    slots[day].push({ open, close });
  }
  return DAY_SHORT.map((day, i) => {
    const s = slots[i].sort((a, b) => a.open.localeCompare(b.open)).slice(0, 3);
    return s.length ? { day, closed: false, slots: s } : { day, closed: true, slots: [{ open: "09:00", close: "18:00" }] };
  });
}

const gdate = (d?: GoogleDate) => (d?.year && d.month && d.day ? ymd(d.year, d.month, d.day) : "");

/** Google exceptional closures (closed: true) still to come, soonest first. */
export function googleClosures(specialHours: { specialHourPeriods?: GoogleSpecialPeriod[] } | undefined, today: string): Closure[] {
  const out: Closure[] = [];
  for (const p of specialHours?.specialHourPeriods ?? []) {
    if (!p.closed) continue; // special opening hours: not shown by the block
    const from = gdate(p.startDate);
    const to = gdate(p.endDate) || from;
    if (!from || to < from || to < today) continue;
    out.push({ from, to, label: "" });
  }
  // Consecutive closed days come as one period per day: merge them.
  out.sort((a, b) => a.from.localeCompare(b.from));
  const merged: Closure[] = [];
  for (const c of out) {
    const last = merged[merged.length - 1];
    const next = last && new Date(Date.parse(`${last.to}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
    if (last && c.from <= next!) { if (c.to > last.to) last.to = c.to; }
    else merged.push({ ...c });
  }
  return merged.slice(0, 10);
}
