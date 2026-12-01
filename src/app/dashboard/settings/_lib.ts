import { canUseCheckout } from "@/lib/paddle";

/** The Subscription section shows when checkout is open, or to anyone who already has a subscription. */
export function showSubscriptionSettings(user: { isAdmin: boolean; paddleSubscriptionId: string | null }): boolean {
  return canUseCheckout(user.isAdmin) || !!user.paddleSubscriptionId;
}
