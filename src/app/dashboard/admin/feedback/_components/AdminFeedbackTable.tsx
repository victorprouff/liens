"use client";

import { updateFeedbackStatus, deleteFeedback, submitAdminReply } from "../actions";
import { useActionState, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import type { FeedbackState } from "@/app/dashboard/feedback/actions";

type Message = {
  id: string;
  userId: string | null;
  content: string;
  createdAt: Date;
};

type FeedbackRow = {
  id: string;
  type: string;
  title: string;
  description: string;
  status: string;
  createdAt: Date;
  user: { username: string; email: string };
  messages: Message[];
};

const STATUSES = [
  { value: "open",        label: "Ouvert",   className: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300" },
  { value: "in_progress", label: "En cours", className: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300" },
  { value: "done",        label: "Résolu",   className: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300" },
  { value: "closed",      label: "Fermé",    className: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400" },
];


function AdminReplyForm({ feedbackId }: { feedbackId: string }) {
  const action = async (_prev: FeedbackState, formData: FormData): Promise<FeedbackState> => {
    const content = formData.get("content") as string;
    await submitAdminReply(feedbackId, content);
    return { success: true };
  };
  const [state, formAction, isPending] = useActionState(action, null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state && "success" in state) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="space-y-2 pt-2 border-t border-gray-100 dark:border-gray-800">
      <p className="text-xs font-medium text-gray-500 dark:text-gray-400">{"Répondre à l'utilisateur"}</p>
      <textarea
        name="content"
        required
        minLength={2}
        rows={3}
        placeholder="Votre réponse (un email sera envoyé à l'utilisateur)…"
        className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:border-gray-900 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-gray-400 resize-none placeholder:text-gray-400 dark:placeholder:text-gray-500"
      />
      <button
        type="submit"
        disabled={isPending}
        className="rounded-lg bg-gray-900 dark:bg-white px-4 py-1.5 text-sm font-medium text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-gray-100 disabled:opacity-50 transition-colors"
      >
        {isPending ? "Envoi…" : "Envoyer la réponse"}
      </button>
    </form>
  );
}

export function AdminFeedbackTable({ rows }: { rows: FeedbackRow[] }) {
  const t = useTranslations("feedback");
  const typeLabels: Record<string, string> = { missing: t("typeMissing"), bug: t("typeBug"), feature: t("typeFeature") };

  if (rows.length === 0) {
    return <p className="text-sm text-gray-400 dark:text-gray-500 py-8 text-center">{"Aucun retour pour l'instant."}</p>;
  }

  return (
    <div className="space-y-4">
      {rows.map((fb) => {
        const currentStatus = STATUSES.find((s) => s.value === fb.status) ?? STATUSES[0];
        return (
          <div key={fb.id} className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 space-y-4">
            {/* Header */}
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-400">{typeLabels[fb.type] ?? fb.type}</span>
                  <span className="font-semibold text-gray-900 dark:text-gray-100">{fb.title}</span>
                </div>
                <p className="text-xs text-gray-400 dark:text-gray-500">
                  @{fb.user.username} · {fb.createdAt.toLocaleDateString("fr-FR")}
                </p>
              </div>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium shrink-0 ${currentStatus.className}`}>
                {currentStatus.label}
              </span>
            </div>

            {/* Description initiale */}
            <p className="text-sm text-gray-600 dark:text-gray-300 whitespace-pre-wrap">{fb.description}</p>

            {/* Thread */}
            {fb.messages.length > 0 && (
              <div className="space-y-2 border-l-2 border-gray-100 dark:border-gray-800 pl-4">
                {fb.messages.map((msg) => (
                  <div key={msg.id} className={`rounded-lg px-3 py-2.5 text-sm ${msg.userId ? "bg-gray-50 dark:bg-gray-800" : "bg-indigo-50 dark:bg-indigo-900/20"}`}>
                    <div className="flex justify-between text-xs text-gray-400 mb-1">
                      <span className="font-medium">{msg.userId ? `@${fb.user.username}` : "Vous (admin)"}</span>
                      <span>{msg.createdAt.toLocaleDateString("fr-FR")}</span>
                    </div>
                    <p className="whitespace-pre-wrap text-gray-700 dark:text-gray-300">{msg.content}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Réponse admin */}
            <AdminReplyForm feedbackId={fb.id} />

            {/* Actions statut + suppression */}
            <div className="flex items-center gap-2 flex-wrap">
              {STATUSES.filter((s) => s.value !== fb.status).map((s) => (
                <form key={s.value} action={() => updateFeedbackStatus(fb.id, s.value)}>
                  <button type="submit" className="rounded-md px-2.5 py-1 text-xs font-medium border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
                    → {s.label}
                  </button>
                </form>
              ))}
              <form
                action={() => deleteFeedback(fb.id)}
                onSubmit={(e) => { if (!window.confirm("Supprimer ce retour ?")) e.preventDefault(); }}
                className="ml-auto"
              >
                <button type="submit" className="rounded-md px-2.5 py-1 text-xs font-medium border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
                  Supprimer
                </button>
              </form>
            </div>
          </div>
        );
      })}
    </div>
  );
}
