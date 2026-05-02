"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/lib/auth";
import { db } from "@/lib/db";

export type SettingsState = { error: string } | { success: string } | null;

export async function changeEmailAction(
  _prev: SettingsState,
  formData: FormData
): Promise<SettingsState> {
  const session = await auth();
  if (!session) redirect("/login");

  const email = (formData.get("email") as string).trim().toLowerCase();
  const password = formData.get("password") as string;

  if (!email.includes("@")) return { error: "invalidEmail" };

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { passwordHash: true },
  });
  if (!user) redirect("/login");

  if (user.passwordHash) {
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) return { error: "invalidPassword" };
  }

  const taken = await db.user.findUnique({ where: { email } });
  if (taken && taken.id !== session.user.id) return { error: "emailTaken" };

  await db.user.update({ where: { id: session.user.id }, data: { email } });
  return { success: "emailUpdated" };
}

export async function changePasswordAction(
  _prev: SettingsState,
  formData: FormData
): Promise<SettingsState> {
  const session = await auth();
  if (!session) redirect("/login");

  const currentPassword = formData.get("currentPassword") as string;
  const newPassword = formData.get("newPassword") as string;
  const confirmPassword = formData.get("confirmPassword") as string;

  if (newPassword.length < 8) return { error: "passwordTooShort" };
  if (newPassword !== confirmPassword) return { error: "passwordMismatch" };

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { passwordHash: true },
  });
  if (!user) redirect("/login");

  if (user.passwordHash) {
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) return { error: "invalidCurrentPassword" };
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await db.user.update({ where: { id: session.user.id }, data: { passwordHash } });
  return { success: "passwordUpdated" };
}

export async function deleteAccountAction() {
  const session = await auth();
  if (!session) redirect("/login");

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { createdAt: true, language: true },
  });
  if (!user) redirect("/login");

  await db.$transaction([
    db.deletedUser.create({
      data: { joinedAt: user.createdAt, language: user.language },
    }),
    db.user.delete({ where: { id: session.user.id } }),
  ]);

  await signOut({ redirectTo: "/login" });
}
