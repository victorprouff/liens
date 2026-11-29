"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { removeDomainAction, saveDomainAction, verifyDomainAction } from "../actions";

export interface DomainState {
  hostname: string;
  status: "pending" | "provisioning" | "active";
  verifyToken: string;
  lastError: string | null;
  isApex: boolean;
}

interface Props {
  isPremium: boolean;
  domain: DomainState | null;
  cnameTarget: string;
  serverIps: string[];
  txtPrefix: string;
}

const cardCls = "bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6";
const primaryBtn =
  "rounded-lg bg-gray-900 dark:bg-white px-4 py-2 text-sm font-medium text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-gray-100 transition-colors disabled:opacity-50";
const secondaryBtn =
  "rounded-lg border border-gray-200 dark:border-gray-700 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors disabled:opacity-50";

/** While the certificate is being issued, check again every 20 s (a few minutes at most). */
const POLL_MS = 20_000;
const MAX_POLLS = 15;

export function CustomDomainSection({ isPremium, domain, cnameTarget, serverIps, txtPrefix }: Props) {
  const t = useTranslations("share.domain");
  const router = useRouter();
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const polls = useRef(0);

  function run(action: () => Promise<{ ok: true } | { ok: false; error: string }>, after?: () => void) {
    setError(null);
    startTransition(async () => {
      const res = await action();
      if (!res.ok) setError(res.error);
      else after?.();
      router.refresh();
    });
  }

  useEffect(() => {
    if (domain?.status !== "provisioning") return;
    const id = setInterval(() => {
      if (polls.current++ >= MAX_POLLS) return clearInterval(id);
      verifyDomainAction().then((res) => {
        if (res.ok) router.refresh();
      });
    }, POLL_MS);
    return () => clearInterval(id);
  }, [domain?.status, router]);

  const errorText = (code: string | null) => (code && t.has(`errors.${code}`) ? t(`errors.${code}`) : code ? t("errors.server") : null);

  return (
    <section className={cardCls}>
      <div className="flex items-center gap-2 mb-1">
        <h2 className="font-semibold text-gray-900 dark:text-gray-100">{t("title")}</h2>
        <span className="text-xs font-medium rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 px-2 py-0.5">
          Premium
        </span>
      </div>
      <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">{t("description")}</p>

      {!isPremium ? (
        <Link href="/premium" className={`${primaryBtn} inline-block`}>
          {t("upgrade")}
        </Link>
      ) : !domain ? (
        <form
          className="flex flex-col sm:flex-row gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => saveDomainAction(input), () => setInput(""));
          }}
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t("placeholder")}
            aria-label={t("title")}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="flex-1 min-w-0 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-gray-100"
          />
          <button type="submit" disabled={pending || !input.trim()} className={primaryBtn}>
            {t("connect")}
          </button>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm text-gray-900 dark:text-gray-100 break-all">{domain.hostname}</span>
            <StatusBadge status={domain.status} label={t(`status.${domain.status}`)} />
          </div>

          {domain.status === "active" ? (
            <p className="text-sm text-gray-600 dark:text-gray-300">
              {t.rich("activeHelp", {
                link: (chunks) => (
                  <a href={`https://${domain.hostname}`} target="_blank" rel="noopener noreferrer" className="underline">
                    {chunks}
                  </a>
                ),
              })}
            </p>
          ) : domain.status === "provisioning" ? (
            <p className="text-sm text-gray-600 dark:text-gray-300">{t("provisioningHelp")}</p>
          ) : (
            <>
              <p className="text-sm text-gray-600 dark:text-gray-300">{t("dnsIntro")}</p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs uppercase text-gray-500 dark:text-gray-400">
                    <tr>
                      <th className="py-1 pr-4 font-medium">{t("type")}</th>
                      <th className="py-1 pr-4 font-medium">{t("name")}</th>
                      <th className="py-1 font-medium">{t("value")}</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono text-gray-900 dark:text-gray-100 [&_td]:py-1.5 [&_td]:pr-4 [&_td]:align-top [&_td]:break-all">
                    {domain.isApex ? (
                      serverIps.map((ip) => (
                        <tr key={ip}>
                          <td>A</td>
                          <td className="select-all">{domain.hostname}</td>
                          <td className="select-all">{ip}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td>CNAME</td>
                        <td className="select-all">{domain.hostname}</td>
                        <td className="select-all">{cnameTarget}</td>
                      </tr>
                    )}
                    <tr>
                      <td>TXT</td>
                      <td className="select-all">{`${txtPrefix}.${domain.hostname}`}</td>
                      <td className="select-all">{domain.verifyToken}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <ul className="text-xs text-gray-500 dark:text-gray-400 space-y-1 list-disc list-inside">
                <li>{t("hintName")}</li>
                <li>{t("hintDelay")}</li>
                <li>{t("hintCloudflare")}</li>
                {domain.isApex && <li>{t("hintApex")}</li>}
              </ul>
            </>
          )}

          {(error || domain.lastError) && domain.status !== "active" && (
            <p className="text-sm text-red-600 dark:text-red-400" role="alert">
              {errorText(error ?? domain.lastError)}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            {domain.status !== "active" && (
              <button type="button" disabled={pending} onClick={() => run(verifyDomainAction)} className={primaryBtn}>
                {pending ? t("checking") : t("verify")}
              </button>
            )}
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                if (window.confirm(t("removeConfirm"))) run(removeDomainAction);
              }}
              className={secondaryBtn}
            >
              {t("remove")}
            </button>
          </div>
        </div>
      )}

      {error && !domain && (
        <p className="mt-2 text-sm text-red-600 dark:text-red-400" role="alert">
          {errorText(error)}
        </p>
      )}
    </section>
  );
}

function StatusBadge({ status, label }: { status: DomainState["status"]; label: string }) {
  const cls =
    status === "active"
      ? "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300"
      : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300";
  return <span className={`text-xs font-medium rounded-full px-2 py-0.5 ${cls}`}>{label}</span>;
}
