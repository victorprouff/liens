import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { auth } from "@/lib/auth";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { DarkModeToggle } from "@/components/dashboard/DarkModeToggle";
import { Logo } from "@/components/Logo";
import { THEMES } from "@/lib/themes";
import { HeroUsernameForm } from "@/components/HeroUsernameForm";

export const metadata: Metadata = {
  title: "liens.app – Votre page de liens personnalisée",
  description: "Créez votre page de liens en 30 secondes. Liens illimités, 6 thèmes, analytics. Gratuit et open source.",
  openGraph: {
    title: "liens.app – Votre page de liens personnalisée",
    description: "Créez votre page de liens en 30 secondes. Liens illimités, 6 thèmes, analytics. Gratuit et open source.",
    url: "https://liens.app",
  },
  twitter: {
    card: "summary_large_image",
    title: "liens.app – Votre page de liens personnalisée",
    description: "Créez votre page de liens en 30 secondes. Liens illimités, 6 thèmes, analytics. Gratuit et open source.",
  },
};

const MOCK_HOURS = [
  { day: "Lun", slots: null },
  { day: "Mar", slots: "12:00–14:30 · 19:00–22:30" },
  { day: "Mer", slots: "12:00–14:30 · 19:00–22:30" },
  { day: "Jeu", slots: "12:00–14:30 · 19:00–22:30" },
  { day: "Ven", slots: "12:00–14:30 · 19:00–23:00" },
  { day: "Sam", slots: "12:00–15:00 · 19:00–23:00" },
  { day: "Dim", slots: null },
];

const MOCK_PROFILES = [
  {
    id: "restaurant" as const,
    theme: THEMES.sunset,
    avatarUrl: "images/exemples/restaurant.svg",
    avatarSize: 128,
    avatar: { bg: "#FDBA74", hair: "#7C2D12", skin: "#FDE8D8" },
    name: "Le Petit Bistro",
    tagline: "Cuisine française · Paris 11e",
    bio: "Une table conviviale au cœur du 11e, autour de produits frais du marché et d'une carte qui change chaque semaine.",
    links: ["Notre menu", "Réserver une table", "Instagram"],
    hours: MOCK_HOURS,
    address: { line1: "15 rue de la Roquette", city: "75011 Paris", country: "France" },
  },
  {
    id: "artist" as const,
    theme: THEMES.dark,
    avatarUrl: "images/exemples/sofia_moreau_avatar.svg",
    avatarSize: 100,
    avatar: { bg: "#3B0764", hair: "#A78BFA", skin: "#F5F3FF" },
    name: "Sofia Moreau",
    tagline: "Musicienne & compositrice",
    bio: "Entre folk et électro, je compose des paysages sonores depuis Lyon. Mon nouvel EP \"Éclipse\" est disponible partout.",
    links: ["Nouvel EP", "Dates de concert", "Spotify", "Instagram"],
    hours: null,
    address: null,
  },
  {
    id: "influencer" as const,
    theme: THEMES.ocean,
    avatarUrl: "images/exemples/lucas_chen_avatar.svg",
    avatarSize: 200,
    avatar: { bg: "#0369A1", hair: "#0F172A", skin: "#FDE8D8" },
    name: "Lucas Chen",
    tagline: "Lifestyle & voyage",
    bio: "Je partage mes aventures à travers le monde, mes coups de cœur mode et les bonnes adresses que je découvre chemin faisant.",
    links: ["Ma boutique", "YouTube", "TikTok", "Newsletter"],
    hours: null,
    address: null,
  },
  {
    id: "freelance" as const,
    theme: THEMES.minimal,
    avatarUrl: "images/exemples/marie_dupont_avatar.svg",
    avatarSize: 156,
    avatar: { bg: "#E2E8F0", hair: "#1E293B", skin: "#FDE8D8" },
    name: "Marie Dupont",
    tagline: "Développeuse web freelance",
    bio: "Je conçois des interfaces rapides et accessibles pour les startups et PME. Disponible pour de nouvelles missions.",
    links: ["Portfolio", "GitHub", "LinkedIn", "Me contacter"],
    hours: null,
    address: null,
  },
];

