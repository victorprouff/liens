"use client";

import { useActionState, useEffect, useRef } from "react";
import type { FeedbackState } from "@/app/dashboard/feedback/actions";

interface Props {
  action: (prev: FeedbackState, formData: FormData) => Promise<FeedbackState>;
  feedbackId?: string;
  placeholder?: string;
  submitLabel?: string;
}

export function ReplyForm({ action, feedbackId, placeholder = "Votre réponse…", submitLabel = "Envoyer" }: Props) {
  const [state, formAction, isPending] = useActionState(action, null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state && "success" in state) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="space-y-2">
      {feedbackId && <input type="hidden" name="feedbackId" value={feedbackId} />}
      <textarea
        name="content"
        required
        minLength={2}
        rows={3}
        placeholder={placeholder}
        className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:border-gray-900 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-gray-400 resize-none placeholder:text-gray-400 dark:placeholder:text-gray-500"
      />
      {state && "error" in state && (
        <p className="text-xs text-red-500">{state.error}</p>
      )}
      <button
        type="submit"
        disabled={isPending}
        className="rounded-lg bg-gray-900 dark:bg-white px-4 py-1.5 text-sm font-medium text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-gray-100 disabled:opacity-50 transition-colors"
      >
        {isPending ? "Envoi…" : submitLabel}
      </button>
    </form>
  );
}
