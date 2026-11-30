import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { ChangeEmailForm } from "./_components/ChangeEmailForm";
import { ChangePasswordForm } from "./_components/ChangePasswordForm";
import { ExportImportSection } from "./_components/ExportImportSection";
import { LinktreeImportSection } from "./_components/LinktreeImportSection";
import { DeleteAccountSection } from "./_components/DeleteAccountSection";
import { SubscriptionSection } from "./_components/SubscriptionSection";
import { RecapSection } from "./_components/RecapSection";
import { canUseCheckout } from "@/lib/paddle";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("settings") };
}

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ checkout?: string; recap?: string }> }) {
  const session = await auth();
  if (!session) redirect("/login");

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: {
      email: true,
      passwordHash: true,
      isPremium: true,
      isAdmin: true,
      paddleSubscriptionId: true,
      subscriptionStatus: true,
      subscriptionInterval: true,
      premiumUntil: true,
      cancelAtPeriodEnd: true,
      monthlyRecap: true,
    },
  });
  if (!user) redirect("/login");

  const t = await getTranslations("settings");
  const hasPassword = !!user.passwordHash;
  const { checkout, recap } = await searchParams;
  const isMultiTenant = process.env.MULTI_TENANT === "true";

  return (
    <div className="max-w-xl space-y-6">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t("title")}</h1>
      {(canUseCheckout(user.isAdmin) || !!user.paddleSubscriptionId) && (
        <SubscriptionSection
          userId={session.user.id}
          email={user.email}
          isPremium={user.isPremium}
          subscription={user}
          checkoutSuccess={checkout === "success"}
        />
      )}
      {isMultiTenant && (user.isPremium || recap === "off") && (
        <RecapSection enabled={user.monthlyRecap} justUnsubscribed={recap === "off"} />
      )}
      <ChangeEmailForm currentEmail={user.email} hasPassword={hasPassword} />
      <ChangePasswordForm hasPassword={hasPassword} />
      <LinktreeImportSection />
      <ExportImportSection />
      <DeleteAccountSection />
    </div>
  );
}
