"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { browserSupportsWebAuthn, sendSignal, startRegistration, WebAuthnError } from "@simplewebauthn/browser";
import {
  deletePasskeyAction,
  passkeyRegistrationOptionsAction,
  passkeyRegistrationVerifyAction,
  renamePasskeyAction,
} from "../passkey-actions";

const noopSubscribe = () => () => {};

export interface PasskeyItem {
  id: string;
  name: string;
  backedUp: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}

/** Settings → Account: add, rename and remove the passkeys of the account. */
export function PasskeysSection({ passkeys, hasPassword }: { passkeys: PasskeyItem[]; hasPassword: boolean }) {
  const t = useTranslations("settings");
  const format = useFormatter();
  const router = useRouter();
  const supported = useSyncExternalStore(noopSubscribe, browserSupportsWebAuthn, () => true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: "error" | "success"; key: string } | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [, startTransition] = useTransition();

  async function add() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await passkeyRegistrationOptionsAction();
      if (!res.ok) return setMessage({ type: "error", key: res.error });
      let response;
      try {
        response = await startRegistration({ optionsJSON: res.options });
      } catch (err) {
        if (err instanceof WebAuthnError && err.code === "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED") {
          return setMessage({ type: "error", key: "passkeyAlreadyRegistered" });
        }
        // Closed or cancelled by the person.
        return;
      }
      const verified = await passkeyRegistrationVerifyAction(response);
      if (!verified.ok) return setMessage({ type: "error", key: verified.error });
      setMessage({ type: "success", key: "passkeyAdded" });
      startTransition(() => router.refresh());
    } catch {
      setMessage({ type: "error", key: "passkeyError" });
    } finally {
      setBusy(false);
    }
  }

  async function remove(item: PasskeyItem) {
    if (!window.confirm(t("passkeyDeleteConfirm", { name: item.name }))) return;
    setMessage(null);
    const res = await deletePasskeyAction(item.id);
    if (!res.ok) return setMessage({ type: "error", key: res.error });
    // Tells the password manager / phone to drop it too, where supported.
    sendSignal({
      signalName: "unknownCredential",
      rpID: window.location.hostname,
      credentialID: res.credentialId,
    }).catch(() => {});
    startTransition(() => router.refresh());
  }

  async function saveName(id: string) {
    const res = await renamePasskeyAction(id, draft);
    if (!res.ok) return setMessage({ type: "error", key: res.error });
    setEditing(null);
    startTransition(() => router.refresh());
  }

  const date = (iso: string) => format.dateTime(new Date(iso), { day: "numeric", month: "short", year: "numeric" });

  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-6 space-y-5">
      <div>
        <h2 className="font-semibold text-gray-900 dark:text-gray-100">{t("passkeysTitle")}</h2>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{t("passkeysDescription")}</p>
      </div>

      {message && (
        <p className={`text-sm ${message.type === "error" ? "text-red-600 dark:text-red-400" : "text-green-600 dark:text-green-400"}`}>
          {t(message.key)}
        </p>
      )}

      {passkeys.length > 0 && (
        <ul className="divide-y divide-gray-100 dark:divide-gray-800 rounded-lg border border-gray-200 dark:border-gray-800">
          {passkeys.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                {editing === p.id ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      saveName(p.id);
                    }}
                    className="flex gap-2"
                  >
                    <input
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      maxLength={60}
                      autoFocus
                      className="min-w-0 flex-1 rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-2 py-1 text-sm text-gray-900 dark:text-gray-100"
                    />
                    <button type="submit" className="text-sm font-medium text-gray-900 dark:text-gray-100">{t("passkeySave")}</button>
                    <button type="button" onClick={() => setEditing(null)} className="text-sm text-gray-500">{t("passkeyCancel")}</button>
                  </form>
                ) : (
                  <p className="truncate text-sm font-medium text-gray-900 dark:text-gray-100">{p.name}</p>
                )}
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {t("passkeyCreated", { date: date(p.createdAt) })}
                  {" · "}
                  {p.lastUsedAt ? t("passkeyLastUsed", { date: date(p.lastUsedAt) }) : t("passkeyNeverUsed")}
                  {p.backedUp && ` · ${t("passkeySynced")}`}
                </p>
              </div>
              {editing !== p.id && (
                <div className="flex shrink-0 gap-3 text-sm">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(p.id);
                      setDraft(p.name);
                    }}
                    className="text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100"
                  >
                    {t("passkeyRename")}
                  </button>
                  <button type="button" onClick={() => remove(p)} className="text-red-600 hover:text-red-700 dark:text-red-400">
                    {t("passkeyDelete")}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {!hasPassword && passkeys.length === 1 && (
        <p className="text-xs text-gray-500 dark:text-gray-400">{t("passkeyOnlyOneHint")}</p>
      )}

      {supported ? (
        <button
          type="button"
          onClick={add}
          disabled={busy}
          className="rounded-lg bg-gray-900 dark:bg-white px-4 py-2 text-sm font-medium text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-gray-100 disabled:opacity-50 transition-colors"
        >
          {busy ? t("passkeyAdding") : t("passkeyAdd")}
        </button>
      ) : (
        <p className="text-sm text-gray-500 dark:text-gray-400">{t("passkeyUnsupported")}</p>
      )}
    </div>
  );
}
