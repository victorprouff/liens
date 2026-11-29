"use server";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export async function dismissExampleLinksAction() {
  const session = await auth();
  if (!session) return;

  await db.link.updateMany({
    where: { userId: session.user.id, isExample: true },
    data: { isExample: false },
  });
}

export async function dismissOnboardingAction() {
  const session = await auth();
  if (!session) return;

  await db.user.update({ where: { id: session.user.id }, data: { onboardingDismissed: true } });
}
