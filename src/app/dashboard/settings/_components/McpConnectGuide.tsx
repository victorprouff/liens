"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

/**
 * Ready-to-copy setups for the MCP server and the API. Right after a key is
 * created the snippets contain it, so the owner only has to paste.
 */

const CLIENTS = ["connector", "claudeCode", "cursor", "claudeDesktop", "n8n", "curl"] as const;
type Client = (typeof CLIENTS)[number];

const LABELS: Record<Client, string> = {
  connector: "claude.ai / ChatGPT",
  claudeCode: "Claude Code",
  cursor: "Cursor",
  claudeDesktop: "Claude Desktop",
  n8n: "n8n",
  curl: "API (curl)",
};

export function mcpSnippet(client: Client, appUrl: string, key: string): string {
  const url = `${appUrl}/api/mcp`;
  switch (client) {
    case "connector":
      return url;
    case "claudeCode":
      return `claude mcp add --transport http liens ${url} --header "Authorization: Bearer ${key}"`;
    case "cursor":
      return JSON.stringify({ mcpServers: { liens: { url, headers: { Authorization: `Bearer ${key}` } } } }, null, 2);
    case "claudeDesktop":
      return JSON.stringify({ mcpServers: { liens: { command: "npx", args: ["-y", "mcp-remote", url, "--header", `Authorization: Bearer ${key}`] } } }, null, 2);
    case "n8n":
      return `Endpoint:          ${url}\nServer Transport:  HTTP Streamable\nAuthentication:    Bearer Auth\nToken:             ${key}`;
    case "curl":
      return `curl ${appUrl}/api/v1/blocks -H "Authorization: Bearer ${key}"`;
  }
}

export function McpConnectGuide({ appUrl, apiKey }: { appUrl: string; apiKey: string | null }) {
  const t = useTranslations("settings");
  const [client, setClient] = useState<Client>(apiKey ? "claudeCode" : "connector");
  const [copied, setCopied] = useState(false);
  const snippet = mcpSnippet(client, appUrl, apiKey ?? "lk_…");

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5" role="tablist">
        {CLIENTS.map((c) => (
          <button
            key={c}
            type="button"
            role="tab"
            aria-selected={client === c}
            onClick={() => {
              setClient(c);
              setCopied(false);
            }}
            className={
              client === c
                ? "rounded-full bg-gray-900 dark:bg-gray-100 px-3 py-1 text-xs font-medium text-white dark:text-gray-900"
                : "rounded-full border border-gray-200 dark:border-gray-700 px-3 py-1 text-xs font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
            }
          >
            {LABELS[c]}
          </button>
        ))}
      </div>
      <p className="text-xs text-gray-500 dark:text-gray-400">{t(`apiGuide_${client}`)}</p>
      <div className="relative">
        <pre className="overflow-x-auto rounded-lg bg-gray-950 border border-gray-800 p-3 pr-20 text-xs leading-relaxed text-gray-100 whitespace-pre-wrap break-all">
          <code>{snippet}</code>
        </pre>
        <button
          type="button"
          onClick={() => navigator.clipboard?.writeText(snippet).then(() => setCopied(true), () => {})}
          className="absolute top-2 right-2 rounded-md bg-white/10 hover:bg-white/20 px-2 py-1 text-xs font-medium text-white"
        >
          {copied ? t("apiCopied") : t("apiCopy")}
        </button>
      </div>
      {client !== "connector" && <p className="text-xs text-gray-400 dark:text-gray-500">{apiKey ? t("apiGuideWithKey") : t("apiGuideNoKey")}</p>}
    </div>
  );
}
