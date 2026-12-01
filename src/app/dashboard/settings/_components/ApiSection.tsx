"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  createApiKeyAction, createWebhookAction, deleteWebhookAction, revokeApiKeyAction,
  setWebhookEnabledAction, testWebhookAction,
} from "../api-actions";
import { API_SCOPES, FULL_ACCESS } from "@/lib/api/scopes";
import { McpConnectGuide } from "./McpConnectGuide";

export interface ApiKeyRow {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  /** Connected through OAuth (claude.ai, ChatGPT…) rather than a personal key. */
  oauth: boolean;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface WebhookRow {
  id: string;
  url: string;
  enabled: boolean;
  lastStatus: number | null;
  lastError: string | null;
  lastDeliveredAt: string | null;
}

const btn = "rounded-lg border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50 transition-colors";
const input = "w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-gray-900 dark:focus:ring-gray-100";

function SecretBox({ label, value }: { label: string; value: string }) {
  const t = useTranslations("settings");
  const [copied, setCopied] = useState(false);
  return (
    <div className="rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 p-3 space-y-2">
      <p className="text-xs text-amber-800 dark:text-amber-300">{label}</p>
      <div className="flex gap-2">
        <code className="flex-1 min-w-0 break-all rounded bg-white dark:bg-gray-900 px-2 py-1 text-xs text-gray-900 dark:text-gray-100">{value}</code>
        <button
          type="button"
          className={btn}
          onClick={() => {
            navigator.clipboard?.writeText(value).then(() => setCopied(true), () => {});
          }}
        >
          {copied ? t("apiCopied") : t("apiCopy")}
        </button>
      </div>
    </div>
  );
}

/** "Full access", "Read only" or the list of the parts the key may change. */
function useRightsLabel() {
  const t = useTranslations("settings");
  return (scopes: string[]) =>
    scopes.includes(FULL_ACCESS) ? t("apiRightsFull")
      : scopes.length === 0 ? t("apiRightsReadOnly")
      : t("apiRightsSome", { parts: API_SCOPES.filter((s) => scopes.includes(s)).map((s) => t(`apiScope_${s}`)).join(", ") });
}

function formatDate(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" }) : "";
}

/** API keys, MCP address and outgoing webhooks (Premium). */
export function ApiSection({ isPremium, appUrl, keys, webhooks }: { isPremium: boolean; appUrl: string; keys: ApiKeyRow[]; webhooks: WebhookRow[] }) {
  const t = useTranslations("settings");
  const [pending, startTransition] = useTransition();
  const [keyName, setKeyName] = useState("");
  const [scopes, setScopes] = useState<string[]>([]);
  const rightsLabel = useRightsLabel();
  const [newKey, setNewKey] = useState<string | null>(null);
  const [hookUrl, setHookUrl] = useState("");
  const [newSecret, setNewSecret] = useState<string | null>(null);
  const [error, setError] = useState<{ at: "key" | "hook"; code: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmRevoke, setConfirmRevoke] = useState<string | null>(null);

  const run = (fn: () => Promise<void>) => {
    setError(null);
    setNotice(null);
    startTransition(fn);
  };

  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-6 space-y-5">
      <div className="space-y-1">
        <h2 className="font-semibold text-gray-900 dark:text-gray-100">{t("apiTitle")}</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">{t("apiDescription")}</p>
        <Link href="/docs/api" className="inline-block text-sm font-medium text-gray-900 dark:text-gray-100 underline underline-offset-2">
          {t("apiDocs")}
        </Link>
      </div>

      {!isPremium ? (
        <div className="rounded-lg bg-gray-50 dark:bg-gray-800/60 p-4 space-y-2">
          <p className="text-sm text-gray-600 dark:text-gray-300">{t("apiPremiumNotice")}</p>
          <Link href="/premium" className="inline-block text-sm font-medium text-gray-900 dark:text-gray-100 underline underline-offset-2">
            {t("apiPremiumCta")}
          </Link>
        </div>
      ) : (
        <>

          {/* API keys */}
          <div className="space-y-3">
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{t("apiKeys")}</p>
            {newKey && <SecretBox label={t("apiKeyCreated")} value={newKey} />}
            {newKey && (
              <div className="rounded-lg border border-gray-100 dark:border-gray-800 p-3 space-y-1">
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{t("apiMcpTitle")}</p>
                {!newKey && <McpConnectGuide appUrl={appUrl} apiKey={null} />}
              </div>
            )}
            {keys.length === 0 ? (
              <p className="text-sm text-gray-400 dark:text-gray-500">{t("apiNoKeys")}</p>
            ) : (
              <ul className="divide-y divide-gray-100 dark:divide-gray-800">
                {keys.map((k) => (
                  <li key={k.id} className="flex items-center justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <p className="text-sm text-gray-900 dark:text-gray-100 truncate">{k.name}{" "}{k.oauth ? <span className="rounded bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 text-[11px] text-gray-500 dark:text-gray-400">{t("apiOauthBadge")}</span> : <code className="text-xs text-gray-400">{k.prefix}…</code>}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">{rightsLabel(k.scopes)}</p>
                      <p suppressHydrationWarning className="text-xs text-gray-400 dark:text-gray-500">
                        {k.lastUsedAt ? t("apiLastUsed", { date: formatDate(k.lastUsedAt) }) : t("apiNeverUsed")}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={pending}
                      className={confirmRevoke === k.id ? `${btn} text-red-600 dark:text-red-400 border-red-200 dark:border-red-900` : btn}
                      onClick={() => {
                        if (confirmRevoke !== k.id) return setConfirmRevoke(k.id);
                        setConfirmRevoke(null);
                        run(() => revokeApiKeyAction(k.id));
                      }}
                    >
                      {confirmRevoke === k.id ? t("apiRevokeConfirm") : t("apiRevoke")}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <form
              className="space-y-3 rounded-lg border border-gray-100 dark:border-gray-800 p-3"
              onSubmit={(e) => {
                e.preventDefault();
                run(async () => {
                  const res = await createApiKeyAction(keyName, scopes);
                  if (res.ok) {
                    setNewKey(res.key);
                    setKeyName("");
                    setScopes([]);
                  } else setError({ at: "key", code: res.error });
                });
              }}
            >
              <input value={keyName} onChange={(e) => setKeyName(e.target.value)} maxLength={60} placeholder={t("apiKeyName")} className={input} />
              <fieldset className="space-y-2">
                <legend className="text-sm text-gray-700 dark:text-gray-300">{t("apiRightsTitle")}</legend>
                <p className="text-xs text-gray-400 dark:text-gray-500">{t("apiRightsHint")}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
                  {API_SCOPES.map((sc) => (
                    <label key={sc} className="flex items-center gap-2 text-sm text-gray-800 dark:text-gray-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={scopes.includes(sc)}
                        onChange={(e) => setScopes((cur) => (e.target.checked ? [...cur, sc] : cur.filter((x) => x !== sc)))}
                        className="h-4 w-4 accent-gray-900 dark:accent-gray-100"
                      />
                      {t(`apiScope_${sc}`)}
                    </label>
                  ))}
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400">{rightsLabel(scopes.length === API_SCOPES.length ? [FULL_ACCESS] : scopes)}</p>
              </fieldset>
              <button type="submit" disabled={pending} className={btn}>{t("apiCreateKey")}</button>
            </form>
            {error?.at === "key" && <p className="text-sm text-red-600 dark:text-red-400">{t(error.code)}</p>}
          </div>

          <hr className="border-gray-100 dark:border-gray-800" />

          {/* MCP */}
          <div className="space-y-2">
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{t("apiMcpTitle")}</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">{t("apiMcpHint")}</p>
            {!newKey && <McpConnectGuide appUrl={appUrl} apiKey={null} />}
          </div>

          <hr className="border-gray-100 dark:border-gray-800" />

          {/* Webhooks */}
          <div className="space-y-3">
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{t("webhooksTitle")}</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">{t("webhooksHint")}</p>
            {newSecret && <SecretBox label={t("webhookSecretCreated")} value={newSecret} />}
            {webhooks.length > 0 && (
              <ul className="divide-y divide-gray-100 dark:divide-gray-800">
                {webhooks.map((w) => (
                  <li key={w.id} className="py-2 space-y-1.5">
                    <p className="text-sm text-gray-900 dark:text-gray-100 break-all">{w.url}</p>
                    <p suppressHydrationWarning className="text-xs text-gray-400 dark:text-gray-500">
                      {!w.enabled
                        ? t("webhookDisabled")
                        : w.lastDeliveredAt
                          ? t("webhookLastStatus", { date: formatDate(w.lastDeliveredAt), status: w.lastError && !w.lastError.startsWith("HTTP") ? t("webhookUnreachable") : (w.lastError ?? String(w.lastStatus ?? "")) })
                          : t("webhookNeverSent")}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={pending}
                        className={btn}
                        onClick={() => run(async () => {
                          const res = await testWebhookAction(w.id);
                          if (res.ok) setNotice(t("webhookTestOk"));
                          else setError({ at: "hook", code: res.error });
                        })}
                      >
                        {t("webhookTest")}
                      </button>
                      <button type="button" disabled={pending} className={btn} onClick={() => run(() => setWebhookEnabledAction(w.id, !w.enabled))}>
                        {w.enabled ? t("webhookPause") : t("webhookEnable")}
                      </button>
                      <button type="button" disabled={pending} className={btn} onClick={() => run(() => deleteWebhookAction(w.id))}>
                        {t("webhookDelete")}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                run(async () => {
                  const res = await createWebhookAction(hookUrl);
                  if (res.ok) {
                    setNewSecret(res.secret);
                    setHookUrl("");
                  } else setError({ at: "hook", code: res.error });
                });
              }}
            >
              <input type="url" value={hookUrl} onChange={(e) => setHookUrl(e.target.value)} required placeholder="https://…" className={input} />
              <button type="submit" disabled={pending} className={`${btn} shrink-0`}>{t("webhookAdd")}</button>
            </form>
            {error?.at === "hook" && <p className="text-sm text-red-600 dark:text-red-400">{t(error.code)}</p>}
            {notice && <p className="text-sm text-green-600 dark:text-green-400">{notice}</p>}
          </div>
        </>
      )}
    </div>
  );
}
