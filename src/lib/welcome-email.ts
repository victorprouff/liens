import { getTranslations } from "next-intl/server";
import { sendMail } from "@/lib/mailer";
import { getProfileUrl } from "@/lib/utils";

const LOCALES = ["fr", "en", "es", "de", "it"];

/**
 * Sends the welcome email to a freshly registered user, in their language.
 * Never throws: a failing SMTP server must not break registration.
 */
export async function sendWelcomeEmail({ email, username, language }: { email: string; username: string; language?: string | null }) {
  try {
    const locale = language && LOCALES.includes(language) ? language : "fr";
    const t = await getTranslations({ locale, namespace: "welcomeEmail" });
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://liens.app";

    await sendMail({
      to: email,
      subject: t("subject"),
      text: t("body", {
        username,
        pageUrl: getProfileUrl(username),
        dashboardUrl: `${appUrl}/dashboard`,
        feedbackUrl: `${appUrl}/dashboard/feedback`,
      }),
    });
  } catch (err) {
    console.error("[welcome-email] failed:", err);
  }
}
