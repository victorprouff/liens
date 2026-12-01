import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getPremiumStatus } from "@/lib/premium";
import { findClient, requestedScopes } from "@/lib/oauth";
import { API_SCOPES } from "@/lib/api/scopes";
import { Logo } from "@/components/Logo";
import { authorizeAction } from "./actions";

/**
 * OAuth consent screen: "Claude wants to access your liens.app page".
 * The owner picks the rights (same as for an API key) and allows or denies.
 */

type L = "fr" | "en";
type Search = Record<string, string | string[] | undefined>;

const T = {
  title: { fr: "Autoriser l'accès à votre page", en: "Allow access to your page" },
  asks: { fr: "souhaite accéder à votre page liens.app", en: "wants to access your liens.app page" },
  account: { fr: "Compte", en: "Account" },
  redirect: { fr: "Vous serez renvoyé vers", en: "You will be sent back to" },
  read: { fr: "Lire votre page (toujours inclus)", en: "Read your page (always included)" },
  rights: { fr: "L'autoriser aussi à modifier :", en: "Also allow it to change:" },
  allow: { fr: "Autoriser", en: "Allow" },
  deny: { fr: "Refuser", en: "Deny" },
  revoke: { fr: "Vous pourrez retirer cet accès à tout moment dans Paramètres → API.", en: "You can remove this access at any time in Settings → API." },
  warning: { fr: "N'autorisez que les applications que vous avez vous-même ajoutées.", en: "Only allow apps you added yourself." },
  invalid: { fr: "Cette demande d'autorisation n'est pas valide.", en: "This authorization request is not valid." },
  premium: { fr: "La connexion des assistants IA (MCP) est réservée aux comptes Premium.", en: "Connecting AI assistants (MCP) is a Premium feature." },
  premiumCta: { fr: "Découvrir Premium", en: "Discover Premium" },
  scope: {
    profile: { fr: "Profil (nom, accroche, bio)", en: "Profile (name, tagline, bio)" },
    hours: { fr: "Horaires et fermetures", en: "Opening hours and closures" },
    events: { fr: "Événements", en: "Events" },
    menu: { fr: "Carte / tarifs", en: "Menu / prices" },
    links: { fr: "Liens", en: "Links" },
    blocks: { fr: "Autres blocs et ordre", en: "Other blocks and order" },
  },
} as const;

export const metadata: Metadata = { title: "Autorisation", robots: { index: false, follow: false } };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950 px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <Logo size={44} textClassName="text-2xl font-bold text-gray-900 dark:text-gray-100" />
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-6 sm:p-8 space-y-5">{children}</div>
      </div>
    </main>
  );
}

export default async function AuthorizePage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const l: L = (await getLocale()) === "fr" ? "fr" : "en";
  const clientId = one(sp.client_id);
  const redirectUri = one(sp.redirect_uri);
  const state = one(sp.state);

  const client = await findClient(clientId);
  // An unknown client or redirect URI: show an error, never redirect.
  if (!client || !client.redirectUris.includes(redirectUri)) {
    return <Shell><p className="text-sm text-red-600 dark:text-red-400">{T.invalid[l]}</p></Shell>;
  }

  const fail = (error: string) => {
    const url = new URL(redirectUri);
    url.searchParams.set("error", error);
    if (state) url.searchParams.set("state", state);
    redirect(url.toString());
  };
  if (one(sp.response_type) !== "code") fail("unsupported_response_type");
  if (one(sp.code_challenge_method) !== "S256" || !/^[A-Za-z0-9_-]{43,128}$/.test(one(sp.code_challenge))) fail("invalid_request");

  const session = await auth();
  if (!session) {
    const next = `/oauth/authorize?${new URLSearchParams(Object.entries(sp).map(([k, v]) => [k, one(v)])).toString()}`;
    redirect(`/login?next=${encodeURIComponent(next)}`);
  }

  const [user, premium] = await Promise.all([
    db.user.findUnique({ where: { id: session.user.id }, select: { username: true, email: true } }),
    getPremiumStatus(session.user.id),
  ]);

  if (!premium) {
    return (
      <Shell>
        <p className="text-sm text-gray-700 dark:text-gray-300">{T.premium[l]}</p>
        <Link href="/premium" className="inline-block text-sm font-medium underline text-gray-900 dark:text-gray-100">{T.premiumCta[l]}</Link>
      </Shell>
    );
  }

  const preChecked = requestedScopes(one(sp.scope));

  return (
    <Shell>
      <div className="space-y-1">
        <h1 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{T.title[l]}</h1>
        <p className="text-sm text-gray-600 dark:text-gray-300">
          <strong className="text-gray-900 dark:text-gray-100">{client.name}</strong> {T.asks[l]}.
        </p>
      </div>
      <dl className="text-xs text-gray-500 dark:text-gray-400 space-y-1">
        <div><dt className="inline">{T.account[l]} : </dt><dd className="inline text-gray-700 dark:text-gray-300">@{user?.username} ({user?.email})</dd></div>
        <div><dt className="inline">{T.redirect[l]} : </dt><dd className="inline text-gray-700 dark:text-gray-300 break-all">{new URL(redirectUri).host}</dd></div>
      </dl>

      <form action={authorizeAction} className="space-y-5">
        <input type="hidden" name="client_id" value={client.id} />
        <input type="hidden" name="redirect_uri" value={redirectUri} />
        <input type="hidden" name="state" value={state} />
        <input type="hidden" name="code_challenge" value={one(sp.code_challenge)} />

        <fieldset className="space-y-2">
          <p className="flex items-center gap-2 text-sm text-gray-800 dark:text-gray-200">
            <input type="checkbox" checked disabled className="h-4 w-4 accent-gray-900 dark:accent-gray-100" /> {T.read[l]}
          </p>
          <legend className="sr-only">{T.rights[l]}</legend>
          <p className="text-sm text-gray-700 dark:text-gray-300 pt-1">{T.rights[l]}</p>
          {API_SCOPES.map((s) => (
            <label key={s} className="flex items-center gap-2 text-sm text-gray-800 dark:text-gray-200 cursor-pointer">
              <input type="checkbox" name="scope" value={s} defaultChecked={preChecked.includes(s)} className="h-4 w-4 accent-gray-900 dark:accent-gray-100" />
              {T.scope[s][l]}
            </label>
          ))}
        </fieldset>

        <p className="text-xs text-amber-700 dark:text-amber-400">{T.warning[l]}</p>

        <div className="flex gap-3">
          <button type="submit" name="decision" value="allow" className="flex-1 rounded-lg bg-gray-900 dark:bg-gray-100 px-4 py-2.5 text-sm font-medium text-white dark:text-gray-900 hover:opacity-90">
            {T.allow[l]}
          </button>
          <button type="submit" name="decision" value="deny" className="flex-1 rounded-lg border border-gray-200 dark:border-gray-700 px-4 py-2.5 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800">
            {T.deny[l]}
          </button>
        </div>
        <p className="text-xs text-gray-400 dark:text-gray-500">{T.revoke[l]}</p>
      </form>
    </Shell>
  );
}
