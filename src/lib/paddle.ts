import { revalidateProfileOf } from "@/lib/public-profile";
import crypto from "node:crypto";
import { db } from "@/lib/db";
import { PREMIUM_THEME_IDS, type ThemeId } from "@/lib/themes";

/**
 * Paddle Billing integration (Merchant of Record).
 *
 * Paddle hosts the checkout and the customer portal, collects VAT and issues
 * invoices. We only open the checkout, receive signed webhooks and keep
 * User.isPremium in sync with the subscription status.
 *
 * Configuration is read at runtime from server-only variables (no
 * NEXT_PUBLIC_ prefix): Next.js inlines NEXT_PUBLIC_* at build time, and the
 * Docker build doesn't receive the deployment's environment variables. The
 * public values (client token, price IDs) reach the browser as props.
 */

export const paddleEnv: "sandbox" | "production" = process.env.PADDLE_ENV === "production" ? "production" : "sandbox";

export const paddlePublicConfig = {
  environment: paddleEnv,
  clientToken: process.env.PADDLE_CLIENT_TOKEN ?? "",
  priceMonthly: process.env.PADDLE_PRICE_MONTHLY ?? "",
  priceYearly: process.env.PADDLE_PRICE_YEARLY ?? "",
};

export function isPaddleConfigured(): boolean {
  return (
    process.env.PAYMENTS_ENABLED === "true" &&
    process.env.MULTI_TENANT === "true" &&
    !!paddlePublicConfig.clientToken &&
    !!paddlePublicConfig.priceMonthly &&
    !!paddlePublicConfig.priceYearly &&
    !!process.env.PADDLE_API_KEY
  );
}

/**
 * Whether this user may see the checkout. In sandbox mode (test cards, no real
 * money) only admins see it, so a sandbox setup can be tested on the live site
 * without letting visitors get Premium for free.
 */
export function canUseCheckout(isAdmin: boolean): boolean {
  return isPaddleConfigured() && (paddleEnv === "production" || isAdmin);
}

const API_BASE = paddleEnv === "production" ? "https://api.paddle.com" : "https://sandbox-api.paddle.com";

async function paddleApi<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      Authorization: `Bearer ${process.env.PADDLE_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Paddle API ${path} failed: ${res.status} ${await res.text()}`);
  }
  return (await res.json()).data as T;
}

/** URL of the Paddle customer portal (update card, invoices, cancel). */
export async function createPortalUrl(customerId: string, subscriptionId?: string | null): Promise<string> {
  const data = await paddleApi<{ urls: { general: { overview: string } } }>(
    `/customers/${encodeURIComponent(customerId)}/portal-sessions`,
    subscriptionId ? { subscription_ids: [subscriptionId] } : {}
  );
  return data.urls.general.overview;
}

/** Cancels a subscription right away (used when an account is deleted). Never throws. */
export async function cancelSubscriptionNow(subscriptionId: string | null | undefined): Promise<void> {
  if (!subscriptionId || !process.env.PADDLE_API_KEY) return;
  try {
    await paddleApi(`/subscriptions/${encodeURIComponent(subscriptionId)}/cancel`, { effective_from: "immediately" });
  } catch (err) {
    console.error("[paddle] cancel failed:", err);
  }
}

// ─── Webhooks ────────────────────────────────────────────────────────────────

const SIGNATURE_TOLERANCE_SECONDS = 5 * 60;

/**
 * Verifies the `Paddle-Signature` header ("ts=…;h1=…"): HMAC-SHA256 of
 * "<ts>:<raw body>" with the notification destination's secret key.
 */
