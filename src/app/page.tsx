import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { auth } from "@/lib/auth";
import { getAppUrl } from "@/lib/app-url";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter, SOURCE_CODE_URL } from "@/components/site/SiteFooter";
import { THEMES } from "@/lib/themes";
import { HeroUsernameForm } from "@/components/HeroUsernameForm";
import { DemoGallery } from "@/components/DemoGallery";
import { getDemoProfiles } from "@/lib/demo-profiles";

export const metadata: Metadata = {
  title: "liens.app – Votre page de liens personnalisée",
  description: "Créez votre page de liens en 30 secondes. Liens illimités, 9 thèmes gratuits, analytics. Gratuit et open source.",
  openGraph: {
    title: "liens.app – Votre page de liens personnalisée",
    description: "Créez votre page de liens en 30 secondes. Liens illimités, 9 thèmes gratuits, analytics. Gratuit et open source.",
    url: "https://liens.app",
  },
  twitter: {
    card: "summary_large_image",
    title: "liens.app – Votre page de liens personnalisée",
    description: "Créez votre page de liens en 30 secondes. Liens illimités, 9 thèmes gratuits, analytics. Gratuit et open source.",
  },
};

export default async function HomePage() {
  // SHOW_LANDING=true previews the landing on a self-hosted instance (the dev
  // environment). Never on production, even if the variable is set there by mistake.
  const previewLanding = process.env.SHOW_LANDING === "true" && new URL(getAppUrl()).hostname !== "liens.app";
  if (process.env.MULTI_TENANT !== "true" && !previewLanding) {
    const session = await auth();
    redirect(session ? "/dashboard" : "/login");
  }

  const t = await getTranslations("home");
  const tFooter = await getTranslations("footer");

  const features = [
    { key: "links",      title: t("features.links.title"),      desc: t("features.links.desc") },
    { key: "themes",     title: t("features.themes.title"),     desc: t("features.themes.desc") },
    { key: "analytics",  title: t("features.analytics.title"),  desc: t("features.analytics.desc") },
    { key: "opensource", title: t("features.opensource.title"), desc: t("features.opensource.desc") },
  ];

  const demos = getDemoProfiles().map((p) => ({
    slug: p.slug,
    name: p.displayName,
    label: t(`usecases.labels.${p.label}`),
  }));

  const faqItems = [0, 1, 2, 3, 4, 5].map((i) => ({
    q: t(`faq.items.${i}.q`),
    a: t(`faq.items.${i}.a`),
  }));

  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "liens.app",
      applicationCategory: "SocialNetworkingApplication",
      operatingSystem: "Web",
      offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
      description: "Créez votre page de liens personnalisée. Liens illimités, 9 thèmes gratuits, analytics. Gratuit et open source.",
      url: "https://liens.app",
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "liens.app",
      url: "https://liens.app",
      inLanguage: ["fr", "en", "es", "de", "it"],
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

  return (
    <main className="min-h-screen bg-white dark:bg-gray-950">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      {/* Header */}
      <SiteHeader />

      {/* Hero */}
      <section className="max-w-5xl mx-auto px-6 py-28 text-center">
        <h1 className="text-5xl sm:text-6xl font-bold tracking-tight text-gray-900 dark:text-gray-100 mb-6 leading-tight">
          {t("hero.title")}
        </h1>
        <p className="text-lg text-gray-500 dark:text-gray-400 max-w-xl mx-auto mb-10 leading-relaxed">
          {t("hero.subtitle")}
        </p>
        <HeroUsernameForm />
      </section>

      {/* Use cases */}
      <section className="border-t border-gray-100 dark:border-gray-800">
        <div className="max-w-5xl mx-auto px-6 pt-20 pb-10">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-2">{t("usecases.title")}</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">{t("usecases.subtitle")}</p>
        </div>
        <DemoGallery demos={demos} />
      </section>

      {/* Features */}

      <section className="border-t border-gray-100 dark:border-gray-800">
        <div className="max-w-5xl mx-auto px-6 py-20">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
            {features.map((f, i) => (
              <div key={f.key} className="space-y-2">
                <span className="text-xs font-mono text-gray-300 dark:text-gray-600">0{i + 1}</span>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{f.title}</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Themes */}
      <section className="border-t border-gray-100 dark:border-gray-800">
        <div className="max-w-5xl mx-auto px-6 py-20">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-2">{t("themesSection.title")}</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-10">{t("themesSection.subtitle")}</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {Object.values(THEMES).map((theme) => (
              <div key={theme.id} className="rounded-xl overflow-hidden ring-1 ring-black/5 dark:ring-white/10">
                <div className={`p-4 h-24 ${theme.bg} flex flex-col justify-between`}>
                  <span className={`text-xs font-medium ${theme.text}`}>{theme.name}</span>
                  <div className="space-y-1.5">
                    <div className={`h-1.5 rounded-full ${theme.card}`} />
                    <div className={`h-1.5 rounded-full w-2/3 ${theme.card} opacity-60`} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-900">
        <div className="max-w-5xl mx-auto px-6 py-24 text-center">
          <h2 className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-3">{t("cta.title")}</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-8">{t("cta.subtitle")}</p>
          <div className="flex items-center gap-4 justify-center">
            <Link
              href="/register"
              data-umami-event="cta-register"
              data-umami-event-location="home-bottom"
              className="rounded-lg bg-gray-900 dark:bg-white px-8 py-3 text-white dark:text-gray-900 font-medium hover:bg-gray-700 dark:hover:bg-gray-100 transition-colors text-sm"
            >
              {t("cta.button")}
            </Link>
            <a
              href={SOURCE_CODE_URL}
              className="rounded-lg border border-gray-200 dark:border-gray-700 px-8 py-3 text-gray-600 dark:text-gray-300 font-medium hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors text-sm"
              rel="noopener"
            >
              {tFooter("sourceCode")}
            </a>
          </div>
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
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
