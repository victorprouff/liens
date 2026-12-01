import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { getAppUrl } from "@/lib/app-url";

/**
 * Passkeys (WebAuthn).
 *
 * The relying party is the app's own host (liens.app in prod, the dev domain
 * on the dev environment, localhost locally), read from APP_URL at runtime.
 * Every response is checked against that exact origin: a passkey can't be
 * used from a profile subdomain (demo.liens.app) or a custom domain, which
 * run user content and never show the login page.
 */
export function relyingParty() {
  const url = new URL(getAppUrl("http://localhost:3000"));
  return { rpID: url.hostname, rpName: "liens.app", origin: url.origin };
}

/** Passkeys must prove the person is there (Face ID, fingerprint, PIN, master password). */
export const USER_VERIFICATION = "required" as const;

const CHALLENGE_TTL_MS = 5 * 60_000;

type ChallengeType = "registration" | "authentication";

/**
 * Creates a single-use challenge (and drops the expired ones). Returns its
 * raw bytes, to pass as `challenge` to SimpleWebAuthn (a string would be
 * re-encoded); the browser sends back the base64url form stored here.
 */
export async function createChallenge(type: ChallengeType, userId: string | null): Promise<Uint8Array<ArrayBuffer>> {
  const challenge = randomBytes(32).toString("base64url");
  await db.webAuthnChallenge.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  await db.webAuthnChallenge.create({
    data: { challenge, type, userId, expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS) },
  });
  return new Uint8Array(Buffer.from(challenge, "base64url"));
}

/**
 * Consumes a challenge: true only once, before it expires, for the right
 * flow and (registration) the right user. Used as `expectedChallenge`.
 */
export async function consumeChallenge(challenge: string, type: ChallengeType, userId: string | null): Promise<boolean> {
  if (typeof challenge !== "string" || challenge.length > 200) return false;
  const { count } = await db.webAuthnChallenge.deleteMany({
    where: { challenge, type, userId, expiresAt: { gt: new Date() } },
  });
  return count === 1;
}

/**
 * Names of the most common passkey providers, by AAGUID, so the list in
 * Settings says "Bitwarden" or "iCloud Keychain" instead of a random ID.
 * Source: passkey-authenticator-aaguids (community list).
 */
const PROVIDERS: Record<string, string> = {
  "d548826e-79b4-db40-a3d8-11116f7e8349": "Bitwarden",
  "fbfc3007-154e-4ecc-8c0b-6e020557d7bd": "iCloud Keychain",
  "dd4ec289-e01d-41c9-bb89-70fa845d4bf2": "iCloud Keychain",
  "ea9b8d66-4d01-1d21-3ce4-b6b48cb575d4": "Google Password Manager",
  "adce0002-35bc-c60a-648b-0b25f1f05503": "Chrome",
  "08987058-cadc-4b81-b6e1-30de50dcbe96": "Windows Hello",
  "9ddd1817-af5a-4672-a2b9-3e3dd95000a9": "Windows Hello",
  "6028b017-b1d4-4c02-b4b3-afcdafc96bb2": "Windows Hello",
  "bada5566-a7aa-401f-bd96-45619a55120d": "1Password",
  "b84e4048-15dc-4dd0-8640-f4f60813c8af": "NordPass",
  "531126d6-e717-415c-9320-3d9aa6981239": "Dashlane",
  "50726f74-6f6e-5061-7373-50726f746f6e": "Proton Pass",
  "53414d53-554e-4700-0000-000000000000": "Samsung Pass",
  "0ea242b4-43c4-4a1b-8b17-dd6d0b6baec6": "Keeper",
  "fdb141b2-5d84-443e-8a35-4698c205a502": "KeePassXC",
  "f3809540-7f14-49c1-a8b3-8f813b225541": "Enpass",
  "b5397666-4885-aa6b-cebf-e52262a439a2": "Chromium",
};

/** A readable default name for a new passkey. */
export function passkeyName(aaguid: string | undefined, userAgent: string | null): string {
  const provider = aaguid ? PROVIDERS[aaguid.toLowerCase()] : undefined;
  if (provider) return provider;
  const ua = userAgent ?? "";
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad/.test(ua)) return "iPad";
  if (/Android/.test(ua)) return "Android";
  if (/Macintosh|Mac OS X/.test(ua)) return "Mac";
  if (/Windows/.test(ua)) return "Windows";
  if (/Linux/.test(ua)) return "Linux";
  return "Passkey";
}

export const PASSKEY_NAME_MAX = 60;
export const MAX_PASSKEYS_PER_USER = 20;
