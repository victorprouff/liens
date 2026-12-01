import { createHash, randomBytes } from "node:crypto";
import { db } from "@/lib/db";

/**
 * Password reset tokens, stored in Auth.js's VerificationToken table:
 * identifier "password-reset:<userId>", token = SHA-256 of the secret sent
 * by email (the secret itself is never stored). One hour, single use.
 */
const PREFIX = "password-reset:";
const TTL_MS = 60 * 60_000;

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createPasswordResetToken(userId: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const identifier = `${PREFIX}${userId}`;
  await db.verificationToken.deleteMany({
    where: { OR: [{ identifier }, { identifier: { startsWith: PREFIX }, expires: { lt: new Date() } }] },
  });
  await db.verificationToken.create({ data: { identifier, token: hash(token), expires: new Date(Date.now() + TTL_MS) } });
  return token;
}

/** The account a valid token belongs to, without using it up (for the reset page). */
export async function peekPasswordResetToken(token: string): Promise<string | null> {
  if (!token || token.length > 100) return null;
  const row = await db.verificationToken.findUnique({ where: { token: hash(token) } });
  if (!row || !row.identifier.startsWith(PREFIX) || row.expires < new Date()) return null;
  return row.identifier.slice(PREFIX.length);
}

/** Uses up a token: the account ID once, then null. */
export async function consumePasswordResetToken(token: string): Promise<string | null> {
  const userId = await peekPasswordResetToken(token);
  if (!userId) return null;
  const { count } = await db.verificationToken.deleteMany({ where: { token: hash(token), identifier: `${PREFIX}${userId}` } });
  return count === 1 ? userId : null;
}
