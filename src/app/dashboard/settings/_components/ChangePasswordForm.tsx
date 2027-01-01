"use client";

import Link from "next/link";
import { startTransition, useActionState, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { browserSupportsWebAuthn } from "@simplewebauthn/browser";
import { changePasswordAction } from "../actions";
import { askPasskeyProof } from "./passkey-proof";

const noopSubscribe = () => () => {};

const inputClass =
  "mt-1 block w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:border-gray-900 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-gray-400";

/**
 * Settings → Account: change the password. Confirmed with the current one, or
 * with a passkey when the account has none; an account with neither goes
 * through "forgot password" (the link proves the address is theirs).
 */
export function ChangePasswordForm({ hasPassword, hasPasskey }: { hasPassword: boolean; hasPasskey: boolean }) {
  const t = useTranslations("settings");
  const [state, action, isPending] = useActionState(changePasswordAction, null);
  const [passkeyError, setPasskeyError] = useState(false);
  const [prompting, setPrompting] = useState(false);
  const passkeySupported = useSyncExternalStore(noopSubscribe, browserSupportsWebAuthn, () => true);
  const needsPasskey = !hasPassword && hasPasskey;

  /** Accounts without a password: ask the passkey first, then send the form with its answer. */
  async function submitWithPasskey(e: React.FormEvent<HTMLFormElement>) {
    if (!needsPasskey) return;
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    setPasskeyError(false);
    setPrompting(true);
    try {
      const proof = await askPasskeyProof();
      if (!proof) return; // closed or cancelled by the person
      formData.set("passkeyResponse", proof);
      startTransition(() => action(formData));
    } catch {
      setPasskeyError(true);
    } finally {
      setPrompting(false);
    }
  }

  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-6 space-y-5">
      <div>
        <h2 className="font-semibold text-gray-900 dark:text-gray-100">{t("passwordTitle")}</h2>
        {!hasPassword && (
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{t("passwordNoPasswordHint")}</p>
        )}
      </div>

      {!hasPassword && !hasPasskey && (
        <p className="text-sm text-gray-700 dark:text-gray-300">
          {t("reauthNoMethod")}{" "}
          <Link href="/forgot-password" className="font-medium underline">{t("reauthNoMethodCta")}</Link>
        </p>
      )}

      {state && "success" in state && !passkeyError && (
        <p className="text-sm text-green-600 dark:text-green-400">{t(state.success)}</p>
      )}
      {passkeyError && <p className="text-sm text-red-600 dark:text-red-400">{t("emailPasskeyFailed")}</p>}
      {state && "error" in state && !passkeyError && (
        <p className="text-sm text-red-600 dark:text-red-400">{t(state.error)}</p>
      )}

      {(hasPassword || hasPasskey) && <form action={action} onSubmit={submitWithPasskey} className="space-y-4">
        {hasPassword && (
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
            {t("currentPassword")}
            <input
              type="password"
              name="currentPassword"
              required
              autoComplete="current-password"
              className={inputClass}
            />
          </label>
        )}

        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
          {t("newPassword")}
          <input
            type="password"
            name="newPassword"
            required
            minLength={10}
            autoComplete="new-password"
            className={inputClass}
          />
        </label>

        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
          {t("confirmNewPassword")}
          <input
            type="password"
            name="confirmPassword"
            required
            minLength={10}
            autoComplete="new-password"
            className={inputClass}
          />
        </label>

        {needsPasskey && (
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {passkeySupported ? t("emailPasskeyHint") : t("passkeyUnsupported")}
          </p>
        )}

        <button
          type="submit"
          disabled={isPending || prompting || (needsPasskey && !passkeySupported)}
          className="rounded-lg bg-gray-900 dark:bg-white px-4 py-2 text-sm font-medium text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-gray-100 disabled:opacity-50 transition-colors"
        >
          {isPending ? t("saving") : hasPassword ? t("passwordSubmit") : t("passwordSetSubmit")}
        </button>
      </form>}
    </div>
  );
}
