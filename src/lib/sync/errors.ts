/**
 * Why a sync failed, as a short code. The dashboard turns it into a plain
 * sentence (messages/*.json, "sync.errors.*"), never a technical message.
 */
export type SyncErrorCode =
  | "unreachable" // the link/service didn't answer
  | "invalid" // the link isn't a calendar / the page doesn't exist
  | "not_found" // HelloAsso organisation or Google listing not found
  | "auth" // Google access revoked or expired: reconnect
  | "api_access" // Google refused the API call (project not approved yet)
  | "premium" // subscription ended: auto-sync paused
  | "not_configured"; // the instance has no credentials for this service

export class SyncError extends Error {
  constructor(public code: SyncErrorCode, detail?: string) {
    super(detail ? `${code}: ${detail}` : code);
  }
}

export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;
