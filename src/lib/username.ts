import { db } from "@/lib/db";
import { RESERVED_USERNAMES } from "@/lib/reserved-usernames";

export async function uniqueUsername(email: string): Promise<string> {
  const base =
    email.split("@")[0].toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 20) || "user";
  let username = base;
  let i = 1;
  while (
    RESERVED_USERNAMES.has(username) ||
    (await db.user.findUnique({ where: { username } }))
  ) {
    username = `${base}${i++}`;
  }
  return username;
}
