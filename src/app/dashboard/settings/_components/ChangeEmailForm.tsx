"use client";

import { startTransition, useActionState, useState, useSyncExternalStore, useTransition } from "react";
import { useTranslations } from "next-intl";
import { browserSupportsWebAuthn, startAuthentication } from "@simplewebauthn/browser";
import { cancelEmailChangeAction, changeEmailAction, emailChangePasskeyOptionsAction } from "../actions";

const noopSubscribe = () => () => {};

const inputClass =
  "mt-1 block w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:border-gray-900 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-gray-400";

/**
 * Settings → Account: change the email. The person confirms with their
 * password (or a passkey when the account has none), then opens the link
 * sent to the new address; until then the current address stays.
 */
export function ChangeEmailForm({
  currentEmail,
  hasPassword,
  pendingEmail,
}: {
  currentEmail: string;
  hasPassword: boolean;
  pendingEmail: string | null;
}) {
  const t = useTranslations("settings");
  const [state, action, isPending] = useActionState(changeEmailAction, null);
  const [passkeyError, setPasskeyError] = useState<string | null>(null);
  const [prompting, setPrompting] = useState(false);
  const [cancelling, startCancel] = useTransition();
  const passkeySupported = useSyncExternalStore(noopSubscribe, browserSupportsWebAuthn, () => true);

  /** Accounts without a password: ask the passkey first, then send the form with its answer. */
  async function submitWithPasskey(e: React.FormEvent<HTMLFormElement>) {
    if (hasPassword) return;
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    setPasskeyError(null);
    setPrompting(true);
    try {
      const options = await emailChangePasskeyOptionsAction();
      if (!options) return setPasskeyError("emailPasskeyFailed");
      let response;
      try {
        response = await startAuthentication({ optionsJSON: options });
      } catch {
        // Closed or cancelled by the person.
        return;
      }
      formData.set("passkeyResponse", JSON.stringify(response));
      startTransition(() => action(formData));
    } catch {
      setPasskeyError("emailPasskeyFailed");
    } finally {
      setPrompting(false);
    }
  }

  const error = passkeyError ?? (state && "error" in state ? state.error : null);
  const busy = isPending || prompting;

  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-6 space-y-5">
      <h2 className="font-semibold text-gray-900 dark:text-gray-100">{t("emailTitle")}</h2>

      {state && "success" in state && !passkeyError && (
        <p className="text-sm text-green-600 dark:text-green-400">{t(state.success)}</p>
      )}
      {error && <p className="text-sm text-red-600 dark:text-red-400">{t(error)}</p>}

      {pendingEmail && (
        <div className="rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 px-3 py-2 text-sm text-amber-800 dark:text-amber-200 space-y-1">
          <p>{t("emailPending", { email: pendingEmail })}</p>
          <button
            type="button"
            disabled={cancelling}
            onClick={() => startCancel(() => cancelEmailChangeAction())}
            className="underline hover:no-underline disabled:opacity-50"
          >
            {t("emailPendingCancel")}
          </button>
        </div>
      )}

      <form action={action} onSubmit={submitWithPasskey} className="space-y-4">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
          {t("emailCurrent")}
          <input
            type="text"
            value={currentEmail}
            disabled
            className={`${inputClass} opacity-50 cursor-not-allowed`}
          />
        </label>

        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
          {t("emailNew")}
          <input
            type="email"
            name="email"
            required
            maxLength={254}
            autoComplete="email"
            className={inputClass}
          />
        </label>

        {hasPassword ? (
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
            {t("passwordConfirm")}
            <input
              type="password"
              name="password"
              required
              autoComplete="current-password"
              className={inputClass}
            />
          </label>
        ) : (
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {passkeySupported ? t("emailPasskeyHint") : t("passkeyUnsupported")}
          </p>
        )}

        <p className="text-xs text-gray-500 dark:text-gray-400">{t("emailChangeHint")}</p>

        <button
          type="submit"
          disabled={busy || (!hasPassword && !passkeySupported)}
          className="rounded-lg bg-gray-900 dark:bg-white px-4 py-2 text-sm font-medium text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-gray-100 disabled:opacity-50 transition-colors"
        >
          {prompting ? t("passkeyAdding") : isPending ? t("saving") : t("emailSubmit")}
        </button>
      </form>
    </div>
  );
}
