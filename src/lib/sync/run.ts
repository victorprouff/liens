import type { SyncSource } from "@prisma/client";
import { db } from "@/lib/db";
import { getPremiumStatus } from "@/lib/premium";
import { revalidateProfileOf } from "@/lib/public-profile";
import { getAppUrl } from "@/lib/app-url";
import { nowIn, parseHoursTimezone } from "@/lib/hours";
import { SyncError, type SyncErrorCode } from "./errors";
import { icalToEvents } from "./ical";
import { downloadCalendar } from "./fetch-ical";
import { fetchHelloAssoEvents } from "./helloasso";
import { getGoogleLocationHours, googleClosures, googleConfig, googleHoursToDays, refreshGoogleToken } from "./google";
import { decryptToken, encryptToken } from "./crypto";
import { SYNC_INTERVAL_HOURS, type SyncMarker, type SyncProvider } from "./marker";

/**
 * Runs the sync of one block: reads the outside service, writes the result
 * into the block's metadata (keeping the title, time zone and anything the
 * service doesn't provide), and records the outcome. A failed sync never
 * erases what the page shows: the last good data stays.
 */

type Config = { url?: string; slug?: string; locationName?: string; locationTitle?: string };

export function sourceLabel(provider: SyncProvider, config: Config): string {
  if (provider === "ical") {
    try { return new URL(config.url ?? "").hostname.replace(/^www\./, ""); } catch { return ""; }
  }
  if (provider === "helloasso") return config.slug ?? "";
  return config.locationTitle ?? "";
}

async function googleAccessToken(source: SyncSource): Promise<string> {
  const cfg = googleConfig(getAppUrl());
  if (!cfg) throw new SyncError("not_configured");
  const current = source.accessToken ? decryptToken(source.accessToken) : null;
  if (current && source.tokenExpiresAt && source.tokenExpiresAt > new Date()) return current;
  const refresh = source.refreshToken ? decryptToken(source.refreshToken) : null;
  if (!refresh) throw new SyncError("auth");
  const tokens = await refreshGoogleToken(cfg, refresh);
  await db.syncSource.update({
    where: { id: source.id },
    data: {
      accessToken: encryptToken(tokens.accessToken),
      tokenExpiresAt: tokens.expiresAt,
      ...(tokens.refreshToken ? { refreshToken: encryptToken(tokens.refreshToken) } : {}),
    },
  });
  return tokens.accessToken;
}

/** What the service gives for this block, as metadata fields. */
async function readService(source: SyncSource, metadata: Record<string, unknown>): Promise<Record<string, unknown>> {
  const config = (source.config ?? {}) as Config;
  const timeZone = parseHoursTimezone(metadata);
  const today = nowIn(timeZone).date;
  switch (source.provider) {
    case "ical": {
      const text = await downloadCalendar(config.url ?? "");
      return { events: icalToEvents(text, { timeZone, today }) };
    }
    case "helloasso": {
      return { events: await fetchHelloAssoEvents(config.slug ?? "", { timeZone, today }) };
    }
    case "google": {
      if (!config.locationName) throw new SyncError("not_found");
      const token = await googleAccessToken(source);
      const loc = await getGoogleLocationHours(config.locationName, token);
      const hours = googleHoursToDays(loc.regularHours);
      return { ...(hours ? { hours } : {}), closures: googleClosures(loc.specialHours, today) };
    }
    default:
      throw new SyncError("invalid", `unknown provider ${source.provider}`);
  }
}

export interface SyncResult {
  ok: boolean;
  error: SyncErrorCode | null;
  metadata: Record<string, unknown>;
}

export async function runSync(sourceId: string): Promise<SyncResult> {
  const source = await db.syncSource.findUnique({ where: { id: sourceId }, include: { link: true } });
  if (!source) throw new Error("sync source not found");
  const metadata = (source.link.metadata ?? {}) as Record<string, unknown>;
  const config = (source.config ?? {}) as Config;
  const marker: SyncMarker = {
    provider: source.provider as SyncProvider,
    label: sourceLabel(source.provider as SyncProvider, config),
    lastSyncAt: source.lastSyncAt?.toISOString() ?? null,
    error: null,
  };

  let fields: Record<string, unknown> = {};
  let error: SyncErrorCode | null = null;
  try {
    if (source.status === "choose") throw new SyncError("not_found", "listing not picked");
    if (!(await getPremiumStatus(source.userId))) throw new SyncError("premium");
    fields = await readService(source, metadata);
    marker.lastSyncAt = new Date().toISOString();
  } catch (err) {
    error = err instanceof SyncError ? err.code : "unreachable";
    if (!(err instanceof SyncError)) console.error("[sync] unexpected error:", err);
    marker.error = error;
  }
  marker.choose = source.status === "choose" || undefined;

  const next = { ...metadata, ...fields, sync: marker };
  await db.$transaction([
    db.link.update({ where: { id: source.linkId }, data: { metadata: next as object } }),
    db.syncSource.update({
      where: { id: source.id },
      data: error
        ? { lastError: error, status: source.status === "choose" ? "choose" : "error" }
        : { lastError: null, status: "ok", lastSyncAt: new Date(marker.lastSyncAt!) },
    }),
  ]);
  if (!error) await revalidateProfileOf(source.userId);
  return { ok: !error, error, metadata: next };
}

/**
 * Background refresh: every block not synced for SYNC_INTERVAL_HOURS
 * (failed ones are retried on the same rhythm, using updatedAt).
 */
export async function syncDueSources(limit = 40): Promise<number> {
  const before = new Date(Date.now() - SYNC_INTERVAL_HOURS * 3_600_000);
  const due = await db.syncSource.findMany({
    where: { status: { not: "choose" }, updatedAt: { lt: before } },
    orderBy: { updatedAt: "asc" },
    take: limit,
    select: { id: true },
  });
  for (const { id } of due) {
    await runSync(id).catch((err) => console.error("[sync] failed:", err));
  }
  return due.length;
}
