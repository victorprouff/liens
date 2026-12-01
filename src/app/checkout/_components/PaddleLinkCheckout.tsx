"use client";

import Script from "next/script";
import Link from "next/link";
import { useState } from "react";

interface Props {
  environment: "sandbox" | "production";
  clientToken: string;
  locale: string;
  labels: { title: string; text: string; done: string; back: string };
}

type PaddleGlobal = {
  Environment: { set: (env: string) => void };
  Initialize: (opts: { token: string; checkout?: { settings?: { locale?: string } }; eventCallback?: (e: { name?: string }) => void }) => void;
};

export function PaddleLinkCheckout({ environment, clientToken, locale, labels }: Props) {
  const [done, setDone] = useState(false);

  function init() {
    const paddle = (window as unknown as { Paddle?: PaddleGlobal }).Paddle;
    if (!paddle) return;
    if (environment === "sandbox") paddle.Environment.set("sandbox");
    // With a ?_ptxn= parameter in the URL, Paddle.js opens that checkout by itself.
    paddle.Initialize({
      token: clientToken,
      checkout: { settings: { locale } },
      eventCallback: (e) => { if (e.name === "checkout.completed") setDone(true); },
    });
  }

  return (
    <div className="space-y-4">
      <Script src="https://cdn.paddle.com/paddle/v2/paddle.js" strategy="afterInteractive" onReady={init} />
      <h1 className="text-xl font-semibold text-gray-900 dark:text-gray-100">{labels.title}</h1>
      <p className="text-sm text-gray-500 dark:text-gray-400">{done ? labels.done : labels.text}</p>
      <Link href="/" className="inline-block text-sm underline text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100">{labels.back}</Link>
    </div>
  );
}
