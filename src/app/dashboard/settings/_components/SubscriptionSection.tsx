import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { PRICING, formatPrice } from "@/lib/pricing";
import { paddlePublicConfig } from "@/lib/paddle";
import { openBillingPortalAction } from "../actions";
import { CheckoutButtons } from "./CheckoutButtons";

interface Props {
  userId: string;
  email: string;
  isPremium: boolean;
  subscription: {
    paddleSubscriptionId: string | null;
    subscriptionStatus: string | null;
    subscriptionInterval: string | null;
    premiumUntil: Date | null;
    cancelAtPeriodEnd: boolean;
  };
  checkoutSuccess: boolean;
}

export async function SubscriptionSection({ userId, email, isPremium, subscription, checkoutSuccess }: Props) {
  const [t, locale] = await Promise.all([getTranslations("subscription"), getLocale()]);
  const date = subscription.premiumUntil
    ? new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(subscription.premiumUntil)
    : null;
  const hasSubscription = !!subscription.paddleSubscriptionId && subscription.subscriptionStatus !== "canceled";

  let status: string;
  if (hasSubscription && subscription.subscriptionStatus === "past_due") status = t("statusPastDue");
  else if (hasSubscription && subscription.cancelAtPeriodEnd && date) status = t("statusEnding", { date });
  else if (hasSubscription && date) status = t("statusRenews", { date, interval: t(subscription.subscriptionInterval === "year" ? "yearly" : "monthly") });
  else if (isPremium) status = t("statusGifted");
  else status = t("statusFree");

  return (
    <div id="subscription" className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-6 space-y-4 scroll-mt-20">
      <div>
        <h2 className="font-semibold text-gray-900 dark:text-gray-100 flex items-center gap-2">
          {t("title")}
          {isPremium && <span className="rounded-full bg-amber-100 dark:bg-amber-900/40 px-2 py-0.5 text-xs font-medium text-amber-800 dark:text-amber-300">★ Premium</span>}
        </h2>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{status}</p>
      </div>

      {checkoutSuccess && !isPremium && (
        <p className="rounded-lg bg-green-50 dark:bg-green-900/20 px-3 py-2 text-sm text-green-700 dark:text-green-300">{t("checkoutPending")}</p>
      )}

      {hasSubscription ? (
        <form action={openBillingPortalAction} className="space-y-2">
          <button type="submit" className="rounded-lg border border-gray-200 dark:border-gray-700 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
            {t("manage")}
          </button>
          <p className="text-xs text-gray-400 dark:text-gray-500">{t("manageHint")}</p>
        </form>
      ) : !isPremium ? (
        <div className="space-y-3">
          <p className="text-sm text-gray-600 dark:text-gray-300">
            {t("pitch")} <Link href="/premium" className="underline hover:text-amber-600">{t("seeAll")}</Link>
          </p>
          <CheckoutButtons
            environment={paddlePublicConfig.environment}
            clientToken={paddlePublicConfig.clientToken}
            priceMonthly={paddlePublicConfig.priceMonthly}
            priceYearly={paddlePublicConfig.priceYearly}
            userId={userId}
            email={email}
            locale={locale}
            labels={{
              yearly: t("buyYearly", { price: formatPrice(PRICING.yearly, locale) }),
              monthly: t("buyMonthly", { price: formatPrice(PRICING.monthly, locale) }),
              yearlyBadge: t("yearlyBadge"),
              loading: t("loading"),
            }}
          />
          <p className="text-xs text-gray-400 dark:text-gray-500">{t("legal")}</p>
        </div>
      ) : null}
    </div>
  );
}
