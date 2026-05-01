import { db } from "@/lib/db";

export async function uniqueUsername(email: string): Promise<string> {
  const base =
    email.split("@")[0].toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 20) || "user";
  let username = base;
  for (let i = 1; await db.user.findUnique({ where: { username } }); i++) {
    username = `${base}${i}`;
  }
  return username;
}
