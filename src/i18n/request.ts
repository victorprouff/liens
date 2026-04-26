import { getRequestConfig } from "next-intl/server";
import { cookies, headers } from "next/headers";

const LOCALES = ["fr", "en", "es", "de", "it"] as const;
type Locale = (typeof LOCALES)[number];
const DEFAULT_LOCALE: Locale = "fr";

function parseAcceptLanguage(acceptLanguage: string | null): Locale | null {
  if (!acceptLanguage) return null;
  const langs = acceptLanguage
    .split(",")
    .map((part) => {
      const [lang, q] = part.trim().split(";q=");
      return { lang: lang.split("-")[0].toLowerCase(), q: q ? parseFloat(q) : 1 };
    })
    .sort((a, b) => b.q - a.q);
  for (const { lang } of langs) {
    if (LOCALES.includes(lang as Locale)) return lang as Locale;
  }
  return null;
}

export default getRequestConfig(async () => {
  const cookieStore = await cookies();
  const cookieLocale = cookieStore.get("NEXT_LOCALE")?.value;

  const locale: Locale =
    (LOCALES.includes(cookieLocale as Locale) ? (cookieLocale as Locale) : null) ??
    parseAcceptLanguage((await headers()).get("accept-language")) ??
    DEFAULT_LOCALE;

  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
