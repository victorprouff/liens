"use server";

import { revalidateProfileOf } from "@/lib/public-profile";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { isExampleBlock } from "@/lib/example-blocks";

/** Removes the example blocks still untouched. Returns the ids removed. */
export async function deleteExampleBlocksAction(): Promise<string[]> {
  const session = await auth();
  if (!session) return [];

  const links = await db.link.findMany({
    where: { userId: session.user.id },
    select: { id: true, type: true, title: true, url: true, metadata: true, isExample: true },
  });
  const ids = links.filter(isExampleBlock).map((l) => l.id);
  if (ids.length === 0) return [];
  await db.link.deleteMany({ where: { userId: session.user.id, id: { in: ids } } });
  await revalidateProfileOf(session.user.id);
  return ids;
}

export async function dismissOnboardingAction() {
  const session = await auth();
  if (!session) return;

  await db.user.update({ where: { id: session.user.id }, data: { onboardingDismissed: true } });
}
