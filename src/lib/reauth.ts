import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { passkeyReauthOptions, verifyPasskeyReauth } from "@/lib/passkey-reauth";
import { rateLimit } from "@/lib/rate-limit";

/**
 * Proof that the person at the keyboard owns the account, asked again before
 * anything that changes how to sign in (email, password, new passkey): an open
 * session alone must not be enough to take the account over.
 *
 * Password when the account has one, otherwise one of its passkeys. An account
 * with neither (former magic link account) goes through "forgot password".
 */
export type ReauthProof = { password?: unknown; passkeyResponse?: unknown };
export type ReauthError = "invalidPassword" | "emailPasskeyFailed" | "reauthRateLimited" | "reauthNoMethod";

/** Null when the proof is good, otherwise the message to show. */
export async function checkReauth(userId: string, proof: ReauthProof): Promise<ReauthError | null> {
  if (!rateLimit(`reauth:${userId}`, 10, 15 * 60_000).allowed) return "reauthRateLimited";

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true, _count: { select: { passkeys: true } } },
  });
  if (!user) return "reauthNoMethod";

  if (user.passwordHash) {
    const password = typeof proof.password === "string" ? proof.password : "";
    return password && (await bcrypt.compare(password, user.passwordHash)) ? null : "invalidPassword";
  }
  if (user._count.passkeys === 0) return "reauthNoMethod";
  return (await verifyPasskeyReauth(proof.passkeyResponse, userId)) ? null : "emailPasskeyFailed";
}

/** Options of the passkey prompt for accounts without a password (null: none, or too many requests). */
export async function reauthPasskeyOptions(userId: string) {
  if (!rateLimit(`reauth:options:${userId}`, 20, 15 * 60_000).allowed) return null;
  return passkeyReauthOptions(userId);
}
