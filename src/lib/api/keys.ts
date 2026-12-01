import { createHash, randomBytes } from "crypto";
import { db } from "@/lib/db";

/**
 * Personal API keys (Premium).
 *
 * A key looks like `lk_<43 base64url chars>` (256 bits of randomness). Only
 * its SHA-256 hash is stored: a database leak does not leak usable keys, and
 * a plain hash is enough because the key is random (no dictionary to brute).
 */

export const API_KEY_PREFIX = "lk_";
/** Keys per account: plenty for one key per tool (n8n, agent, script…). */
export const MAX_API_KEYS = 10;

export function hashApiKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export function generateApiKey(): { key: string; hash: string; prefix: string } {
  const key = API_KEY_PREFIX + randomBytes(32).toString("base64url");
  return { key, hash: hashApiKey(key), prefix: key.slice(0, 8) };
}

/** Reads `Authorization: Bearer lk_…` (or `X-API-Key: lk_…`). */
export function apiKeyFromHeaders(headers: Headers): string | null {
  const auth = headers.get("authorization");
  const raw = auth?.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : headers.get("x-api-key")?.trim();
  return raw && raw.startsWith(API_KEY_PREFIX) && raw.length < 100 ? raw : null;
}

export interface ApiKeyOwner {
  keyId: string;
  keyName: string;
  scopes: string[];
  userId: string;
  username: string;
  isPremium: boolean;
}

/** The key's owner, or null for an unknown key or a deactivated account. */
export async function findApiKeyOwner(key: string): Promise<ApiKeyOwner | null> {
  const row = await db.apiKey.findUnique({
    where: { keyHash: hashApiKey(key) },
    select: { id: true, name: true, scopes: true, lastUsedAt: true, expiresAt: true, user: { select: { id: true, username: true, isActive: true, isPremium: true } } },
  });
  if (!row || !row.user.isActive) return null;
  // OAuth access tokens expire (personal keys have no expiry).
  if (row.expiresAt && row.expiresAt < new Date()) return null;
  // "Last used" only needs minute precision: avoid one write per request.
  if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > 60_000) {
    await db.apiKey.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } }).catch(() => {});
  }
  return { keyId: row.id, keyName: row.name, scopes: row.scopes, userId: row.user.id, username: row.user.username, isPremium: row.user.isPremium };
}