export function verifyPaddleSignature(rawBody: string, header: string | null, secret: string | undefined, now = Date.now()): boolean {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(
    header.split(";").map((kv) => {
      const i = kv.indexOf("=");
      return [kv.slice(0, i).trim(), kv.slice(i + 1).trim()];
    })
  );
  const ts = parts.ts;
  const h1 = parts.h1;
  if (!ts || !h1 || !/^\d+$/.test(ts)) return false;
  if (Math.abs(now / 1000 - Number(ts)) > SIGNATURE_TOLERANCE_SECONDS) return false;

  const expected = crypto.createHmac("sha256", secret).update(`${ts}:${rawBody}`).digest("hex");
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(h1, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export interface PaddleSubscription {
  id: string;
  status: "active" | "trialing" | "past_due" | "paused" | "canceled";
  customer_id: string;
  custom_data?: { userId?: string } | null;
  current_billing_period?: { starts_at: string; ends_at: string } | null;
  billing_cycle?: { interval: string; frequency: number } | null;
  scheduled_change?: { action: "cancel" | "pause" | "resume"; effective_at: string } | null;
  updated_at?: string;
}

const PREMIUM_STATUSES = new Set(["active", "trialing", "past_due"]);

/**
 * Applies a subscription.* webhook to the matching user.
 * Returns the user id it updated, or null when no user matches.
 */
export async function applySubscriptionEvent(sub: PaddleSubscription, occurredAt: Date): Promise<string | null> {
  const userId = sub.custom_data?.userId;
  const user =
    (userId && (await db.user.findUnique({ where: { id: userId }, select: { id: true, theme: true, paddleEventAt: true } }))) ||
    (await db.user.findFirst({
      where: { OR: [{ paddleSubscriptionId: sub.id }, { paddleCustomerId: sub.customer_id }] },
      select: { id: true, theme: true, paddleEventAt: true },
    }));
  if (!user) return null;

  // Paddle doesn't guarantee delivery order: ignore events older than the last one applied.
  if (user.paddleEventAt && user.paddleEventAt > occurredAt) return user.id;

  const isPremium = PREMIUM_STATUSES.has(sub.status);
  const losesPremiumTheme = !isPremium && PREMIUM_THEME_IDS.has(user.theme as ThemeId);

  await db.user.update({
    where: { id: user.id },
    data: {
      isPremium,
      paddleCustomerId: sub.customer_id,
      paddleSubscriptionId: sub.id,
      subscriptionStatus: sub.status,
      subscriptionInterval: sub.billing_cycle?.interval ?? null,
      premiumUntil: sub.current_billing_period?.ends_at ? new Date(sub.current_billing_period.ends_at) : null,
      cancelAtPeriodEnd: sub.scheduled_change?.action === "cancel",
      paddleEventAt: occurredAt,
      // Same rule as the admin toggle: a premium theme falls back to the default one.
      ...(losesPremiumTheme && { theme: "default" }),
    },
  });
  await revalidateProfileOf(user.id);
  return user.id;
}

// ─── Checkout return ─────────────────────────────────────────────────────────

interface PaddleTransaction {
  id: string;
  status: "draft" | "ready" | "billed" | "paid" | "completed" | "canceled" | "past_due";
  subscription_id: string | null;
  custom_data?: { userId?: string } | null;
}

/**
 * Activates Premium right after checkout, without waiting for the webhook:
 * reads the transaction and its subscription from the Paddle API and applies
 * it like a webhook would. The webhook stays the source of truth for renewals
 * and cancellations; this only makes activation instant, and lets a dev
 * environment that Paddle can't reach (VPN-only) work.
 *
 * Only applies a transaction whose custom_data.userId is the caller.
 * Returns true when the user is now premium.
 */
export async function syncCheckoutTransaction(transactionId: string, userId: string): Promise<boolean> {
  if (!/^txn_[a-z0-9]+$/.test(transactionId) || !process.env.PADDLE_API_KEY) return false;

  // The subscription is created a moment after payment: retry for ~10 s.
  for (let attempt = 0; attempt < 6; attempt++) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, 2000));
    const txn = await paddleApi<PaddleTransaction>(`/transactions/${transactionId}`);
    if (txn.custom_data?.userId !== userId) return false;
    if (txn.status === "canceled") return false;
    if (!txn.subscription_id) continue;

    const sub = await paddleApi<PaddleSubscription>(`/subscriptions/${encodeURIComponent(txn.subscription_id)}`);
    if (sub.custom_data?.userId && sub.custom_data.userId !== userId) return false;
    // Force the target user: the subscription's custom_data can be missing.
    await applySubscriptionEvent({ ...sub, custom_data: { userId } }, new Date(sub.updated_at ?? Date.now()));
    return PREMIUM_STATUSES.has(sub.status);
  }
  return false;
}
