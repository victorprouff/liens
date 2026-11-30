"use server";

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { MAX_EXCLUDED_IPS, normalizeExcludedIp } from "@/lib/excluded-ips";

export type ExcludedIpsResult = { ok: true; ips: string[] } | { ok: false; error: "invalid" | "max" };

/** Replaces the owner's list of IPs / ranges excluded from statistics. */
export async function saveExcludedIpsAction(entries: string[]): Promise<ExcludedIpsResult> {
  const session = await auth();
  if (!session) redirect("/login");
  const ips: string[] = [];
  for (const entry of entries.slice(0, MAX_EXCLUDED_IPS + 1)) {
    if (!entry.trim()) continue;
    const ip = normalizeExcludedIp(entry);
    if (!ip) return { ok: false, error: "invalid" };
    if (!ips.includes(ip)) ips.push(ip);
  }
  if (ips.length > MAX_EXCLUDED_IPS) return { ok: false, error: "max" };
  await db.user.update({ where: { id: session.user.id }, data: { excludedIps: ips } });
  return { ok: true, ips };
}
