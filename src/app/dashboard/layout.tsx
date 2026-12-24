import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import Link from "next/link";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { DarkModeToggle } from "@/components/dashboard/DarkModeToggle";
import { PremiumBanner } from "@/components/dashboard/PremiumBanner";
import { DashboardNav } from "@/components/dashboard/DashboardNav";
import { OnboardingChecklist } from "@/components/dashboard/OnboardingChecklist";
import { FeedbackPrompt } from "@/components/dashboard/FeedbackPrompt";
import { EmailCheckNotice } from "@/components/dashboard/EmailCheckNotice";
import { awaitsEmailCheck } from "@/lib/email-check";
import { getOnboardingSteps } from "@/lib/onboarding";
import { db } from "@/lib/db";
import { getMessages, getTranslations } from "next-intl/server";
import { NextIntlClientProvider } from "next-intl";
import { getPublicProfileUrl } from "@/lib/custom-domain";

const isMultiTenant = process.env.MULTI_TENANT === "true";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session) redirect("/login");

  const cookieStore = await cookies();
  const isDark = cookieStore.get("ADMIN_DARK")?.value === "1";

  const [user, t, onboardingSteps, unreadMessages, hasForm, messages] = await Promise.all([
    db.user.findUnique({
      where: { id: session.user.id },
      select: { username: true, email: true, emailVerified: true, emailCheckRequired: true, isAdmin: true, isPremium: true, passwordHash: true, createdAt: true, feedbackPromptUntil: true, _count: { select: { passkeys: true, feedbacks: true } } },
    }),
    getTranslations("nav"),
    getOnboardingSteps(session.user.id),
    db.contactMessage.count({ where: { userId: session.user.id, readAt: null } }),
    db.link.count({ where: { userId: session.user.id, type: "form" } }),
    getMessages(),
  ]);

  if (!user) redirect("/login");

  const showPremiumBanner = isMultiTenant && !user.isPremium;
  // Accounts created with a magic link (removed): no way to sign in again yet.
  // "What's missing?" card: liens.app only, from 3 days after signup, until the user answers or hides it.
  const now = new Date();
  const showFeedbackPrompt =
    isMultiTenant &&
    user._count.feedbacks === 0 &&
    user.createdAt.getTime() <= now.getTime() - 3 * 86_400_000 &&
    (!user.feedbackPromptUntil || user.feedbackPromptUntil <= now);
  const needsSignInMethod = !user.passwordHash && user._count.passkeys === 0;

  const navItems = [
    { href: "/dashboard/links", label: t("links") },
    { href: "/dashboard/appearance", label: t("appearance") },
    { href: "/dashboard/analytics", label: t("analytics") },
    { href: "/dashboard/share", label: t("share") },
    ...(hasForm > 0 || unreadMessages > 0
      ? [{ href: "/dashboard/messages", label: unreadMessages > 0 ? `${t("messages")} (${unreadMessages})` : t("messages") }]
      : []),
    { href: await getPublicProfileUrl({ id: session.user.id, username: user.username }), label: t("viewPage"), external: true },
    { href: "/dashboard/settings", label: t("settings") },
    { href: "/dashboard/feedback", label: t("feedback") },
    ...(user.isAdmin ? [{ href: "/dashboard/admin", label: "Admin" }] : []),
  ];

  return (
    // The root layout only sends the public pages' translations: the dashboard
    // gets the full set here, once per full load (layouts aren't re-rendered
    // when moving between tabs).
    <NextIntlClientProvider messages={messages}>
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      <header className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center gap-4">
          <Link href="/dashboard" className="shrink-0 font-semibold text-gray-900 dark:text-gray-100">
            liens.app
          </Link>
          {/* Desktop: tabs inline with the header */}
          <DashboardNav items={navItems} className="hidden lg:flex flex-1 min-w-0" />
          <div className="ml-auto flex shrink-0 items-center gap-4 text-sm text-gray-600 dark:text-gray-400">
            <LanguageSwitcher />
            <DarkModeToggle isDark={isDark} />
            <SignOutButton />
          </div>
        </div>
        {/* Mobile: tabs on their own scrollable row so none is hidden off-screen */}
        <div className="lg:hidden border-t border-gray-100 dark:border-gray-800">
          <DashboardNav items={navItems} className="max-w-6xl mx-auto px-2 py-1.5" />
        </div>
      </header>
      {needsSignInMethod && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900">
          <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-amber-900 dark:text-amber-200">
            <p className="flex-1 min-w-[16rem]">{t("signInMethodBanner")}</p>
            <Link href="/dashboard/settings" className="font-medium underline">{t("signInMethodBannerCta")}</Link>
          </div>
        </div>
      )}
      {showPremiumBanner && <PremiumBanner />}
      <main className="max-w-6xl mx-auto px-4 py-8">
        {awaitsEmailCheck(user) && <div className="mb-6"><EmailCheckNotice email={user.email} /></div>}
        {/* Follows the user on every tab until done or hidden */}
        {onboardingSteps && <OnboardingChecklist initialSteps={onboardingSteps} />}
        {showFeedbackPrompt && <FeedbackPrompt />}
        {children}
      </main>
    </div>
    </NextIntlClientProvider>
  );
}
