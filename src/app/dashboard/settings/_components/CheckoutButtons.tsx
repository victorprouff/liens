"use client";

import Script from "next/script";
import { useState } from "react";
import { syncCheckoutAction, trackCheckoutOpenAction } from "../actions";

interface PaddleEvent {
  name?: string;
  data?: { transaction_id?: string };
}

declare global {
  interface Window {
    Paddle?: {
      Environment: { set: (env: string) => void };
      Initialize: (opts: { token: string; eventCallback?: (e: PaddleEvent) => void }) => void;
      Checkout: { open: (opts: unknown) => void; close: () => void };
    };
  }
}

interface Props {
  environment: "sandbox" | "production";
  clientToken: string;
  priceMonthly: string;
  priceYearly: string;
  userId: string;
  email: string;
  locale: string;
  labels: { monthly: string; yearly: string; yearlyBadge: string; loading: string };
}

let initialised = false;
let syncing = false;

const SUCCESS_PATH = "/dashboard/settings?checkout=success#subscription";

/**
 * On payment, ask the server to read the transaction from Paddle and activate
 * Premium straight away (instead of waiting for the webhook), then reload the
 * settings page. If that fails, the webhook still activates it.
 */
async function onPaddleEvent(e: PaddleEvent) {
  if (e.name !== "checkout.completed" || syncing) return;
  syncing = true;
  const txn = e.data?.transaction_id;
  try {
    if (txn) await syncCheckoutAction(txn);
  } finally {
    window.Paddle?.Checkout.close();
    const [target] = SUCCESS_PATH.split("#");
    if (window.location.pathname + window.location.search === target) window.location.reload();
    else window.location.assign(SUCCESS_PATH);
  }
}

export function CheckoutButtons({ environment, clientToken, priceMonthly, priceYearly, userId, email, locale, labels }: Props) {
  const [ready, setReady] = useState(typeof window !== "undefined" && !!window.Paddle);

  function init() {
    if (!window.Paddle || initialised) return setReady(!!window.Paddle);
    if (environment === "sandbox") window.Paddle.Environment.set("sandbox");
    window.Paddle.Initialize({ token: clientToken, eventCallback: onPaddleEvent });
    initialised = true;
    setReady(true);
  }

  function open(priceId: string) {
    if (!window.Paddle) return;
    if (!initialised) init();
    trackCheckoutOpenAction(priceId === priceYearly ? "yearly" : "monthly").catch(() => {});
    window.Paddle.Checkout.open({
      items: [{ priceId, quantity: 1 }],
      customer: { email },
      customData: { userId },
      settings: {
        displayMode: "overlay",
        locale,
      },
    });
  }

  const btn = "rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50";

  return (
    <>
      <Script src="https://cdn.paddle.com/paddle/v2/paddle.js" strategy="afterInteractive" onReady={init} />
      <div className="flex flex-col sm:flex-row gap-2">
        <button type="button" disabled={!ready} onClick={() => open(priceYearly)} className={`${btn} bg-amber-500 hover:bg-amber-600 text-white`}>
          {ready ? labels.yearly : labels.loading}
          <span className="ml-2 rounded-full bg-white/20 px-2 py-0.5 text-xs">{labels.yearlyBadge}</span>
        </button>
        <button type="button" disabled={!ready} onClick={() => open(priceMonthly)} className={`${btn} border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800`}>
          {ready ? labels.monthly : labels.loading}
        </button>
      </div>
    </>
  );
}
