import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { pendingEmailChange } from "@/lib/email-change";
import { ChangeEmailForm } from "./_components/ChangeEmailForm";
import { ChangePasswordForm } from "./_components/ChangePasswordForm";
import { DeleteAccountSection } from "./_components/DeleteAccountSection";
import { RecapSection } from "./_components/RecapSection";
import { PasskeysSection } from "./_components/PasskeysSection";

/** Account: email, passkeys, password, monthly recap email, account deletion. */
export default async function AccountSettingsPage({ searchParams }: { searchParams: Promise<{ recap?: string }> }) {
  const session = await auth();
  if (!session) redirect("/login");

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: {
      email: true,
      passwordHash: true,
      isPremium: true,
      monthlyRecap: true,
      passkeys: { select: { id: true, name: true, backedUp: true, createdAt: true, lastUsedAt: true }, orderBy: { createdAt: "asc" } },
    },
  });
  if (!user) redirect("/login");
  const pendingEmail = await pendingEmailChange(session.user.id);

  const hasPassword = !!user.passwordHash;
  const { recap } = await searchParams;
  const isMultiTenant = process.env.MULTI_TENANT === "true";

  return (
    <>
      <ChangeEmailForm currentEmail={user.email} hasPassword={hasPassword} pendingEmail={pendingEmail} />
      <PasskeysSection
        hasPassword={hasPassword}
        passkeys={user.passkeys.map((p) => ({
          id: p.id,
          name: p.name,
          backedUp: p.backedUp,
          createdAt: p.createdAt.toISOString(),
          lastUsedAt: p.lastUsedAt?.toISOString() ?? null,
        }))}
      />
      <ChangePasswordForm hasPassword={hasPassword} hasPasskey={user.passkeys.length > 0} />
      {isMultiTenant && (user.isPremium || recap === "off") && (
        <RecapSection enabled={user.monthlyRecap} justUnsubscribed={recap === "off"} />
      )}
      <DeleteAccountSection />
    </>
  );
}
