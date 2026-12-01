"use client";

import { signIn } from "next-auth/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { browserSupportsWebAuthn, browserSupportsWebAuthnAutofill, startAuthentication, WebAuthnAbortService } from "@simplewebauthn/browser";
import { passkeyLoginOptionsAction } from "@/app/(auth)/login/actions";
import { authInputClass, authPrimaryButtonClass, authSecondaryButtonClass } from "./styles";

const noopSubscribe = () => () => {};

/**
 * Sign-in: passkey (button, or straight from the email field's autofill on
 * browsers that offer it) or email + password.
 */
export function CredentialsForm({ next = null }: { next?: string | null } = {}) {
  const t = useTranslations("auth");
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [passkeyLoading, setPasskeyLoading] = useState(false);
  const webauthn = useSyncExternalStore(noopSubscribe, browserSupportsWebAuthn, () => false);

  async function finishPasskey(autofill: boolean) {
    const optionsJSON = await passkeyLoginOptionsAction();
    if (!optionsJSON) {
      if (!autofill) setError(t("passkey.rateLimited"));
      return;
    }
    let response;
    try {
      response = await startAuthentication({ optionsJSON, useBrowserAutofill: autofill });
    } catch {
      // Cancelled by the person, or replaced by another request: nothing to show.
      return;
    }
    setPasskeyLoading(true);
    setError("");
    const res = await signIn("passkey", { response: JSON.stringify(response), redirect: false });
    if (res?.error || res?.ok === false) {
      setError(t("passkey.invalidError"));
      setPasskeyLoading(false);
      return;
    }
    router.push(next ?? "/dashboard");
    router.refresh();
  }

  useEffect(() => {
    // Autofill: the browser lists the saved passkeys under the email field.
    browserSupportsWebAuthnAutofill().then((ok) => {
      if (ok) finishPasskey(true).catch(() => {});
    });
    return () => WebAuthnAbortService.cancelCeremony();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handlePasskeyClick() {
    setError("");
    try {
      await finishPasskey(false);
    } catch {
      setError(t("passkey.invalidError"));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const res = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });

    if (res?.error || res?.ok === false) {
      setError(t("credentials.invalidError"));
      setLoading(false);
      return;
    }

    router.push(next ?? "/dashboard");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      {webauthn && (
        <>
          <button type="button" onClick={handlePasskeyClick} disabled={passkeyLoading} className={`flex items-center justify-center gap-2 ${authPrimaryButtonClass}`}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden>
              <path d="M7.864 4.243A7.5 7.5 0 0 1 19.5 10.5c0 2.92-.556 5.709-1.568 8.268M5.742 6.364A7.465 7.465 0 0 0 4.5 10.5a7.464 7.464 0 0 1-1.15 3.993m1.989 3.559A11.209 11.209 0 0 0 8.25 10.5a3.75 3.75 0 1 1 7.5 0c0 .527-.021 1.049-.064 1.565M12 10.5a14.94 14.94 0 0 1-3.6 9.75m6.633-4.596a18.666 18.666 0 0 1-2.485 5.33" />
            </svg>
            {passkeyLoading ? t("credentials.loading") : t("passkey.submit")}
          </button>
          <p className="-mt-3 text-center text-xs text-gray-400 dark:text-gray-500">{t("passkey.hint")}</p>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-200 dark:border-gray-700" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="bg-white dark:bg-gray-900 px-3 text-gray-400 dark:text-gray-500">{t("or")}</span>
            </div>
          </div>
        </>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
          Email
          <input
            type="email"
            name="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="username webauthn"
            className={authInputClass}
          />
        </label>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
          <span className="flex items-center justify-between">
            {t("credentials.password")}
            <Link href="/forgot-password" className="text-xs font-normal text-gray-500 dark:text-gray-400 underline hover:text-gray-900 dark:hover:text-gray-100">
              {t("forgotLink")}
            </Link>
          </span>
          <input
            type="password"
            name="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
            className={authInputClass}
          />
        </label>
        <button type="submit" disabled={loading} className={authSecondaryButtonClass}>
          {loading ? t("credentials.loading") : t("credentials.submit")}
        </button>
      </form>
    </div>
  );
}
