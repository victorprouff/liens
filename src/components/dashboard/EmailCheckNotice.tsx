"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { resendSignupCheckAction } from "@/lib/actions/email-check";

/** "Confirm your address to put your page online", with a button to get the email again. */
export function EmailCheckNotice({ email }: { email: string }) {
  const t = useTranslations("emailCheck");
  const router = useRouter();
  const [result, setResult] = useState<"sent" | "rateLimited" | "failed" | null>(null);
  const [pending, startTransition] = useTransition();

  // Back from the mailbox: the notice goes away if the link was used.
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") router.refresh(); };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [router]);

  return (
    <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-amber-950 dark:text-amber-100">
      <p className="font-medium">{t("title")}</p>
      <p className="mt-1 text-sm break-words">{t("text", { email })}</p>
      <div className="mt-1 flex flex-wrap items-center gap-x-4 text-sm">
        <button
          type="button"
          disabled={pending}
          onClick={() => startTransition(async () => setResult(await resendSignupCheckAction()))}
          className="min-h-11 font-medium underline underline-offset-4 disabled:opacity-60"
        >
          {pending ? t("sending") : t("resend")}
        </button>
        <span role="status">{result && t(result)}</span>
      </div>
    </div>
  );
}
