"use server";

import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { after } from "next/server";
import { db } from "@/lib/db";
import { revalidateProfileOf } from "@/lib/public-profile";
import { clientIpKey, rateLimit } from "@/lib/rate-limit";
import { getAppUrl } from "@/lib/app-url";
import { isStrongPassword } from "@/lib/password";
import { dropEmailChangeRequests } from "@/lib/email-change";
import { awaitsEmailCheck } from "@/lib/email-check";
import { consumePasswordResetToken, createPasswordResetToken } from "@/lib/password-reset";
import { sendPasswordChangedEmail, sendPasswordResetEmail } from "@/lib/security-email";

export type ForgotState = { sent: true } | { error: string } | null;

/**
 * Sends a link to choose a new password. The answer is the same whether the
 * address has an account or not, so nobody can find out who is registered.
 */
export async function requestPasswordResetAction(_prev: ForgotState, formData: FormData): Promise<ForgotState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email.includes("@") || email.length > 254) return { error: "invalidEmail" };

  const byIp = rateLimit(`reset:ip:${clientIpKey(await headers())}`, 5, 60 * 60_000);
  const byEmail = rateLimit(`reset:email:${email}`, 3, 60 * 60_000);
  if (!byIp.allowed) return { error: "rateLimited" };
  if (!byEmail.allowed) return { sent: true };

  const user = await db.user.findUnique({ where: { email }, select: { id: true, email: true, language: true, isActive: true } });
  if (user?.isActive) {
    try {
      const token = await createPasswordResetToken(user.id);
      await sendPasswordResetEmail({
        email: user.email,
        language: user.language,
        url: `${getAppUrl()}/reset-password?token=${encodeURIComponent(token)}`,
      });
    } catch (err) {
      console.error("[password-reset] email failed:", err);
    }
  }
  return { sent: true };
}

export type ResetState = { success: true } | { error: string } | null;

export async function resetPasswordAction(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const token = String(formData.get("token") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirmPassword") ?? "");

  if (!rateLimit(`reset:submit:${clientIpKey(await headers())}`, 10, 10 * 60_000).allowed) return { error: "rateLimited" };
  if (!isStrongPassword(password)) return { error: "passwordTooShort" };
  if (password !== confirm) return { error: "passwordMismatch" };

  const userId = await consumePasswordResetToken(token);
  if (!userId) return { error: "invalidToken" };

  const passwordHash = await bcrypt.hash(password, 10);
  // Opening the link proves the address belongs to the account.
  // New session version: every device signed in with the old password is signed out.
  const user = await db.user.update({
    where: { id: userId },
    data: { passwordHash, sessionVersion: { increment: 1 } },
    select: { email: true, language: true, emailVerified: true, emailCheckRequired: true },
  });
  // A change of address or a passkey being added before the reset must not outlive it.
  await dropEmailChangeRequests(userId, user.email);
  await db.webAuthnChallenge.deleteMany({ where: { userId } });
  if (awaitsEmailCheck(user)) {
    // Until now nobody had proved the address was theirs: whoever signed up with
    // it may be someone else. Only the new password opens the account from here.
    await db.$transaction([
      db.passkey.deleteMany({ where: { userId } }),
      db.apiKey.deleteMany({ where: { userId } }),
      db.oAuthCode.deleteMany({ where: { userId } }),
    ]);
  }
  if (!user.emailVerified) {
    await db.user.update({ where: { id: userId }, data: { emailVerified: new Date() } });
    // A page waiting for this confirmation goes online. After the response:
    // doing it now would reload this screen, whose link is already used up.
    after(() => revalidateProfileOf(userId));
  }
  sendPasswordChangedEmail({ email: user.email, language: user.language });
  return { success: true };
}
