import type { EventItem } from "@/lib/events";
import { EVENTS_LIMITS } from "@/lib/events";
import { SyncError, type Fetcher } from "./errors";
import { instantToLocal } from "./tz";

/**
 * HelloAsso → events of an "Events" block.
 *
 * The association only pastes the link of its HelloAsso page: the public
 * events (formType "Event", state "Public") are read with Liens.app's own API
 * credentials (client_credentials, privilege "AccessPublicData"). Nothing to
 * authorise on the association's side.
 *
 * API: https://dev.helloasso.com/reference/get_organizations-organizationslug-forms
 */

export interface HelloAssoConfig {
  clientId: string;
  clientSecret: string;
  /** "sandbox" uses api.helloasso-sandbox.com */
  env?: string;
}

export function helloAssoConfig(): HelloAssoConfig | null {
  const clientId = process.env.HELLOASSO_CLIENT_ID;
  const clientSecret = process.env.HELLOASSO_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret, env: process.env.HELLOASSO_ENV };
}

export function helloAssoApiBase(env?: string): string {
  return env === "sandbox" ? "https://api.helloasso-sandbox.com" : "https://api.helloasso.com";
}

/**
 * Organisation slug from what the user pastes: the page link
 * (helloasso.com/associations/<slug>/…) or the slug itself.
 */
export function parseHelloAssoSlug(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  let candidate = raw;
  if (/helloasso/i.test(raw) || raw.includes("/")) {
    try {
      const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
      if (!/(^|\.)helloasso(-sandbox)?\.com$/i.test(u.hostname)) return null;
      const segs = u.pathname.split("/").filter(Boolean);
      const i = segs.indexOf("associations");
      candidate = i >= 0 ? segs[i + 1] ?? "" : "";
    } catch {
      return null;
    }
  }
  candidate = candidate.toLowerCase();
  return /^[a-z0-9][a-z0-9-]{0,99}$/.test(candidate) ? candidate : null;
}

interface FormLight {
  title?: string;
  formSlug?: string;
  formType?: string;
  state?: string;
  url?: string;
  startDate?: string | null;
  endDate?: string | null;
}

interface FormPublic extends FormLight {
  place?: { name?: string | null; city?: string | null } | null;
}

async function getToken(cfg: HelloAssoConfig, fetcher: Fetcher): Promise<string> {
  const res = await fetcher(`${helloAssoApiBase(cfg.env)}/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: cfg.clientId, client_secret: cfg.clientSecret }).toString(),
  }).catch(() => null);
  if (!res?.ok) throw new SyncError("unreachable", `token ${res?.status ?? "network"}`);
  const json = (await res.json()) as { access_token?: string };
  if (!json.access_token) throw new SyncError("unreachable", "no access_token");
  return json.access_token;
}

/** Public HelloAsso events → block events (upcoming only, soonest first). */
export function helloAssoFormsToEvents(forms: FormPublic[], timeZone: string, today: string): EventItem[] {
  return forms
    .filter((f) => f.formType === "Event" && (f.state ?? "Public") === "Public" && f.startDate && f.title)
    .map((f) => {
      const start = new Date(f.startDate!);
      const local = instantToLocal(start, timeZone);
      // An event without an hour comes back at local midnight: don't show "00:00".
      const time = local.time === "00:00" ? "" : local.time;
      const place = (f.place?.name || f.place?.city || "").trim().slice(0, EVENTS_LIMITS.place);
      let url = "";
      try {
        const u = new URL(f.url ?? "");
        if (u.protocol === "https:") url = u.toString();
      } catch {}
      return { date: local.date, time, title: f.title!.trim().slice(0, EVENTS_LIMITS.title), place, url, soldOut: false };
    })
    .filter((e) => !Number.isNaN(Date.parse(e.date)) && e.date >= today)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
    .slice(0, EVENTS_LIMITS.events);
}

/** Reads the organisation's public events from HelloAsso. */
export async function fetchHelloAssoEvents(
  slug: string,
  opts: { timeZone: string; today: string; config?: HelloAssoConfig | null; fetcher?: Fetcher },
): Promise<EventItem[]> {
  const cfg = opts.config ?? helloAssoConfig();
  if (!cfg) throw new SyncError("not_configured");
  const fetcher = opts.fetcher ?? fetch;
  const base = helloAssoApiBase(cfg.env);
  const token = await getToken(cfg, fetcher);
  const headers = { Authorization: `Bearer ${token}`, Accept: "application/json" };

  const forms: FormLight[] = [];
  for (let page = 1; page <= 3; page++) {
    const url = `${base}/v5/organizations/${encodeURIComponent(slug)}/forms?formTypes=Event&states=Public&pageSize=50&pageIndex=${page}`;
    const res = await fetcher(url, { headers }).catch(() => null);
    if (!res) throw new SyncError("unreachable", "forms network");
    if (res.status === 404) throw new SyncError("not_found");
    if (!res.ok) throw new SyncError("unreachable", `forms ${res.status}`);
    const json = (await res.json()) as { data?: FormLight[]; pagination?: { totalPages?: number } };
    forms.push(...(json.data ?? []));
    if (!json.pagination?.totalPages || page >= json.pagination.totalPages) break;
  }

  // The list has no place: read it from each upcoming event's public page.
  const upcoming = forms.filter((f) => f.formType === "Event" && f.startDate && f.formSlug && instantToLocal(new Date(f.startDate), opts.timeZone).date >= opts.today).slice(0, 20);
  const detailed: FormPublic[] = await Promise.all(
    upcoming.map(async (f) => {
      try {
        const res = await fetcher(`${base}/v5/organizations/${encodeURIComponent(slug)}/forms/Event/${encodeURIComponent(f.formSlug!)}/public`, { headers });
        if (!res.ok) return f;
        return { ...f, ...((await res.json()) as FormPublic) };
      } catch {
        return f;
      }
    }),
  );
  return helloAssoFormsToEvents(detailed, opts.timeZone, opts.today);
}
