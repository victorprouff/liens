"use server";

import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { uniqueUsername } from "@/lib/username";

export type RegisterState = { error: string } | { success: true } | null;

export async function registerAction(
  _prev: RegisterState,
  formData: FormData
): Promise<RegisterState> {
  const email = (formData.get("email") as string).trim().toLowerCase();
  const password = formData.get("password") as string;
  const confirm = formData.get("confirmPassword") as string;

  if (password.length < 8) return { error: "errorPasswordTooShort" };
  if (password !== confirm) return { error: "errorPasswordMismatch" };

  const isMultiTenant = process.env.MULTI_TENANT === "true";
  if (!isMultiTenant && (await db.user.count()) > 0) {
    return { error: "errorRegistrationClosed" };
  }

  const existing = await db.user.findUnique({ where: { email } });
  if (existing) return { error: "errorEmailTaken" };

  const [username, passwordHash] = await Promise.all([
    uniqueUsername(email),
    bcrypt.hash(password, 10),
  ]);

  await db.user.create({ data: { email, username, passwordHash } });

  return { success: true };
}
