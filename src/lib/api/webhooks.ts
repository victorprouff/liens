import { createHmac, randomBytes, randomUUID } from "crypto";
import { db } from "@/lib/db";
import { getPremiumStatus } from "@/lib/premium";
import { safeFetch } from "@/lib/safe-fetch";

/**
 * Outgoing webhooks (Premium): each change of the page is POSTed, signed, to
 * the URLs the owner registered (n8n, Zapier, Make, their own server…).
 *
 * Headers:
 *   X-Liens-Event: page.updated | webhook.test
 *   X-Liens-Delivery: unique id of the delivery
 *   X-Liens-Signature: sha256=<hex HMAC-SHA256 of the raw body with the secret>
 *
 * The body carries `id` and `createdAt`, so the signature covers the delivery
 * time: a receiver blocks replays by refusing old createdAt values and ids it
 * has already seen (see /docs/api). No separate timestamp header is needed.
 *
 * Delivery is best effort: one attempt, 5 s timeout, no retry. A webhook that
 * keeps failing is switched off so it stops costing requests.
 */

export const MAX_WEBHOOKS = 5;
/** Consecutive failures before a webhook is switched off. */
export const WEBHOOK_MAX_FAILURES = 20;
const TIMEOUT_MS = 5000;

export type ChangeAction =
  | "block.created"
  | "block.updated"
  | "block.deleted"
  | "blocks.reordered"
  | "profile.updated";

export interface PageChange {
  action: ChangeAction;
  /** Who made the change: the dashboard, or an API key / MCP (with its name). */
  source: { type: "dashboard" } | { type: "api"; keyName: string };
  block?: { id: string; type: string; title?: string };
}

export function generateWebhookSecret(): string {
  return "whsec_" + randomBytes(24).toString("base64url");
}

export function signWebhook(secret: string, body: string): string {
  return "sha256=" + createHmac("sha256", secret).update(body).digest("hex");
}

interface WebhookTarget {
  id: string;
  url: string;
  secret: string;
  failureCount: number;
}

/** Sends one payload to one webhook and records the outcome. */
export async function deliverWebhook(hook: WebhookTarget, event: string, data: object): Promise<{ ok: boolean; status: number | null; error: string | null }> {
  const deliveryId = randomUUID();
  const body = JSON.stringify({ id: deliveryId, event, createdAt: new Date().toISOString(), data });
  const res = await safeFetch(hook.url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "User-Agent": "liens.app-webhooks/1.0",
      "X-Liens-Event": event,
      "X-Liens-Delivery": deliveryId,
      "X-Liens-Signature": signWebhook(hook.secret, body),
    },
    body,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  // The answer body is not needed: drop it so the socket is released.
  await res?.body?.cancel().catch(() => {});
  const ok = !!res && res.status >= 200 && res.status < 300;
  const status = res?.status ?? null;
  const error = ok ? null : res ? `HTTP ${res.status}` : "Unreachable or forbidden address";
  const failureCount = ok ? 0 : hook.failureCount + 1;
  await db.webhook.update({
    where: { id: hook.id },
    data: {
      lastStatus: status,
      lastError: error,
      lastDeliveredAt: new Date(),
      failureCount,
      ...(failureCount >= WEBHOOK_MAX_FAILURES ? { enabled: false } : {}),
    },
  }).catch(() => {});
  return { ok, status, error };
}

/**
 * Notifies the owner's webhooks that the page changed. Never throws and never
 * delays the caller: deliveries run in the background.
 */
export function notifyPageChange(userId: string, change: PageChange): void {
  void (async () => {
    try {
      const hooks = await db.webhook.findMany({
        where: { userId, enabled: true },
        select: { id: true, url: true, secret: true, failureCount: true, user: { select: { username: true } } },
      });
      if (hooks.length === 0 || !(await getPremiumStatus(userId))) return;
      const data = { username: hooks[0].user.username, ...change };
      await Promise.all(hooks.map((h) => deliverWebhook(h, "page.updated", data)));
    } catch (err) {
      console.error("[webhooks]", err);
    }
  })();
}
