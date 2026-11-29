import { createTranslator } from "next-intl";

const LOCALES = ["fr", "en", "es", "de", "it"] as const;
export type EmailLocale = (typeof LOCALES)[number];

/**
 * Translator for emails sent outside a request (background jobs) or to
 * someone else than the visitor (page owner): the locale is the recipient's
 * saved language, not the request's.
 */
export async function emailTranslator(language: string | null | undefined, namespace: string) {
  const locale: EmailLocale = LOCALES.includes(language as EmailLocale) ? (language as EmailLocale) : "fr";
  const messages = (await import(`../../messages/${locale}.json`)).default;
  return { locale, messages, t: createTranslator({ locale, messages, namespace }) };
}
