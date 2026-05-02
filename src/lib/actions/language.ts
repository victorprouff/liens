"use server";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

const VALID_LOCALES = ["fr", "en", "es", "de", "it"];

export async function updateLanguage(language: string) {
  if (!VALID_LOCALES.includes(language)) return;
  const session = await auth();
  if (!session) return;
  await db.user.update({
    where: { id: session.user.id },
    data: { language },
  });
}
