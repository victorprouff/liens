import { db } from "@/lib/db";

export async function isRegistrationOpen(): Promise<boolean> {
  if (process.env.MULTI_TENANT === "true") return true;
  const existing = await db.user.findFirst({ select: { id: true } });
  return !existing;
}
