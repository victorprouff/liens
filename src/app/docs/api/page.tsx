import type { Metadata } from "next";
import Link from "next/link";
import { getLocale } from "next-intl/server";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { getAppUrl } from "@/lib/app-url";
import { API_RATE_LIMIT } from "@/lib/api/http";

/** Public documentation of the REST API, the webhooks and the MCP server (Premium). */

type L = "fr" | "en";

const T = {
  title: { fr: "API, MCP et webhooks", en: "API, MCP and webhooks" },
  description: {
    fr: "Mettez votre page liens.app à jour depuis n8n, Zapier, Make, vos scripts ou votre assistant IA.",
    en: "Update your liens.app page from n8n, Zapier, Make, your scripts or your AI assistant.",
  },
  premium: {
    fr: "Réservé aux comptes Premium. Créez une clé dans Paramètres → API, MCP et automatisations.",
    en: "Premium feature. Create a key in Settings → API, MCP and automations.",
  },
  authTitle: { fr: "Authentification", en: "Authentication" },
  auth: {
    fr: "Chaque requête envoie votre clé dans l'en-tête Authorization. Une clé donne accès en lecture et en écriture à votre page : gardez-la secrète, et révoquez-la depuis les paramètres si elle fuite.",
    en: "Every request sends your key in the Authorization header. A key can read and change your page: keep it secret, and revoke it in the settings if it leaks.",
  },
  rightsTitle: { fr: "Droits des clés", en: "Key rights" },
  rights: {
    fr: "Une clé peut toujours lire la page. À sa création, vous choisissez ce qu'elle peut modifier : profil, horaires et fermetures, événements, carte, liens, autres blocs (et ordre). Sans aucun droit coché, c'est une clé en lecture seule. Une modification non autorisée renvoie 403, et le serveur MCP ne propose que les outils permis. GET /api/v1/me indique les droits de la clé utilisée.",
    en: "A key can always read the page. When you create it, you choose what it may change: profile, opening hours and closures, events, menu, links, other blocks (and order). With nothing ticked, the key is read-only. A change it is not allowed to make returns 403, and the MCP server only offers the tools it allows. GET /api/v1/me shows the rights of the key in use.",
  },
  limitsTitle: { fr: "Limites et erreurs", en: "Limits and errors" },
  limits: {
    fr: `${API_RATE_LIMIT} requêtes par minute et par clé (API et MCP confondus). Les réponses sont en JSON ; une erreur renvoie { "error": "…" } avec le code HTTP 400, 401, 403, 404, 422 ou 429.`,
    en: `${API_RATE_LIMIT} requests per minute and per key (API and MCP together). Answers are JSON; an error returns { "error": "…" } with HTTP status 400, 401, 403, 404, 422 or 429.`,
  },
  endpointsTitle: { fr: "Points d'accès", en: "Endpoints" },
  dataTitle: { fr: "Contenu des blocs", en: "Block content" },
  data: {
    fr: "Chaque bloc a un champ data. Avec PATCH, data est fusionné avec le contenu actuel : envoyez seulement ce qui change. Les dates sont au format AAAA-MM-JJ et les heures HH:MM (24 h), dans le fuseau de l'établissement.",
    en: "Each block has a data field. With PATCH, data is merged into the current content: send only what changes. Dates are YYYY-MM-DD and times HH:MM (24 h), in the business time zone.",
  },
  examplesTitle: { fr: "Exemples", en: "Examples" },
  webhooksTitle: { fr: "Webhooks", en: "Webhooks" },
  webhooks: {
    fr: "Ajoutez une adresse dans les paramètres : à chaque modification de la page (depuis le tableau de bord ou l'API), liens.app y envoie un POST JSON. Vérifiez la signature avec le secret affiché à la création, puis refusez les envois dont createdAt date de plus de 5 minutes ou dont l'id a déjà été reçu (rejeu). Le champ source permet d'ignorer vos propres modifications faites par l'API, pour éviter les boucles.",
    en: "Add an address in the settings: each time the page changes (from the dashboard or the API), liens.app POSTs JSON to it. Check the signature with the secret shown at creation, then refuse deliveries whose createdAt is more than 5 minutes old or whose id was already received (replay). The source field lets you ignore your own API changes, to avoid loops.",
  },
  mcpTitle: { fr: "Serveur MCP (assistants IA)", en: "MCP server (AI assistants)" },
  mcp: {
    fr: "Le serveur MCP permet à un assistant IA de lire et modifier votre page en langage naturel : « ajoute notre concert du 12 décembre au Trianon », « on est fermés du 24 au 26 », « mets à jour ma bio ». Transport Streamable HTTP, avec la même clé que l'API. En trois étapes : créez une clé dans Paramètres → API, donnez à votre outil l'adresse du serveur, et ajoutez l'en-tête Authorization: Bearer suivi de la clé. La page Paramètres → API affiche ces configurations avec votre clé déjà insérée. Dans claude.ai et ChatGPT, ajoutez simplement un connecteur personnalisé avec l'adresse du serveur : la connexion se fait avec votre compte liens.app (OAuth 2.1, PKCE), et vous choisissez les droits sur l'écran d'autorisation.",
    en: "The MCP server lets an AI assistant read and change your page in plain language: \"add our concert on December 12 at Le Trianon\", \"we're closed from the 24th to the 26th\", \"update my bio\". Streamable HTTP transport, with the same key as the API. Three steps: create a key in Settings → API, give your tool the server address, and add the Authorization: Bearer header followed by the key. Settings → API shows these setups with your key already filled in. In claude.ai and ChatGPT, just add a custom connector with the server address: you sign in with your liens.app account (OAuth 2.1, PKCE) and pick the rights on the consent screen.",
  },
  mcpTools: { fr: "Outils proposés", en: "Available tools" },
  settings: { fr: "Gérer mes clés", en: "Manage my keys" },
} as const;

