import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { THEMES } from "@/lib/themes";
import { PRICING, YEARLY_PER_MONTH, formatPrice } from "@/lib/pricing";
import { isPaddleConfigured, paddleEnv } from "@/lib/paddle";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { getAppUrl } from "@/lib/app-url";

const appUrl = getAppUrl();

const FREE_THEME_COUNT = Object.values(THEMES).filter((th) => !th.premium).length;
const PREMIUM_THEME_COUNT = Object.values(THEMES).filter((th) => th.premium && th.id !== "custom").length;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("premium");
  const description = t("meta.description", { monthly: PRICING.monthly, yearly: PRICING.yearly });
  return {
    title: t("meta.title"),
    description,
    alternates: { canonical: `${appUrl}/premium` },
    openGraph: { title: t("meta.title"), description, url: `${appUrl}/premium` },
  };
}

type Cell = boolean | "soon" | string;

export default async function PremiumPage() {
  // Self-hosted instances get every premium feature for free: nothing to sell.
  if (process.env.MULTI_TENANT !== "true") redirect("/");

  const [t, locale, session] = await Promise.all([getTranslations("premium"), getLocale(), auth()]);

  const isPremium = session
    ? (await db.user.findUnique({ where: { id: session.user.id }, select: { isPremium: true } }))?.isPremium ?? false
    : false;

  const paymentsEnabled = isPaddleConfigured() && paddleEnv === "production";
  const monthly = formatPrice(PRICING.monthly, locale);
  const yearly = formatPrice(PRICING.yearly, locale);
  const yearlyPerMonth = formatPrice(YEARLY_PER_MONTH, locale);
  const savedMonths = Math.round(12 - PRICING.yearly / PRICING.monthly);

  const rows: { label: string; free: Cell; premium: Cell }[] = [
    { label: t("table.links"),         free: t("table.unlimited"), premium: t("table.unlimited") },
    { label: t("table.blocks"),        free: true,  premium: true },
    { label: t("table.analytics"),     free: true,  premium: true },
    { label: t("table.freeThemes", { count: FREE_THEME_COUNT }), free: true, premium: true },
    { label: t("table.premiumThemes", { count: PREMIUM_THEME_COUNT }), free: false, premium: true },
    { label: t("table.customTheme"),   free: false, premium: true },
    { label: t("table.buttonStyles"),  free: false, premium: true },
    { label: t("table.fileBlock"),     free: false, premium: true },
    { label: t("table.noBranding"),    free: false, premium: true },
    { label: t("table.advancedAnalytics"), free: false, premium: true },
    { label: t("table.scheduledLinks"),    free: false, premium: true },
    { label: t("table.closures"),          free: false, premium: true },
    { label: t("table.announcement"),      free: false, premium: true },
    { label: t("table.menu"),              free: false, premium: true },
    { label: t("table.bookingEmbed"),      free: false, premium: true },
    { label: t("table.events"),            free: false, premium: true },
    { label: t("table.contactForm"),       free: false, premium: true },
    { label: t("table.customDomain"),      free: false, premium: true },
  ];

  const premiumHighlights = [0, 1, 2, 3].map((i) => t(`premiumPlan.features.${i}`, { count: PREMIUM_THEME_COUNT }));
  const freeHighlights = [0, 1, 2, 3].map((i) => t(`freePlan.features.${i}`, { count: FREE_THEME_COUNT }));

  const faqItems = [0, 1, 2, 3, 4, 5].map((i) => ({
    q: t(`faq.items.${i}.q`),
    a: t(`faq.items.${i}.a`, { monthly, yearly }),
  }));

  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: "liens.app Premium",
      description: t("meta.description", { monthly: PRICING.monthly, yearly: PRICING.yearly }),
      brand: { "@type": "Brand", name: "liens.app" },
      url: `${appUrl}/premium`,
      offers: [
        { "@type": "Offer", name: "Free", price: "0", priceCurrency: PRICING.currency },
        { "@type": "Offer", name: "Premium (monthly)", price: String(PRICING.monthly), priceCurrency: PRICING.currency },
        { "@type": "Offer", name: "Premium (yearly)", price: String(PRICING.yearly), priceCurrency: PRICING.currency },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqItems.map(({ q, a }) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    },
  ];

  const primaryCta = session
    ? { href: "/dashboard", label: t("cta.dashboard") }
    : { href: "/register", label: t("cta.register") };

  return (
    <main className="min-h-screen bg-white dark:bg-gray-950">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <SiteHeader />

      {/* Hero */}
      <section className="max-w-3xl mx-auto px-6 pt-20 pb-12 text-center">
        <p className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 dark:bg-amber-950/40 px-3 py-1 text-xs font-medium text-amber-700 dark:text-amber-300 mb-6">
          <span aria-hidden>★</span> Premium
        </p>
        <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-gray-900 dark:text-gray-100 mb-5 leading-tight">
          {t("hero.title")}
        </h1>
        <p className="text-lg text-gray-500 dark:text-gray-400 leading-relaxed">
          {t("hero.subtitle")}
        </p>
      </section>

      {/* Plans */}
      <section className="max-w-4xl mx-auto px-6 pb-20">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Free */}
          <div className="rounded-2xl border border-gray-200 dark:border-gray-800 p-8 flex flex-col">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{t("freePlan.name")}</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{t("freePlan.tagline")}</p>
            <p className="mt-6 text-4xl font-bold text-gray-900 dark:text-gray-100">{formatPrice(0, locale)}</p>
            <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">{t("freePlan.forever")}</p>
            <ul className="mt-6 space-y-2.5 text-sm text-gray-600 dark:text-gray-300 flex-1">
              {freeHighlights.map((f) => <Feature key={f}>{f}</Feature>)}
            </ul>
            {!session && (
              <Link href="/register" data-umami-event="cta-register" data-umami-event-location="premium-free" className="mt-8 block text-center rounded-lg border border-gray-200 dark:border-gray-700 px-4 py-2.5 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors">
                {t("cta.register")}
              </Link>
            )}
          </div>

          {/* Premium */}
          <div className="rounded-2xl border-2 border-amber-400 dark:border-amber-500 p-8 flex flex-col relative bg-gradient-to-b from-amber-50/60 to-white dark:from-amber-950/20 dark:to-gray-950">
            <span className="absolute -top-3 left-8 rounded-full bg-amber-400 px-3 py-0.5 text-xs font-semibold text-amber-950">
              {t("premiumPlan.badge")}
            </span>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{t("premiumPlan.name")}</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{t("premiumPlan.tagline")}</p>
            <p className="mt-6 text-4xl font-bold text-gray-900 dark:text-gray-100">
              {yearly}<span className="text-base font-medium text-gray-500 dark:text-gray-400"> {t("perYear")}</span>
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              {t("premiumPlan.yearlyDetail", { perMonth: yearlyPerMonth, months: savedMonths })}
            </p>
            <p className="text-sm text-gray-400 dark:text-gray-500 mt-0.5">
              {t("premiumPlan.monthlyAlt", { monthly })}
            </p>
            <ul className="mt-6 space-y-2.5 text-sm text-gray-700 dark:text-gray-200 flex-1">
              {premiumHighlights.map((f) => <Feature key={f} accent>{f}</Feature>)}
            </ul>

            {isPremium ? (
              <p className="mt-8 rounded-lg bg-amber-100 dark:bg-amber-900/40 px-4 py-2.5 text-center text-sm font-medium text-amber-900 dark:text-amber-200">
                {t("cta.alreadyPremium")}
              </p>
            ) : paymentsEnabled ? (
              <Link href={session ? "/dashboard/settings/subscription" : "/register"} data-umami-event="cta-premium" data-umami-event-location="premium-card" className="mt-8 block text-center rounded-lg bg-amber-500 hover:bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors">
                {session ? t("cta.upgrade") : t("cta.registerThenUpgrade")}
              </Link>
            ) : (
              <div className="mt-8 space-y-3">
                <Link href={primaryCta.href} data-umami-event={session ? "cta-premium" : "cta-register"} data-umami-event-location="premium-bottom" className="block text-center rounded-lg bg-amber-500 hover:bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors">
                  {primaryCta.label}
                </Link>
                <p className="text-xs text-center text-gray-500 dark:text-gray-400 leading-relaxed">
                  {t("cta.soon")}
                </p>
              </div>
            )}
          </div>
        </div>
        <p className="mt-6 text-center text-xs text-gray-400 dark:text-gray-500">{t("taxNote")}</p>
        <p className="mt-1 text-center text-xs text-gray-400 dark:text-gray-500">{t("businessNote")}</p>
      </section>

      {/* Comparison table */}
      <section className="border-t border-gray-100 dark:border-gray-800">
        <div className="max-w-3xl mx-auto px-6 py-20">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-8">{t("table.title")}</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-800">
                  <th className="text-left py-3 pr-4 font-medium text-gray-500 dark:text-gray-400"><span className="sr-only">{t("table.feature")}</span></th>
                  <th className="py-3 px-2 sm:px-4 font-semibold text-gray-900 dark:text-gray-100 w-20 sm:w-28">{t("freePlan.name")}</th>
                  <th className="py-3 pl-2 sm:pl-4 font-semibold text-amber-600 dark:text-amber-400 w-20 sm:w-28">{t("premiumPlan.name")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800/70">
                {rows.map((row) => (
                  <tr key={row.label}>
                    <td className="py-3 pr-4 text-gray-700 dark:text-gray-300">{row.label}</td>
                    <td className="py-3 px-2 sm:px-4 text-center"><CellValue value={row.free} soonLabel={t("table.soon")} yes={t("table.yes")} no={t("table.no")} /></td>
                    <td className="py-3 pl-2 sm:pl-4 text-center"><CellValue value={row.premium} soonLabel={t("table.soon")} yes={t("table.yes")} no={t("table.no")} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Why */}
      <section className="border-t border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-900">
        <div className="max-w-3xl mx-auto px-6 py-16 text-center">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-4">{t("why.title")}</h2>
          <p className="text-gray-500 dark:text-gray-400 leading-relaxed">{t("why.text")}</p>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-gray-100 dark:border-gray-800">
        <div className="max-w-2xl mx-auto px-6 py-20">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-10">{t("faq.title")}</h2>
          <dl className="space-y-6">
            {faqItems.map(({ q, a }) => (
              <div key={q} className="border-b border-gray-100 dark:border-gray-800 pb-6 last:border-0 last:pb-0">
                <dt className="font-medium text-gray-900 dark:text-gray-100 mb-2">{q}</dt>
                <dd className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed">{a}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-10 text-sm text-gray-500 dark:text-gray-400">
            {t("faq.more")}{" "}
            <Link href="/terms" className="underline hover:text-gray-900 dark:hover:text-gray-100">{t("faq.termsLink")}</Link>
          </p>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}

function Feature({ children, accent = false }: { children: React.ReactNode; accent?: boolean }) {
  return (
    <li className="flex items-start gap-2.5">
      <svg className={`w-4 h-4 mt-0.5 shrink-0 ${accent ? "text-amber-500" : "text-gray-400"}`} fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24" aria-hidden>
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
      </svg>
      <span>{children}</span>
    </li>
  );
}

function CellValue({ value, soonLabel, yes, no }: { value: Cell; soonLabel: string; yes: string; no: string }) {
  if (value === "soon") {
    return <span className="inline-block rounded-full bg-gray-100 dark:bg-gray-800 px-2 py-0.5 text-xs text-gray-500 dark:text-gray-400">{soonLabel}</span>;
  }
  if (value === true) {
    return (
      <span className="inline-flex text-emerald-500">
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24" aria-hidden><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
        <span className="sr-only">{yes}</span>
      </span>
    );
  }
  if (value === false) {
    return <span className="text-gray-300 dark:text-gray-600" aria-label={no}>—</span>;
  }
  return <span className="text-gray-700 dark:text-gray-300">{value}</span>;
}
