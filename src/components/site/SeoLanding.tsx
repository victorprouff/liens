import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAppUrl } from "@/lib/app-url";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { DemoGallery } from "@/components/DemoGallery";
import { getDemoProfile } from "@/lib/demo-profiles";
import { SEO_PAGES, type SeoPage } from "@/lib/seo-pages";

/** These pages sell the hosted service: self-hosted instances don't show them. */
export function assertSeoPagesEnabled() {
  if (process.env.MULTI_TENANT !== "true") redirect("/");
}

export function seoMetadata(page: SeoPage): Metadata {
  const url = `${getAppUrl()}/${page.path}`;
  return {
    title: { absolute: `${page.metaTitle} | liens.app` },
    description: page.metaDescription,
    alternates: { canonical: url },
    openGraph: { title: page.metaTitle, description: page.metaDescription, url, locale: "fr_FR" },
    twitter: { card: "summary_large_image", title: page.metaTitle, description: page.metaDescription },
  };
}

/** Landing page for one audience (restaurants, artists…). French only, see lib/seo-pages.ts. */
export function SeoLanding({ page }: { page: SeoPage }) {
  const appUrl = getAppUrl();
  const url = `${appUrl}/${page.path}`;
  const others = SEO_PAGES.filter((p) => p.path !== page.path);

  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: page.metaTitle,
      description: page.metaDescription,
      url,
      inLanguage: "fr",
      isPartOf: { "@type": "WebSite", name: "liens.app", url: appUrl },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "liens.app", item: appUrl },
        { "@type": "ListItem", position: 2, name: page.navLabel, item: url },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: page.faq.map(({ q, a }) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    },
  ];

  const cta = (location: string) => (
    <Link
      href="/register"
      data-umami-event="cta-register"
      data-umami-event-location={`seo-${page.path.replace("/", "-")}-${location}`}
      className="inline-block rounded-lg bg-gray-900 dark:bg-white px-8 py-3 text-white dark:text-gray-900 font-medium hover:bg-gray-700 dark:hover:bg-gray-100 transition-colors text-sm"
    >
      Créer ma page gratuitement
    </Link>
  );

  return (
    <main lang="fr" className="min-h-screen bg-white dark:bg-gray-950">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <SiteHeader />

      <section className="max-w-3xl mx-auto px-6 pt-20 pb-16 text-center">
        <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-gray-900 dark:text-gray-100 mb-6 leading-tight">
          {page.h1}
        </h1>
        <p className="text-lg text-gray-500 dark:text-gray-400 mb-10 leading-relaxed">{page.intro}</p>
        {cta("hero")}
      </section>

      {page.demo && (
        <section className="border-t border-gray-100 dark:border-gray-800">
          <div className="max-w-5xl mx-auto px-6 pt-16 pb-8 text-center">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-2">Un exemple à tester</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Une page d&apos;exemple, avec de vrais blocs. Cliquez dessus pour l&apos;essayer.
            </p>
          </div>
          <DemoGallery demos={[{ ...page.demo, premium: getDemoProfile(page.demo.slug)?.premium ?? false }]} />
        </section>
      )}

      <section className="border-t border-gray-100 dark:border-gray-800">
        <div className="max-w-5xl mx-auto px-6 py-20">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-10">{page.featuresTitle}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-10">
            {page.features.map((f) => (
              <div key={f.title} className="space-y-2">
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">
                  {f.title}
                  {f.premium && (
                    <span className="ml-2 align-middle rounded-full bg-amber-100 dark:bg-amber-900/40 px-2 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">
                      Premium
                    </span>
                  )}
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
          <p className="mt-10 text-sm text-gray-500 dark:text-gray-400">
            {page.features.some((f) => f.premium) && "Tout le reste est gratuit. "}
            <Link href="/premium" className="underline hover:text-gray-900 dark:hover:text-gray-100">
              Comparer l&apos;offre gratuite et Premium
            </Link>
          </p>
        </div>
      </section>

      <section className="border-t border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-900">
        <div className="max-w-3xl mx-auto px-6 py-20">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-8">{page.stepsTitle}</h2>
          <ol className="space-y-4 mb-10">
            {page.steps.map((step, i) => (
              <li key={step} className="flex gap-4">
                <span className="text-xs font-mono text-gray-400 dark:text-gray-500 pt-1">0{i + 1}</span>
                <span className="text-gray-700 dark:text-gray-300">{step}</span>
              </li>
            ))}
          </ol>
          {cta("steps")}
        </div>
      </section>

      <section className="border-t border-gray-100 dark:border-gray-800">
        <div className="max-w-2xl mx-auto px-6 py-20">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-10">Questions fréquentes</h2>
          <dl className="space-y-6">
            {page.faq.map(({ q, a }) => (
              <div key={q} className="border-b border-gray-100 dark:border-gray-800 pb-6 last:border-0 last:pb-0">
                <dt className="font-medium text-gray-900 dark:text-gray-100 mb-2">{q}</dt>
                <dd className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed">{a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="border-t border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-900">
        <div className="max-w-5xl mx-auto px-6 py-20 text-center">
          <h2 className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-3">{page.ctaTitle}</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-8">{page.ctaText}</p>
          {cta("bottom")}
          <nav aria-label="Liens.app pour d'autres métiers" className="mt-12 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm">
            <span className="text-gray-400 dark:text-gray-500">Voir aussi :</span>
            {others.map((p) => (
              <Link key={p.path} href={`/${p.path}`} className="text-gray-600 dark:text-gray-300 underline hover:text-gray-900 dark:hover:text-gray-100">
                {p.navLabel}
              </Link>
            ))}
          </nav>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
