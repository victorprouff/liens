/**
 * Sync status copied into the block's metadata ("sync" key), so the
 * dashboard shows "Synced with … · updated 2 h ago" without another request.
 * The SyncSource row stays the source of truth; this is a display copy.
 */

export type SyncProvider = "ical" | "helloasso" | "google";

export interface SyncMarker {
  provider: SyncProvider;
  /** What is synced, for the owner: calendar host, HelloAsso page, Google listing name. */
  label: string;
  /** ISO date of the last successful sync. */
  lastSyncAt: string | null;
  /** SyncErrorCode of the last attempt, null when it worked. */
  error: string | null;
  /** Google: connected but the listing isn't picked yet. */
  choose?: boolean;
}

/** Fields each block type takes from the outside service (not editable by hand while synced). */
export const SYNCED_FIELDS: Record<string, string[]> = {
  events: ["events"],
  hours: ["hours", "closures"],
};

export const PROVIDERS_BY_TYPE: Record<string, SyncProvider[]> = {
  events: ["ical", "helloasso"],
  hours: ["google"],
};

export function parseSyncMarker(metadata: unknown): SyncMarker | null {
  const s = (metadata as { sync?: unknown } | null)?.sync as Partial<SyncMarker> | undefined;
  if (!s || typeof s !== "object" || !["ical", "helloasso", "google"].includes(s.provider as string)) return null;
  return {
    provider: s.provider as SyncProvider,
    label: typeof s.label === "string" ? s.label : "",
    lastSyncAt: typeof s.lastSyncAt === "string" ? s.lastSyncAt : null,
    error: typeof s.error === "string" ? s.error : null,
    choose: s.choose === true,
  };
}

/** Metadata without its sync status (export/import, disconnect). */
export function withoutSync<T>(metadata: T): T {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return metadata;
  const rest = { ...(metadata as Record<string, unknown>) };
  delete rest.sync;
  return rest as T;
}

/**
 * Metadata sent by the editor, with the synced fields and the sync status
 * taken back from the stored block: while a block is synced, only what the
 * service doesn't provide (title, time zone…) can be changed by hand.
 */
export function keepSyncedFields(type: string, stored: unknown, incoming: Record<string, unknown>): Record<string, unknown> {
  const prev = (stored && typeof stored === "object" ? stored : {}) as Record<string, unknown>;
  if (!parseSyncMarker(prev)) return withoutSync(incoming);
  const out: Record<string, unknown> = { ...incoming, sync: prev.sync };
  for (const f of SYNCED_FIELDS[type] ?? []) {
    if (f in prev) out[f] = prev[f];
  }
  return out;
}

/** Hours of automatic refresh. */
export const SYNC_INTERVAL_HOURS = 6;
