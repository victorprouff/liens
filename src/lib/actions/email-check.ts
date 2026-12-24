"use server";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { awaitsEmailCheck, sendSignupCheck } from "@/lib/email-check";
import { rateLimit } from "@/lib/rate-limit";

export async function resendSignupCheckAction(): Promise<"sent" | "rateLimited" | "failed"> {
  const session = await auth();
  if (!session) return "failed";
  const user = await db.user.findUnique({ where: { id: session.user.id }, select: { emailCheckRequired: true, emailVerified: true } });
  if (!user) return "failed";
  if (!awaitsEmailCheck(user)) return "sent";
  if (!rateLimit(`signup-check:${session.user.id}`, 3, 60 * 60_000).allowed) return "rateLimited";
  try {
    await sendSignupCheck(session.user.id);
    return "sent";
  } catch (err) {
    console.error("[email-check] not sent:", err);
    return "failed";
  }
}
