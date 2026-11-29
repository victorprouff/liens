"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getPremiumStatus } from "@/lib/premium";
import { rateLimit } from "@/lib/rate-limit";
import {
  checkDns,
  checkHttps,
  isCustomDomainsEnabled,
  newVerifyToken,
  normalizeHostname,
  removeTraefikRoute,
  writeTraefikRoute,
} from "@/lib/custom-domain";

export type DomainActionResult = { ok: true } | { ok: false; error: string };

async function premiumUser(): Promise<{ id: string; username: string } | null> {
  if (!isCustomDomainsEnabled()) return null;
  const session = await auth();
  if (!session) return null;
  if (!(await getPremiumStatus(session.user.id))) return null;
  return db.user.findUnique({ where: { id: session.user.id }, select: { id: true, username: true } });
}

/** Sets (or replaces) the custom domain of the current user. */
export async function saveDomainAction(input: string): Promise<DomainActionResult> {
  const user = await premiumUser();
  if (!user) return { ok: false, error: "premium" };
  if (!rateLimit(`domain-save:${user.id}`, 10, 60 * 60_000).allowed) return { ok: false, error: "rateLimited" };

  const parsed = normalizeHostname(input);
  if (!parsed.ok) return { ok: false, error: parsed.error };

  const existing = await db.customDomain.findUnique({ where: { userId: user.id } });
  if (existing?.hostname === parsed.hostname) return { ok: true };

  const taken = await db.customDomain.findFirst({
    where: { hostname: parsed.hostname, status: { not: "pending" }, userId: { not: user.id } },
    select: { id: true },
  });
  if (taken) return { ok: false, error: "taken" };

  if (existing) {
    if (existing.status !== "pending") await removeTraefikRoute(existing.hostname);
    await db.customDomain.delete({ where: { id: existing.id } });
  }
  await db.customDomain.create({
    data: { userId: user.id, hostname: parsed.hostname, verifyToken: newVerifyToken() },
  });
  revalidatePath("/dashboard/share");
  return { ok: true };
}

/**
 * Checks the DNS records, then the HTTPS certificate. Each step moves the
 * domain forward: pending → provisioning (DNS ok, route written) → active.
 */
export async function verifyDomainAction(): Promise<DomainActionResult> {
  const user = await premiumUser();
  if (!user) return { ok: false, error: "premium" };
  if (!rateLimit(`domain-verify:${user.id}`, 20, 10 * 60_000).allowed) return { ok: false, error: "rateLimited" };

  const domain = await db.customDomain.findUnique({ where: { userId: user.id } });
  if (!domain) return { ok: false, error: "noDomain" };
  const now = new Date();

  if (domain.status === "pending") {
    const dns = await checkDns(domain.hostname, domain.verifyToken);
    const error = !dns.txtOk ? "txt" : dns.routing !== "ok" ? dns.routing : null;
    if (error) {
      await db.customDomain.update({ where: { id: domain.id }, data: { lastCheckedAt: now, lastError: error } });
      revalidatePath("/dashboard/share");
      return { ok: false, error };
    }

    const taken = await db.customDomain.findFirst({
      where: { hostname: domain.hostname, status: { not: "pending" }, userId: { not: user.id } },
      select: { id: true },
    });
    if (taken) return { ok: false, error: "taken" };

    try {
      await writeTraefikRoute(domain.hostname, user.username);
    } catch (err) {
      console.error("[custom-domain] cannot write Traefik route", err);
      await db.customDomain.update({ where: { id: domain.id }, data: { lastCheckedAt: now, lastError: "server" } });
      revalidatePath("/dashboard/share");
      return { ok: false, error: "server" };
    }
    await db.customDomain.update({
      where: { id: domain.id },
      data: { status: "provisioning", verifiedAt: now, lastCheckedAt: now, lastError: null },
    });
  }

  if (domain.status !== "active") {
    const https = await checkHttps(domain.hostname);
    await db.customDomain.update({
      where: { id: domain.id },
      data: https
        ? { status: "active", activatedAt: now, lastCheckedAt: now, lastError: null }
        : { lastCheckedAt: now, lastError: "certificate" },
    });
    revalidatePath("/dashboard/share");
    if (!https) return { ok: false, error: "certificate" };
  }

  return { ok: true };
}

export async function removeDomainAction(): Promise<DomainActionResult> {
  if (!isCustomDomainsEnabled()) return { ok: false, error: "premium" };
  const session = await auth();
  if (!session) return { ok: false, error: "premium" };
  // No Premium check: an expired subscriber can still remove their domain.
  const domain = await db.customDomain.findUnique({ where: { userId: session.user.id } });
  if (domain) {
    if (domain.status !== "pending") await removeTraefikRoute(domain.hostname);
    await db.customDomain.delete({ where: { id: domain.id } });
  }
  revalidatePath("/dashboard/share");
  return { ok: true };
}
