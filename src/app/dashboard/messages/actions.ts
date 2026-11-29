"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export async function deleteMessageAction(id: string): Promise<void> {
  const session = await auth();
  if (!session) return;
  await db.contactMessage.deleteMany({ where: { id, userId: session.user.id } });
  revalidatePath("/dashboard", "layout");
}
