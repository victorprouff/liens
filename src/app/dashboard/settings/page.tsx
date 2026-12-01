import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { ChangeEmailForm } from "./_components/ChangeEmailForm";
import { ChangePasswordForm } from "./_components/ChangePasswordForm";
import { DeleteAccountSection } from "./_components/DeleteAccountSection";
import { RecapSection } from "./_components/RecapSection";

/** Account: email, password, monthly recap email, account deletion. */
export default async function AccountSettingsPage({ searchParams }: { searchParams: Promise<{ recap?: string }> }) {
  const session = await auth();
  if (!session) redirect("/login");

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { email: true, passwordHash: true, isPremium: true, monthlyRecap: true },
  });
  if (!user) redirect("/login");

  const hasPassword = !!user.passwordHash;
  const { recap } = await searchParams;
  const isMultiTenant = process.env.MULTI_TENANT === "true";

  return (
    <>
      <ChangeEmailForm currentEmail={user.email} hasPassword={hasPassword} />
      <ChangePasswordForm hasPassword={hasPassword} />
      {isMultiTenant && (user.isPremium || recap === "off") && (
        <RecapSection enabled={user.monthlyRecap} justUnsubscribed={recap === "off"} />
      )}
      <DeleteAccountSection />
    </>
  );
}
