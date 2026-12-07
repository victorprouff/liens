"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { submitFeedback, submitUserReply } from "../actions";
import type { Feedback, FeedbackMessage } from "@prisma/client";

type FeedbackWithMessages = Feedback & { messages: FeedbackMessage[] };
export type FeedbackType = "missing" | "feature" | "bug";

const TYPES: { key: FeedbackType; icon: string }[] = [
  { key: "missing", icon: "🧩" },
  { key: "feature", icon: "💡" },
  { key: "bug", icon: "🐛" },
];

const STATUS_CLASSES: Record<string, string> = {
  open: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
  in_progress: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
  done: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
  closed: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
};

function UserReplyForm({ feedbackId }: { feedbackId: string }) {
  const t = useTranslations("feedback");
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
        placeholder={t("replyPlaceholder")}
        className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:border-gray-900 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-gray-400 resize-none placeholder:text-gray-400 dark:placeholder:text-gray-500"
      />
      <button
        type="submit"
        disabled={isPending}
        className="rounded-lg border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50 transition-colors"
      >
        {isPending ? t("sending") : t("reply")}
      </button>
    </form>
  );
}

export function FeedbackClient({
  feedbacks,
  personal,
  initialType,
}: {
  feedbacks: FeedbackWithMessages[];
  personal: boolean;
  initialType: FeedbackType;
}) {
  const t = useTranslations("feedback");
  const locale = useLocale();
  const [type, setType] = useState<FeedbackType>(initialType);
  const [state, action, isPending] = useActionState(submitFeedback, null);
  // After a successful send, the form gives way to a thank-you note until the user wants to write again.
  const [dismissed, setDismissed] = useState<typeof state>(null);
  const showThanks = !!state && "success" in state && state !== dismissed;
  const textRef = useRef<HTMLTextAreaElement>(null);

  const typeLabel = (key: string) => (TYPES.some((x) => x.key === key) ? t(`types.${key}.label`) : key);
  const date = (d: Date) => d.toLocaleDateString(locale);

  return (
    <div className="max-w-2xl space-y-8">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t("title")}</h1>

      <div className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-6 space-y-5">
        {/* A few words from the founder: every message is read by a real person */}
        <div className="flex gap-4">
          {personal && (
            <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-orange-400 to-pink-500 text-lg font-semibold text-white">
              V
            </span>
          )}
          <div className="space-y-2 text-sm text-gray-700 dark:text-gray-300">
            <p className="text-base font-semibold text-gray-900 dark:text-gray-100">{personal ? t("introHello") : t("introHelloGeneric")}</p>
            <p>{personal ? t("intro") : t("introGeneric")}</p>
            <p className="text-gray-500 dark:text-gray-400">{t("introHint")}</p>
            {personal && <p className="text-gray-500 dark:text-gray-400">{t("signature")}</p>}
          </div>
        </div>

        {showThanks ? (
          <div className="rounded-lg bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-900 p-5 space-y-3">
            <p className="font-semibold text-green-900 dark:text-green-200">{t("thanksTitle")}</p>
            <p className="text-sm text-green-900/80 dark:text-green-200/80">{personal ? t("thanks") : t("thanksGeneric")}</p>
            <button
              type="button"
              onClick={() => { setDismissed(state); setTimeout(() => textRef.current?.focus(), 0); }}
              className="text-sm font-medium text-green-900 dark:text-green-200 underline underline-offset-2"
            >
              {t("sendAnother")}
            </button>
          </div>
        ) : (
          <form action={action} className="space-y-4">
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-gray-900 dark:text-gray-100">{t("typeQuestion")}</legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {TYPES.map(({ key, icon }) => (
                  <label
                    key={key}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-sm transition-colors ${
                      type === key
                        ? "border-gray-900 bg-gray-900 text-white dark:border-white dark:bg-white dark:text-gray-900"
                        : "border-gray-200 text-gray-700 hover:border-gray-400 dark:border-gray-700 dark:text-gray-300 dark:hover:border-gray-500"
                    }`}
                  >
                    <input type="radio" name="type" value={key} checked={type === key} onChange={() => setType(key)} className="sr-only" />
                    <span aria-hidden>{icon}</span>
                    {t(`types.${key}.label`)}
                  </label>
                ))}
              </div>
            </fieldset>

            <label className="block">
              <span className="sr-only">{t("messageLabel")}</span>
              <textarea
                ref={textRef}
                name="message"
                required
                minLength={3}
                maxLength={2000}
                rows={4}
                placeholder={t(`types.${type}.placeholder`)}
                className="block w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:border-gray-900 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-gray-400 resize-y placeholder:text-gray-400 dark:placeholder:text-gray-500"
              />
            </label>

            {state && "error" in state && <p className="text-sm text-red-600 dark:text-red-400">{t("error")}</p>}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <button
                type="submit"
                disabled={isPending}
                className="rounded-lg bg-gray-900 dark:bg-white px-5 py-2 text-sm font-medium text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-gray-100 disabled:opacity-50 transition-colors"
              >
                {isPending ? t("sending") : personal ? t("submitPersonal") : t("submit")}
              </button>
              <span className="text-xs text-gray-500 dark:text-gray-400">{t("replyByEmail")}</span>
            </div>
          </form>
        )}
      </div>

      {/* Previous messages, with the replies */}
      {feedbacks.length > 0 && (
        <div className="space-y-4">
          <h2 className="font-semibold text-gray-900 dark:text-gray-100">{t("historyTitle")}</h2>
          {feedbacks.map((fb) => (
            <div key={fb.id} className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs text-gray-500 dark:text-gray-400">{typeLabel(fb.type)} · {date(fb.createdAt)}</span>
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_CLASSES[fb.status] ?? STATUS_CLASSES.open}`}>
                  {t(`status.${fb.status in STATUS_CLASSES ? fb.status : "open"}`)}
                </span>
              </div>

              {/* Older messages had a separate title; newer ones take it from the message itself */}
              {!fb.description.startsWith(fb.title.replace(/…$/, "")) && (
                <p className="font-medium text-sm text-gray-900 dark:text-gray-100">{fb.title}</p>
              )}
              <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">{fb.description}</p>

              {fb.messages.length > 0 && (
                <div className="space-y-2 border-l-2 border-gray-100 dark:border-gray-800 pl-4">
                  {fb.messages.map((msg) => (
                    <div key={msg.id} className={`rounded-lg px-3 py-2.5 text-sm ${msg.userId ? "bg-gray-50 dark:bg-gray-800" : "bg-indigo-50 dark:bg-indigo-900/20"}`}>
                      <div className="flex justify-between text-xs text-gray-400 mb-1">
                        <span className="font-medium">{msg.userId ? t("you") : personal ? "Victor" : t("support")}</span>
                        <span>{date(msg.createdAt)}</span>
                      </div>
                      <p className="whitespace-pre-wrap text-gray-700 dark:text-gray-300">{msg.content}</p>
                    </div>
                  ))}
                </div>
              )}

              {fb.status !== "closed" && <UserReplyForm feedbackId={fb.id} />}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
