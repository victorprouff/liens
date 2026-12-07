"use client";

import { useActionState } from "react";
import { olderCampaignAction } from "../actions";

/**
 * One-off "what's missing?" email to accounts created before the J+7 email.
 * Nothing is sent until the admin clicks; each account gets it once, ever.
 */
export function OlderAccountsCampaign({ remaining, sent, batch }: { remaining: number; sent: number; batch: number }) {
  const [state, action, pending] = useActionState(olderCampaignAction, null);
  const next = Math.min(batch, remaining);

  return (
    <section className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 space-y-3">
      <h2 className="font-semibold text-gray-900 dark:text-gray-100">Demander un avis aux anciens inscrits</h2>
      <p className="text-sm text-gray-600 dark:text-gray-400">
        Email unique « Qu&apos;est-ce qui vous manque ? », signé Victor, réponse directe par mail, sans relance.
        Concerne les comptes de plus de 10 jours qui n&apos;ont jamais envoyé de retour ni reçu ce message, hors désinscrits.
      </p>
      <p className="text-sm text-gray-900 dark:text-gray-100">
        <strong>{remaining}</strong> compte{remaining !== 1 ? "s" : ""} à contacter · {sent} déjà contacté{sent !== 1 ? "s" : ""}
      </p>
      <form action={action} className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          name="intent"
          value="preview"
          disabled={pending}
          className="rounded-lg border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50 transition-colors"
        >
          M&apos;envoyer un exemple
        </button>
        {remaining > 0 && (
          <button
            type="submit"
            name="intent"
            value="batch"
            disabled={pending}
            className="rounded-lg bg-gray-900 dark:bg-white px-3 py-1.5 text-sm font-medium text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-gray-100 disabled:opacity-50 transition-colors"
          >
            {pending ? "Envoi…" : `Envoyer aux ${next} suivants`}
          </button>
        )}
      </form>
      {state?.kind === "preview" && <p className="text-sm text-green-700 dark:text-green-400">Exemple envoyé à {state.to}.</p>}
      {state?.kind === "batch" && (
        <p className={`text-sm ${state.failed > 0 ? "text-red-600 dark:text-red-400" : "text-green-700 dark:text-green-400"}`}>
          {state.sent} email{state.sent !== 1 ? "s" : ""} envoyé{state.sent !== 1 ? "s" : ""}.{state.failed > 0 ? " Un envoi a échoué : arrêt du lot, vérifiez la configuration email puis relancez." : ""}
        </p>
      )}
      {state?.kind === "error" && <p className="text-sm text-red-600 dark:text-red-400">L&apos;envoi a échoué. Vérifiez la configuration email.</p>}
    </section>
  );
}
