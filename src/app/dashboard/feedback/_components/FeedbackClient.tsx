"use client";

import { useActionState, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { submitFeedback, submitUserReply } from "../actions";
import type { Feedback, FeedbackMessage } from "@prisma/client";

type FeedbackWithMessages = Feedback & { messages: FeedbackMessage[] };

const STATUS_LABELS: Record<string, { label: string; className: string }> = {
  open:        { label: "Ouvert",    className: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300" },
  in_progress: { label: "En cours", className: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300" },
  done:        { label: "Résolu",   className: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300" },
  closed:      { label: "Fermé",    className: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400" },
};


function UserReplyForm({ feedbackId }: { feedbackId: string }) {
  const [state, formAction, isPending] = useActionState(submitUserReply, null);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state && "success" in state) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="space-y-2 pt-2 border-t border-gray-100 dark:border-gray-800">
      <input type="hidden" name="feedbackId" value={feedbackId} />
      <textarea
        name="content"
        required
        minLength={2}
        rows={2}
        placeholder="Ajouter des détails ou répondre…"
        className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:border-gray-900 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-gray-400 resize-none placeholder:text-gray-400 dark:placeholder:text-gray-500"
      />
      <button
        type="submit"
        disabled={isPending}
        className="rounded-lg border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50 transition-colors"
      >
        {isPending ? "Envoi…" : "Répondre"}
      </button>
    </form>
  );
}

export function FeedbackClient({ feedbacks }: { feedbacks: FeedbackWithMessages[] }) {
  const t = useTranslations("feedback");
  const typeLabels: Record<string, string> = { bug: t("typeBug"), feature: t("typeFeature") };
  const [state, action, isPending] = useActionState(submitFeedback, null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state && "success" in state) formRef.current?.reset();
  }, [state]);

  const inputCls = "mt-1 block w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:border-gray-900 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-gray-400";

  return (
    <div className="max-w-2xl space-y-8">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t("title")}</h1>

      {/* Formulaire de soumission */}
      <div className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-6 space-y-5">
        <h2 className="font-semibold text-gray-900 dark:text-gray-100">{t("formTitle")}</h2>

        {state && "success" in state && (
          <p className="text-sm text-green-600 dark:text-green-400">{t("success")}</p>
        )}
        {state && "error" in state && (
          <p className="text-sm text-red-600 dark:text-red-400">{t("error")}</p>
        )}

        <form ref={formRef} action={action} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t("typeLabel")}</label>
            <div className="flex gap-3">
              {(["bug", "feature"] as const).map((type) => (
                <label key={type} className="flex items-center gap-2 cursor-pointer">
                  <input type="radio" name="type" value={type} required defaultChecked={type === "feature"} className="accent-gray-900 dark:accent-white" />
                  <span className="text-sm text-gray-700 dark:text-gray-300">{typeLabels[type]}</span>
                </label>
              ))}
            </div>
          </div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
            {t("titleLabel")}
            <input type="text" name="title" required minLength={5} maxLength={120} className={inputCls} placeholder={t("titlePlaceholder")} />
          </label>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
            {t("descriptionLabel")}
            <textarea name="description" required minLength={10} maxLength={2000} rows={5} className={`${inputCls} resize-y`} placeholder={t("descriptionPlaceholder")} />
          </label>
          <button
            type="submit"
            disabled={isPending}
            className="rounded-lg bg-gray-900 dark:bg-white px-5 py-2 text-sm font-medium text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-gray-100 disabled:opacity-50 transition-colors"
          >
            {isPending ? t("sending") : t("submit")}
          </button>
        </form>
      </div>

      {/* Historique avec fils de conversation */}
      {feedbacks.length > 0 && (
        <div className="space-y-4">
          <h2 className="font-semibold text-gray-900 dark:text-gray-100">{t("historyTitle")}</h2>
          {feedbacks.map((fb) => {
            const status = STATUS_LABELS[fb.status] ?? STATUS_LABELS.open;
            return (
              <div key={fb.id} className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 space-y-3">
                {/* Header */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-400">{typeLabels[fb.type]}</span>
                    <span className="font-medium text-sm text-gray-900 dark:text-gray-100">{fb.title}</span>
                  </div>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${status.className}`}>{status.label}</span>
                </div>

                {/* Description initiale */}
                <p className="text-xs text-gray-500 dark:text-gray-400 whitespace-pre-wrap">{fb.description}</p>

                {/* Thread */}
                {fb.messages.length > 0 && (
                  <div className="space-y-2 border-l-2 border-gray-100 dark:border-gray-800 pl-4">
                    {fb.messages.map((msg) => (
                      <div key={msg.id} className={`rounded-lg px-3 py-2.5 text-sm ${msg.userId ? "bg-gray-50 dark:bg-gray-800" : "bg-indigo-50 dark:bg-indigo-900/20"}`}>
                        <div className="flex justify-between text-xs text-gray-400 mb-1">
                          <span className="font-medium">{msg.userId ? "Vous" : "Support liens.app"}</span>
                          <span>{msg.createdAt.toLocaleDateString("fr-FR")}</span>
                        </div>
                        <p className="whitespace-pre-wrap text-gray-700 dark:text-gray-300">{msg.content}</p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Répondre (sauf si fermé) */}
                {fb.status !== "closed" && <UserReplyForm feedbackId={fb.id} />}

                <p className="text-xs text-gray-400 dark:text-gray-600">{fb.createdAt.toLocaleDateString("fr-FR")}</p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
