import { createHash, randomBytes } from "node:crypto";
import { db } from "@/lib/db";

/**
 * Email change tokens, stored in Auth.js's VerificationToken table like the
 * password reset ones: identifier "email-change:<userId>:<new email>", token =
 * SHA-256 of the secret sent to the new address (never stored). 24 hours,
 * single use. The account keeps its current address until the link is used.
 */
const PREFIX = "email-change:";
const TTL_MS = 24 * 60 * 60_000;

const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const userPrefix = (userId: string) => `${PREFIX}${userId}:`;

/** New request: replaces any pending one for the account. */
export async function createEmailChangeToken(userId: string, newEmail: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await db.verificationToken.deleteMany({
    where: { OR: [{ identifier: { startsWith: userPrefix(userId) } }, { identifier: { startsWith: PREFIX }, expires: { lt: new Date() } }] },
  });
  await db.verificationToken.create({
    data: { identifier: `${userPrefix(userId)}${newEmail}`, token: hash(token), expires: new Date(Date.now() + TTL_MS) },
  });
  return token;
}

function parse(identifier: string): { userId: string; email: string } | null {
  if (!identifier.startsWith(PREFIX)) return null;
  const rest = identifier.slice(PREFIX.length);
  const sep = rest.indexOf(":");
  if (sep <= 0) return null;
  return { userId: rest.slice(0, sep), email: rest.slice(sep + 1) };
}

/** The change a valid token stands for, without using it up (for the confirmation page). */
export async function peekEmailChangeToken(token: string): Promise<{ userId: string; email: string } | null> {
  if (!token || token.length > 100) return null;
  const row = await db.verificationToken.findUnique({ where: { token: hash(token) } });
  if (!row || row.expires < new Date()) return null;
  return parse(row.identifier);
}

/** Uses up a token: the change once, then null. */
export async function consumeEmailChangeToken(token: string): Promise<{ userId: string; email: string } | null> {
  const change = await peekEmailChangeToken(token);
  if (!change) return null;
  const { count } = await db.verificationToken.deleteMany({ where: { token: hash(token), identifier: { startsWith: PREFIX } } });
  return count === 1 ? change : null;
}

/** The address waiting for confirmation, if any (shown in Settings). */
export async function pendingEmailChange(userId: string): Promise<string | null> {
  const row = await db.verificationToken.findFirst({
    where: { identifier: { startsWith: userPrefix(userId) }, expires: { gt: new Date() } },
    select: { identifier: true },
  });
  const email = row ? (parse(row.identifier)?.email ?? null) : null;
  if (!email) return null;
  // Same address as the account: that's the sign-up check (lib/email-check.ts), not a change.
  const user = await db.user.findUnique({ where: { id: userId }, select: { email: true } });
  return user?.email === email ? null : email;
}

/**
 * Drops the requests for another address, when the password changes: whoever
 * asked may be the person the new password is meant to lock out. The sign-up
 * check (link towards the account's own address) is kept.
 */
export async function dropEmailChangeRequests(userId: string, currentEmail: string): Promise<void> {
  await db.verificationToken.deleteMany({
    where: { identifier: { startsWith: userPrefix(userId), not: `${userPrefix(userId)}${currentEmail}` } },
  });
}

/** Drops the pending request (the person cancelled it). */
export async function cancelEmailChange(userId: string): Promise<void> {
  await db.verificationToken.deleteMany({ where: { identifier: { startsWith: userPrefix(userId) } } });
}
