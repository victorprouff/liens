"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { deleteMessageAction } from "../actions";

export function DeleteMessageButton({ id }: { id: string }) {
  const t = useTranslations("messages");
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => { if (window.confirm(t("deleteConfirm"))) start(() => deleteMessageAction(id)); }}
      className="text-xs text-gray-400 hover:text-red-500 disabled:opacity-50"
    >
      {t("delete")}
    </button>
  );
}
