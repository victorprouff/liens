import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { SubscriptionSection } from "../_components/SubscriptionSection";
import { showSubscriptionSettings } from "../_lib";

export default async function SubscriptionSettingsPage({ searchParams }: { searchParams: Promise<{ checkout?: string }> }) {
  const session = await auth();
  if (!session) redirect("/login");

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: {
      email: true,
      isPremium: true,
      isAdmin: true,
      paddleSubscriptionId: true,
      subscriptionStatus: true,
      subscriptionInterval: true,
      premiumUntil: true,
      cancelAtPeriodEnd: true,
    },
  });
  if (!user) redirect("/login");
  if (!showSubscriptionSettings(user)) redirect("/dashboard/settings");

  const { checkout } = await searchParams;

  return (
    <SubscriptionSection
      userId={session.user.id}
      email={user.email}
      isPremium={user.isPremium}
      subscription={user}
      checkoutSuccess={checkout === "success"}
    />
  );
}
