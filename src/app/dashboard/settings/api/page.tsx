import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { ApiSection } from "../_components/ApiSection";
import { getPremiumStatus } from "@/lib/premium";
import { getAppUrl } from "@/lib/app-url";

/** API keys, MCP address and webhooks. */
export default async function ApiSettingsPage() {
  const session = await auth();
  if (!session) redirect("/login");

  const [isPremium, apiKeys, webhooks] = await Promise.all([
    getPremiumStatus(session.user.id),
    db.apiKey.findMany({ where: { userId: session.user.id }, orderBy: { createdAt: "asc" }, select: { id: true, name: true, prefix: true, scopes: true, lastUsedAt: true, createdAt: true, oauthClientId: true } }),
    db.webhook.findMany({ where: { userId: session.user.id }, orderBy: { createdAt: "asc" }, select: { id: true, url: true, enabled: true, lastStatus: true, lastError: true, lastDeliveredAt: true } }),
  ]);

  return (
    <ApiSection
      isPremium={isPremium}
      appUrl={getAppUrl()}
      keys={apiKeys.map(({ oauthClientId, ...k }) => ({ ...k, oauth: !!oauthClientId, lastUsedAt: k.lastUsedAt?.toISOString() ?? null, createdAt: k.createdAt.toISOString() }))}
      webhooks={webhooks.map((w) => ({ ...w, lastDeliveredAt: w.lastDeliveredAt?.toISOString() ?? null }))}
    />
  );
}
