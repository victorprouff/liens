import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";

/**
 * Google tokens are stored encrypted (AES-256-GCM, key derived from
 * AUTH_SECRET): a database dump alone doesn't give access to anyone's listing.
 */

function secret(): string {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET is not set");
  return s;
}

const key = () => createHash("sha256").update(`liens-sync-tokens:${secret()}`).digest();

export function encryptToken(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), data.toString("base64url")].join(".");
}

export function decryptToken(stored: string): string | null {
  const [v, iv, tag, data] = stored.split(".");
  if (v !== "v1" || !iv || !tag || !data) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/** Signed OAuth "state": ties Google's answer to the user and block that asked (valid 15 min). */
export function signState(userId: string, linkId: string, now = Date.now()): string {
  const payload = `${userId}.${linkId}.${now}`;
  const sig = createHmac("sha256", secret()).update(`sync-state:${payload}`).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyState(state: string, now = Date.now()): { userId: string; linkId: string } | null {
  const parts = state.split(".");
  if (parts.length !== 4) return null;
  const [userId, linkId, ts, sig] = parts;
  const expected = createHmac("sha256", secret()).update(`sync-state:${userId}.${linkId}.${ts}`).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  if (!(now - Number(ts) < 15 * 60_000 && now >= Number(ts) - 60_000)) return null;
  return { userId, linkId };
}