const ENDPOINTS: [string, string, { fr: string; en: string }][] = [
  ["GET", "/api/v1/me", { fr: "Profil : nom, accroche, bio, adresse publique", en: "Profile: name, tagline, bio, public URL" }],
  ["PATCH", "/api/v1/me", { fr: "Modifier displayName, tagline, bio, legalNotice (mentions légales)", en: "Change displayName, tagline, bio, legalNotice" }],
  ["GET", "/api/v1/blocks?type=…", { fr: "Liste des blocs, dans l'ordre (filtre facultatif)", en: "Blocks in display order (optional filter)" }],
  ["POST", "/api/v1/blocks", { fr: "Ajouter un bloc en bas de la page", en: "Add a block at the bottom of the page" }],
  ["GET", "/api/v1/blocks/:id", { fr: "Un bloc", en: "One block" }],
  ["PATCH", "/api/v1/blocks/:id", { fr: "Modifier title, url, enabled, startsAt, endsAt, data", en: "Change title, url, enabled, startsAt, endsAt, data" }],
  ["DELETE", "/api/v1/blocks/:id", { fr: "Supprimer un bloc", en: "Delete a block" }],
  ["POST", "/api/v1/blocks/reorder", { fr: "{ ids: [...] } : nouvel ordre de tous les blocs", en: "{ ids: [...] }: new order of every block" }],
  ["POST", "/api/v1/blocks/:id/events", { fr: "Ajouter une date à un bloc Événements", en: "Add a date to an Events block" }],
  ["DELETE", "/api/v1/blocks/:id/events?date=…&title=…", { fr: "Retirer les dates correspondantes", en: "Remove the matching dates" }],
  ["POST", "/api/v1/blocks/:id/closures", { fr: "Ajouter une fermeture exceptionnelle à un bloc Horaires", en: "Add an exceptional closure to an Opening hours block" }],
  ["DELETE", "/api/v1/blocks/:id/closures?from=…", { fr: "Retirer la fermeture qui commence ce jour-là", en: "Remove the closure starting that day" }],
];

const MCP_TOOLS = [
  "get_page", "update_profile", "list_blocks", "get_block", "create_block", "update_block", "delete_block",
  "reorder_blocks", "set_opening_hours", "add_closure", "remove_closure", "add_event", "remove_event",
];

