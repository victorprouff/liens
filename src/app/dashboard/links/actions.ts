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
