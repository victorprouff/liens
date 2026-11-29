"use server";

import { revalidateProfile, revalidateProfileOf } from "@/lib/public-profile";
import { revalidatePath } from "next/cache";
import { removeUserDomainRoute } from "@/lib/custom-domain";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { sendMail, adminEmail } from "@/lib/mailer";
import { PREMIUM_THEME_IDS, type ThemeId } from "@/lib/themes";
import { cancelSubscriptionNow } from "@/lib/paddle";

export async function togglePremium(userId: string) {
  await requireAdmin();
  const user = await db.user.findUnique({ where: { id: userId }, select: { isPremium: true, theme: true } });
  if (!user) return;

  const newIsPremium = !user.isPremium;
  const shouldResetTheme = !newIsPremium && PREMIUM_THEME_IDS.has(user.theme as ThemeId);

  await db.user.update({
    where: { id: userId },
    data: {
      isPremium: newIsPremium,
      ...(shouldResetTheme && { theme: "default" }),
    },
  });
  await revalidateProfileOf(userId);
  revalidatePath("/dashboard/admin");
}

export async function toggleAdmin(userId: string) {
  const { userId: currentUserId } = await requireAdmin();
  if (userId === currentUserId) return;
  const user = await db.user.findUnique({ where: { id: userId }, select: { isAdmin: true } });
  if (!user) return;
  await db.user.update({ where: { id: userId }, data: { isAdmin: !user.isAdmin } });
  revalidatePath("/dashboard/admin");
}

export async function toggleActive(userId: string) {
  const { userId: currentUserId } = await requireAdmin();
  if (userId === currentUserId) return;
  const user = await db.user.findUnique({ where: { id: userId }, select: { isActive: true } });
  if (!user) return;
  await db.user.update({ where: { id: userId }, data: { isActive: !user.isActive } });
  await revalidateProfileOf(userId);
  revalidatePath("/dashboard/admin");
}

export async function deleteUser(userId: string) {
  const { userId: currentUserId } = await requireAdmin();
  if (userId === currentUserId) return;

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { email: true, username: true, createdAt: true, language: true, paddleSubscriptionId: true, subscriptionStatus: true },
  });
  if (!user) return;

  if (user.subscriptionStatus !== "canceled") await cancelSubscriptionNow(user.paddleSubscriptionId);

  await removeUserDomainRoute(userId);

  await db.$transaction([
    db.deletedUser.create({
      data: { joinedAt: user.createdAt, language: user.language },
    }),
    db.user.delete({ where: { id: userId } }),
  ]);
  revalidateProfile(user.username);

  if (adminEmail) {
    sendMail({
      to: adminEmail,
      subject: "Compte supprimé — liens.app",
      text: `Un compte vient d'être supprimé (suppression admin) :\n\nEmail : ${user.email}\nPseudo : ${user.username}`,
    }).catch(() => {});
  }

  revalidatePath("/dashboard/admin");
}