const BLOCK_DATA = `// type "hours"
{
  "hours": [                       // 7 days, Monday first
    { "closed": false, "slots": [{ "open": "12:00", "close": "14:30" }, { "open": "19:00", "close": "23:00" }] },
    …
    { "closed": true, "slots": [] }
  ],
  "timezone": "Europe/Paris",
  "closures": [{ "from": "2026-08-01", "to": "2026-08-15", "label": "Congés d'été" }]
}

// type "events"
{ "events": [{ "date": "2026-12-12", "time": "20:30", "title": "Concert", "place": "Le Trianon, Paris", "url": "https://…", "soldOut": false }] }

// type "menu"
{ "note": "Prix nets", "sections": [{ "title": "Entrées", "items": [{ "name": "Velouté", "description": "…", "price": "8", "tags": ["vegetarian"] }] }] }

// type "text"
{ "content": "Markdown **allowed**" }

// type "booking"
{ "display": "embed", "mobile": "link" }   // display: button | embed (Premium) ; mobile: same | link (on phones, open the booking page directly)

// type "announcement"
{ "message": "Fermé exceptionnellement ce soir", "tone": "alert" }   // tone: theme | alert

// type "link"
{ "description": "Texte au-dessus du bouton", "featured": true }   // featured: highlighted button, 2 per page max

// type "contact"
{ "contact": { "name": "…", "organization": "…", "jobTitle": "…", "phone": "…", "email": "…", "website": "…" }, "quickActions": true }   // quickActions: "Call" / "Write" buttons

// PATCH /api/v1/me — legal notice (shown at <page>/mentions-legales once "name" is filled in)
{ "legalNotice": { "name": "…", "legalForm": "SASU au capital de 1 000 €", "address": "…", "registration": "SIRET 123 456 789 00012", "vat": "…", "director": "…", "email": "…", "phone": "…", "extra": "…" } }`;

function code(base: string) {
  return {
    auth: `Authorization: Bearer lk_xxxxxxxxxxxxxxxx`,
    examples: `# Read the page
curl ${base}/api/v1/blocks -H "Authorization: Bearer $LIENS_KEY"

# Add a concert to an events block
curl -X POST ${base}/api/v1/blocks/BLOCK_ID/events \\
  -H "Authorization: Bearer $LIENS_KEY" -H "Content-Type: application/json" \\
  -d '{"date":"2026-12-12","time":"20:30","title":"Concert","place":"Le Trianon"}'

# Closed for the holidays
curl -X POST ${base}/api/v1/blocks/BLOCK_ID/closures \\
  -H "Authorization: Bearer $LIENS_KEY" -H "Content-Type: application/json" \\
  -d '{"from":"2026-12-24","to":"2026-12-26","label":"Noël"}'

# Hide a link until a date
curl -X PATCH ${base}/api/v1/blocks/BLOCK_ID \\
  -H "Authorization: Bearer $LIENS_KEY" -H "Content-Type: application/json" \\
  -d '{"startsAt":"2026-12-20T09:00:00+01:00"}'`,
    webhook: `POST https://your-server/hook
X-Liens-Event: page.updated
X-Liens-Delivery: 5b0c…
X-Liens-Signature: sha256=<HMAC-SHA256(secret, raw body), hex>

{
  "id": "5b0c…",
  "event": "page.updated",
  "createdAt": "2026-12-01T10:00:00.000Z",
  "data": {
    "username": "monresto",
    "action": "block.updated",        // block.created | block.updated | block.deleted | blocks.reordered | profile.updated
    "source": { "type": "api", "keyName": "n8n" },   // or { "type": "dashboard" }
    "block": { "id": "…", "type": "hours", "title": "Nos horaires" }
  }
}`,
    verify: `// Node.js
import { createHmac, timingSafeEqual } from "crypto";
const expected = "sha256=" + createHmac("sha256", process.env.LIENS_WEBHOOK_SECRET).update(rawBody).digest("hex");
const received = Buffer.from(req.headers["x-liens-signature"] ?? "");
const ok = received.length === expected.length && timingSafeEqual(Buffer.from(expected), received);

// Against replays: createdAt is inside the signed body, so it can't be changed.
// Refuse deliveries older than 5 minutes, and the ids already seen.
const { id, createdAt } = JSON.parse(rawBody);
const fresh = Math.abs(Date.now() - Date.parse(createdAt)) < 5 * 60 * 1000;
const firstTime = !alreadySeen(id);`,
    mcp: `# claude.ai / ChatGPT: add a custom connector with ${base}/api/mcp
#   → sign in to liens.app and pick the rights (OAuth), no key needed.

# 1. Create a key: Settings → API (starts with lk_, shown once)
# 2. Server URL:  ${base}/api/mcp
# 3. Header:      Authorization: Bearer lk_…

# Claude Code (terminal)
claude mcp add --transport http liens ${base}/api/mcp --header "Authorization: Bearer lk_…"

# Cursor (~/.cursor/mcp.json)
{ "mcpServers": { "liens": { "url": "${base}/api/mcp", "headers": { "Authorization": "Bearer lk_…" } } } }

# Claude Desktop (Settings → Developer → Edit config, needs Node.js)
{ "mcpServers": { "liens": { "command": "npx", "args": ["-y", "mcp-remote", "${base}/api/mcp", "--header", "Authorization: Bearer lk_…"] } } }

# n8n: "MCP Client Tool" node linked to an AI Agent
#   Endpoint ${base}/api/mcp · Server Transport "HTTP Streamable" · Authentication "Bearer Auth" (token = lk_…)`,
  };
}

