import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import { cookies } from "next/headers";
import Script from "next/script";
import "./globals.css";
import { getAppUrl } from "@/lib/app-url";

const umamiSrc = process.env.NEXT_PUBLIC_UMAMI_URL;
const umamiId  = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID;

const appUrl = getAppUrl();

const OG_LOCALES: Record<string, string> = {
  fr: "fr_FR",
  en: "en_US",
  es: "es_ES",
  de: "de_DE",
  it: "it_IT",
};

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return {
    title: { default: "liens.app", template: "%s | liens.app" },
    description: "Créez votre page de liens personnalisée. Simple, rapide et open source.",
    metadataBase: new URL(appUrl),
    openGraph: {
      siteName: "liens.app",
      type: "website",
      locale: OG_LOCALES[locale] ?? "fr_FR",
    },
    twitter: {
      card: "summary",
    },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const messages = await getMessages();
  const cookieStore = await cookies();
  const isDark = cookieStore.get("ADMIN_DARK")?.value === "1";

  return (
    <html lang={locale} className={`${GeistSans.variable} ${GeistMono.variable}${isDark ? " dark" : ""}`}>
      <body className="antialiased">
        <NextIntlClientProvider messages={messages}>
          {children}
        </NextIntlClientProvider>
        {umamiSrc && umamiId && (
          <Script src={umamiSrc} data-website-id={umamiId} strategy="afterInteractive" />
        )}
      </body>
    </html>
  );
}
