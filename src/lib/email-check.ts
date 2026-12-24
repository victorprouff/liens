import { db } from "@/lib/db";
import { getAppUrl } from "@/lib/app-url";
import { createEmailChangeToken } from "@/lib/email-change";
import { sendSignupConfirmEmail } from "@/lib/security-email";

/**
 * Email confirmation at sign-up (liens.app only): the page goes online once
 * the link sent to the address was used, which keeps out fake accounts made
 * for backlinks. The dashboard works in the meantime. Accounts created before
 * this check have emailCheckRequired = false and are not concerned.
 */
export function emailCheckAtSignup(): boolean {
  return process.env.MULTI_TENANT === "true";
}

/** The address must be confirmed before the page goes online. */
export function awaitsEmailCheck(user: { emailCheckRequired: boolean; emailVerified: Date | null }): boolean {
  return user.emailCheckRequired && !user.emailVerified;
}

/** Accounts whose page can be seen by visitors. */
export const ONLINE_ACCOUNT = {
  isActive: true,
  NOT: { emailCheckRequired: true, emailVerified: null },
} as const;

/** Sends the confirmation link; a new one replaces the previous one. Throws when the email can't be sent. */
export async function sendSignupCheck(userId: string): Promise<void> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { email: true, language: true } });
  if (!user) return;
  // Same tokens as an email change, towards the address the account already has.
  const token = await createEmailChangeToken(userId, user.email);
  await sendSignupConfirmEmail({ ...user, url: `${getAppUrl()}/confirm-email?token=${token}` });
}
