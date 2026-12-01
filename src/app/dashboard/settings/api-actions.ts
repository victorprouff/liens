"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getPremiumStatus } from "@/lib/premium";
import { generateApiKey, MAX_API_KEYS } from "@/lib/api/keys";
import { normalizeScopes } from "@/lib/api/scopes";
import { deliverWebhook, generateWebhookSecret, MAX_WEBHOOKS } from "@/lib/api/webhooks";
import { isUrlSafe } from "@/lib/safe-fetch";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

async function premiumUser(): Promise<string | null> {
  const session = await auth();
  if (!session) return null;
  return (await getPremiumStatus(session.user.id)) ? session.user.id : null;
}

/**
 * Creates an API key with the write rights ticked (none = read only).
 * The full key is returned once and never stored.
 */
export async function createApiKeyAction(name: string, scopes: string[]): Promise<Result<{ key: string }>> {
  const userId = await premiumUser();
  if (!userId) return { ok: false, error: "apiPremiumRequired" };
  const clean = name.trim().slice(0, 60) || "API";
  if ((await db.apiKey.count({ where: { userId, oauthClientId: null } })) >= MAX_API_KEYS) return { ok: false, error: "apiKeyLimit" };
  const { key, hash, prefix } = generateApiKey();
  await db.apiKey.create({ data: { userId, name: clean, keyHash: hash, prefix, scopes: normalizeScopes(Array.isArray(scopes) ? scopes : []) } });
  revalidatePath("/dashboard/settings", "layout");
  return { ok: true, key };
}

/** Revocation is a plain delete: the key stops working at once. Allowed without Premium. */
export async function revokeApiKeyAction(id: string): Promise<void> {
  const session = await auth();
  if (!session) return;
  await db.apiKey.deleteMany({ where: { id, userId: session.user.id } });
  revalidatePath("/dashboard/settings", "layout");
}

const urlSchema = z.string().trim().url().max(2048);

export async function createWebhookAction(url: string): Promise<Result<{ secret: string }>> {
  const userId = await premiumUser();
  if (!userId) return { ok: false, error: "apiPremiumRequired" };
  const parsed = urlSchema.safeParse(url);
  if (!parsed.success) return { ok: false, error: "webhookInvalidUrl" };
  const target = parsed.data;
  // Plain HTTP only for self-hosters (a local n8n, for instance).
  if (process.env.MULTI_TENANT === "true" && !target.startsWith("https://")) return { ok: false, error: "webhookHttpsOnly" };
  if (!(await isUrlSafe(target))) return { ok: false, error: "webhookInvalidUrl" };
  if ((await db.webhook.count({ where: { userId } })) >= MAX_WEBHOOKS) return { ok: false, error: "webhookLimit" };
  const secret = generateWebhookSecret();
  await db.webhook.create({ data: { userId, url: target, secret } });
  revalidatePath("/dashboard/settings", "layout");
  return { ok: true, secret };
}

export async function deleteWebhookAction(id: string): Promise<void> {
  const session = await auth();
  if (!session) return;
  await db.webhook.deleteMany({ where: { id, userId: session.user.id } });
  revalidatePath("/dashboard/settings", "layout");
}

/** Re-enables a webhook switched off after repeated failures (or pauses it). */
export async function setWebhookEnabledAction(id: string, enabled: boolean): Promise<void> {
  const userId = await premiumUser();
  if (!userId) return;
  await db.webhook.updateMany({ where: { id, userId }, data: { enabled, ...(enabled ? { failureCount: 0 } : {}) } });
  revalidatePath("/dashboard/settings", "layout");
}

/** Sends a "webhook.test" event right away and reports the answer. */
export async function testWebhookAction(id: string): Promise<Result<{ status: number | null }>> {
  const userId = await premiumUser();
  if (!userId) return { ok: false, error: "apiPremiumRequired" };
  const hook = await db.webhook.findFirst({
    where: { id, userId },
    select: { id: true, url: true, secret: true, failureCount: true, user: { select: { username: true } } },
  });
  if (!hook) return { ok: false, error: "webhookInvalidUrl" };
  const res = await deliverWebhook(hook, "webhook.test", { username: hook.user.username, message: "Test from liens.app" });
  revalidatePath("/dashboard/settings", "layout");
  return res.ok ? { ok: true, status: res.status } : { ok: false, error: "webhookTestFailed" };
}