async function lang(): Promise<L> {
  return (await getLocale()) === "fr" ? "fr" : "en";
}

export async function generateMetadata(): Promise<Metadata> {
  const l = await lang();
  return { title: T.title[l], description: T.description[l] };
}

function Pre({ children }: { children: string }) {
  return (
    <pre className="overflow-x-auto rounded-lg bg-gray-950 dark:bg-gray-900 border border-gray-800 p-4 text-xs leading-relaxed text-gray-100">
      <code>{children}</code>
    </pre>
  );
}

function H2({ id, children }: { id: string; children: string }) {
  return <h2 id={id} className="text-xl font-semibold text-gray-900 dark:text-gray-100 pt-4 scroll-mt-20">{children}</h2>;
}

export default async function ApiDocsPage() {
  const l = await lang();
  const c = code(getAppUrl());

  return (
    <main className="min-h-screen bg-white dark:bg-gray-950">
      <SiteHeader />
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 space-y-6 text-gray-700 dark:text-gray-300">
        <div className="space-y-3">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">{T.title[l]}</h1>
          <p>{T.description[l]}</p>
          <p className="rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 px-4 py-3 text-sm text-amber-900 dark:text-amber-200">
            {T.premium[l]}{" "}
            <Link href="/dashboard/settings/api" className="underline font-medium">{T.settings[l]}</Link>
          </p>
        </div>

        <H2 id="auth">{T.authTitle[l]}</H2>
        <p>{T.auth[l]}</p>
        <Pre>{c.auth}</Pre>

        <H2 id="rights">{T.rightsTitle[l]}</H2>
        <p>{T.rights[l]}</p>
        <Pre>{`"scopes": ["*"]                  // full access
"scopes": []                     // read only
"scopes": ["hours", "events"]    // profile | hours | events | menu | links | blocks`}</Pre>

        <H2 id="limits">{T.limitsTitle[l]}</H2>
        <p>{T.limits[l]}</p>

        <H2 id="endpoints">{T.endpointsTitle[l]}</H2>
        <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-800">
          <table className="w-full text-sm">
            <tbody>
              {ENDPOINTS.map(([method, path, desc]) => (
                <tr key={method + path} className="border-b last:border-0 border-gray-100 dark:border-gray-800 align-top">
                  <td className="px-3 py-2 font-mono text-xs font-semibold text-gray-900 dark:text-gray-100 whitespace-nowrap">{method}</td>
                  <td className="px-3 py-2 font-mono text-xs break-all">{path}</td>
                  <td className="px-3 py-2">{desc[l]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <H2 id="data">{T.dataTitle[l]}</H2>
        <p>{T.data[l]}</p>
        <Pre>{BLOCK_DATA}</Pre>

        <H2 id="examples">{T.examplesTitle[l]}</H2>
        <Pre>{c.examples}</Pre>

        <H2 id="webhooks">{T.webhooksTitle[l]}</H2>
        <p>{T.webhooks[l]}</p>
        <Pre>{c.webhook}</Pre>
        <Pre>{c.verify}</Pre>

        <H2 id="mcp">{T.mcpTitle[l]}</H2>
        <p>{T.mcp[l]}</p>
        <Pre>{c.mcp}</Pre>
        <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{T.mcpTools[l]}</p>
        <p className="font-mono text-xs leading-relaxed">{MCP_TOOLS.join(" · ")}</p>
      </div>
      <SiteFooter />
    </main>
  );
}
