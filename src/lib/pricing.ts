/**
 * Premium pricing shown on the public pages (/premium, /terms).
 * Prices are in euros, taxes included (VAT is handled by the payment provider).
 */
export const PRICING = {
  currency: "EUR",
  monthly: 3,
  yearly: 24,
} as const;

/** Monthly equivalent of the yearly plan, rounded to cents. */
export const YEARLY_PER_MONTH = Math.round((PRICING.yearly / 12) * 100) / 100;

/**
 * Online checkout is not wired yet. While false, /premium shows the offer
 * with a "coming soon" call to action instead of a checkout button.
 */
export const PAYMENTS_ENABLED = process.env.NEXT_PUBLIC_PAYMENTS_ENABLED === "true";

export function formatPrice(amount: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: PRICING.currency,
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
}
