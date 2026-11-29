/**
 * "Payment" block: a tip or payment button that opens the owner's payment
 * page (PayPal.me, Lydia, Stripe Payment Link, SumUp, Revolut, HelloAsso…).
 * Nothing is processed by liens.app: visitors pay on the provider's site.
 */

export type PaymentProvider =
  | "paypal" | "lydia" | "stripe" | "sumup" | "revolut" | "helloasso" | "kofi" | "buymeacoffee" | "tipeee" | "leetchi" | "other";

export const PAYMENT_PROVIDER_NAMES: Record<PaymentProvider, string | null> = {
  paypal: "PayPal",
  lydia: "Lydia",
  stripe: "Stripe",
  sumup: "SumUp",
  revolut: "Revolut",
  helloasso: "HelloAsso",
  kofi: "Ko-fi",
  buymeacoffee: "Buy Me a Coffee",
  tipeee: "Tipeee",
  leetchi: "Leetchi",
  other: null,
};

export const PAYMENT_ICON_PATH =
  "M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z";

const HOSTS: [PaymentProvider, string[]][] = [
  ["paypal", ["paypal.me", "paypal.com"]],
  ["lydia", ["lydia-app.com", "lydia.me"]],
  ["stripe", ["buy.stripe.com", "donate.stripe.com", "checkout.stripe.com"]],
  ["sumup", ["sumup.com", "sumup.me", "sumup.fr", "sumup.link"]],
  ["revolut", ["revolut.me", "revolut.com"]],
  ["helloasso", ["helloasso.com"]],
  ["kofi", ["ko-fi.com"]],
  ["buymeacoffee", ["buymeacoffee.com"]],
  ["tipeee", ["tipeee.com"]],
  ["leetchi", ["leetchi.com"]],
];

/** What the owner typed → an https address, or null (a scheme is added when missing). */
export function parsePaymentInput(input: string): string | null {
  const s = input.trim();
  if (!s) return null;
  const withScheme = /^[a-z]+:\/\//i.test(s) ? s : `https://${s}`;
  try {
    const u = new URL(withScheme);
    if (u.protocol !== "https:" || !u.hostname.includes(".")) return null;
    return u.toString();
  } catch {
    return null;
  }
}

export function getPaymentProvider(url: string | null | undefined): PaymentProvider {
  if (!url) return "other";
  let host: string;
  try { host = new URL(url).hostname.toLowerCase().replace(/^www\./, ""); } catch { return "other"; }
  for (const [id, hosts] of HOSTS) {
    if (hosts.some((h) => host === h || host.endsWith(`.${h}`))) return id;
  }
  return "other";
}