export default async function HomePage() {
  if (process.env.MULTI_TENANT !== "true") {
    const session = await auth();
    redirect(session ? "/dashboard" : "/login");
  }

  const [t, cookieStore] = await Promise.all([getTranslations("home"), cookies()]);
  const isDark = cookieStore.get("ADMIN_DARK")?.value === "1";

  const features = [
    { key: "links",      title: t("features.links.title"),      desc: t("features.links.desc") },
    { key: "themes",     title: t("features.themes.title"),     desc: t("features.themes.desc") },
    { key: "analytics",  title: t("features.analytics.title"),  desc: t("features.analytics.desc") },
    { key: "opensource", title: t("features.opensource.title"), desc: t("features.opensource.desc") },
  ];

  const usecaseLabels = {
    restaurant: t("usecases.labels.restaurant"),
    artist:     t("usecases.labels.artist"),
    influencer: t("usecases.labels.influencer"),
    freelance:  t("usecases.labels.freelance"),
  };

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
      description: "Créez votre page de liens personnalisée. Liens illimités, 6 thèmes, analytics. Gratuit et open source.",
      url: "https://liens.app",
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
      <header className="border-b border-gray-100 dark:border-gray-800">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <Logo size={28} textClassName="text-gray-900 dark:text-gray-100" />
          <div className="flex items-center gap-4">
            <LanguageSwitcher />
            <DarkModeToggle isDark={isDark} />
            <Link href="/login" className="text-sm text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100 transition-colors hidden sm:block">
              {t("nav.login")}
            </Link>
            <Link href="/register" className="rounded-lg bg-gray-900 dark:bg-white px-4 py-2 text-sm font-medium text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-gray-100 transition-colors">
              {t("nav.register")}
            </Link>
          </div>
        </div>
      </header>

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
        <div className="overflow-x-auto snap-x snap-mandatory pb-10 scrollbar-hide">
          <div className="flex justify-center gap-4 px-6 min-w-full w-max">
            {MOCK_PROFILES.map((profile) => (
              <div key={profile.id} className="flex flex-col gap-2 snap-start w-[400px] shrink-0">
                <div className={`rounded-2xl ${profile.theme.bg} ring-1 ring-black/5 dark:ring-white/5 h-[520px] overflow-hidden`}>
                  <div className="h-full overflow-y-auto p-5 space-y-4 scrollbar-hide">
                    {/* Profile header */}
                    <div className="flex flex-col items-center gap-2 text-center">
                      <div className="rounded-full overflow-hidden shrink-0" style={{ width: profile.avatarSize, height: profile.avatarSize }}>
                        {profile.avatarUrl ? (
                          <img src={profile.avatarUrl} alt={profile.name} className="w-full h-full object-cover" />
                        ) : (
                          <svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
                            <circle cx="20" cy="20" r="20" fill={profile.avatar.bg} />
                            <circle cx="20" cy="13" r="9.5" fill={profile.avatar.hair} />
                            <circle cx="20" cy="15.5" r="7.5" fill={profile.avatar.skin} />
                            <path d="M4 40 C4 29 12 26 20 26 C28 26 36 29 36 40Z" fill={profile.avatar.skin} />
                          </svg>
                        )}
                      </div>
                      <div>
                        <p className={`text-sm font-semibold leading-tight ${profile.theme.text}`}>{profile.name}</p>
                        <p className={`text-xs mt-0.5 ${profile.theme.subtext}`}>{profile.tagline}</p>
                        <p className={`text-xs mt-2 leading-relaxed ${profile.theme.subtext} opacity-80`}>{profile.bio}</p>
                      </div>
                    </div>

                    {/* Mock links */}
                    <div className="flex flex-col gap-1.5">
                      {profile.links.map((link) => (
                        <div key={link} className={`rounded-lg px-3 py-1.5 text-xs text-center truncate ${profile.theme.button} ${profile.theme.buttonText}`}>
                          {link}
                        </div>
                      ))}
                    </div>

                    {/* Mock hours */}
                    {profile.hours && (
                      <div className={`rounded-xl overflow-hidden ${profile.theme.card}`}>
                        <div className="px-3 py-2.5 flex items-center justify-between border-b border-black/10">
                          <span className={`text-xs font-semibold ${profile.theme.text}`}>Nos horaires</span>
                          <span className="text-xs px-1.5 py-0.5 rounded-full font-medium bg-green-100 text-green-700">Ouvert</span>
                        </div>
                        <div className="px-3 py-1.5 space-y-0.5">
                          {profile.hours.map(({ day, slots }) => (
                            <div key={day} className="flex justify-between items-baseline gap-2 py-0.5 text-xs">
                              <span className={profile.theme.subtext}>{day}</span>
                              <span className={`text-right ${profile.theme.subtext} opacity-70`}>
                                {slots ?? "Fermé"}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Mock address */}
                    {profile.address && (
                      <div className={`rounded-xl overflow-hidden ${profile.theme.card}`}>
                        <div className="px-3 py-2.5 border-b border-black/10 flex items-center gap-1.5">
                          <svg className={`w-3.5 h-3.5 shrink-0 ${profile.theme.subtext} opacity-70`} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                            <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/><circle cx="12" cy="9" r="2.5"/>
                          </svg>
                          <span className={`text-xs font-semibold ${profile.theme.text}`}>Notre adresse</span>
                        </div>
                        <div className="px-3 py-2.5 space-y-2">
                          <div className={`text-xs space-y-0.5 ${profile.theme.subtext}`}>
                            <p>{profile.address.line1}</p>
                            <p>{profile.address.city}</p>
                            <p>{profile.address.country}</p>
                          </div>
                          <div className={`flex items-center justify-center gap-1.5 w-full rounded-lg px-3 py-2 text-xs font-medium ${profile.theme.button} ${profile.theme.buttonText}`}>
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                              <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/><circle cx="12" cy="9" r="2.5"/>
                            </svg>
                            Voir sur OpenStreetMap
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                <p className="text-xs text-center text-gray-400 dark:text-gray-500">{usecaseLabels[profile.id]}</p>
              </div>
            ))}
          </div>
        </div>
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
              href="/login"
              className="rounded-lg bg-gray-900 dark:bg-white px-8 py-3 text-white dark:text-gray-900 font-medium hover:bg-gray-700 dark:hover:bg-gray-100 transition-colors text-sm"
            >
              {t("cta.button")}
            </Link>
            <a
              href="https://forge.victorprouff.fr/victor/liens.app"
              className="rounded-lg border border-gray-200 dark:border-gray-700 px-8 py-3 text-gray-600 dark:text-gray-300 font-medium hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors text-sm"
            >
              Git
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

      {/* Footer */}
      <footer className="border-t border-gray-100 dark:border-gray-800 py-6">
        <div className="flex items-center justify-center gap-4">
          <div className="flex items-center gap-1.5">
            <Logo size={14} showText={false} />
            <span className="text-xs text-gray-300 dark:text-gray-600">liens.app</span>
          </div>
          <Link href="/privacy" className="text-xs text-gray-300 dark:text-gray-600 hover:text-gray-500 dark:hover:text-gray-400 transition-colors">
            Politique de confidentialité
          </Link>
        </div>
      </footer>
    </main>
  );
}
