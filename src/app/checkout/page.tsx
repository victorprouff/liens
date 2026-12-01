import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { isPaddleConfigured, paddlePublicConfig } from "@/lib/paddle";
import { Logo } from "@/components/Logo";
import { PaddleLinkCheckout } from "./_components/PaddleLinkCheckout";

export const metadata: Metadata = { title: "Paiement", robots: { index: false, follow: false } };

const COPY = {
  fr: {
    title: "Paiement sécurisé",
    text: "Le formulaire de paiement s'ouvre automatiquement. S'il ne s'affiche pas, rouvrez le lien reçu par email.",
    done: "Merci, votre paiement a bien été pris en compte.",
    back: "Retour à liens.app",
  },
  en: {
    title: "Secure payment",
    text: "The payment form opens automatically. If it doesn't appear, open the link from your email again.",
    done: "Thank you, your payment has been received.",
    back: "Back to liens.app",
  },
};

/**
 * Paddle "default payment link": Paddle sends customers here with a ?_ptxn=
 * parameter (payment method update, invoices, renewal links from its emails)
 * and Paddle.js opens the matching checkout on its own.
 */
export default async function CheckoutPage() {
  if (!isPaddleConfigured()) redirect("/");
  const locale = (await getLocale()) === "fr" ? "fr" : "en";
  const c = COPY[locale];

  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950 px-4">
      <div className="w-full max-w-sm space-y-6 text-center">
        <div className="flex justify-center">
          <Logo size={44} textClassName="text-2xl font-bold text-gray-900 dark:text-gray-100" />
        </div>
        <PaddleLinkCheckout
          environment={paddlePublicConfig.environment}
          clientToken={paddlePublicConfig.clientToken}
          locale={locale}
          labels={c}
        />
      </div>
    </main>
  );
}
