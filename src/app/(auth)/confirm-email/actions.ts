"use server";

import { headers } from "next/headers";
import { db } from "@/lib/db";
import { clientIpKey, rateLimit } from "@/lib/rate-limit";
import { consumeEmailChangeToken } from "@/lib/email-change";
import { sendEmailChangedNotice } from "@/lib/security-email";

export type ConfirmEmailState = { success: true; email: string } | { error: string } | null;

/** Opening the link proves the new address works: the account switches to it. */
export async function confirmEmailChangeAction(_prev: ConfirmEmailState, formData: FormData): Promise<ConfirmEmailState> {
  if (!rateLimit(`email-change:confirm:${clientIpKey(await headers())}`, 10, 10 * 60_000).allowed) return { error: "rateLimited" };

  const change = await consumeEmailChangeToken(String(formData.get("token") ?? ""));
  if (!change) return { error: "invalidToken" };

  const user = await db.user.findUnique({ where: { id: change.userId }, select: { email: true, language: true, isActive: true } });
  if (!user?.isActive) return { error: "invalidToken" };

  // Someone may have signed up with that address since the request.
  const taken = await db.user.findUnique({ where: { email: change.email }, select: { id: true } });
  if (taken && taken.id !== change.userId) return { error: "emailTaken" };

  try {
    await db.$transaction([
      db.user.update({ where: { id: change.userId }, data: { email: change.email, emailVerified: new Date() } }),
      // Reset links already sent to the old address must stop working.
      db.verificationToken.deleteMany({ where: { identifier: `password-reset:${change.userId}` } }),
    ]);
  } catch {
    return { error: "emailTaken" };
  }

  if (user.email !== change.email) sendEmailChangedNotice({ email: user.email, newEmail: change.email, language: user.language });
  return { success: true, email: change.email };
}
