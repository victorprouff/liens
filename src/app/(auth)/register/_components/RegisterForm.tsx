"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { signIn } from "next-auth/react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { registerAction } from "../actions";


const inputClass =
  "mt-1 block w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:border-gray-900 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-gray-400";

export function RegisterForm({ defaultUsername = "", stamp }: { defaultUsername?: string; stamp: string }) {
  const t = useTranslations("auth.register");
  const [state, action, isPending] = useActionState(registerAction, null);
  const emailRef = useRef("");
  const passwordRef = useRef("");

  useEffect(() => {
    if (state && "success" in state) {
      signIn("credentials", {
        email: emailRef.current,
        password: passwordRef.current,
        callbackUrl: "/dashboard",
      });
    }
  }, [state]);

  return (
    <form
      onSubmit={(e) => {
        // Not action={…}: React would empty every field after an error.
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        startTransition(() => action(formData));
      }}
      className="space-y-3"
    >
      {/* Trap for scripts, hidden from people (see lib/form-guard.ts) */}
      <input name="contact_me_by_fax" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      <input type="hidden" name="form_stamp" value={stamp} />
      {state && "error" in state && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">{t(state.error)}</p>
      )}

      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
        {t("username")}
        <div className="mt-1 flex items-stretch rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 overflow-hidden focus-within:border-gray-900 dark:focus-within:border-gray-400 focus-within:ring-1 focus-within:ring-gray-900 dark:focus-within:ring-gray-400">
          <input
            type="text"
            name="username"
            defaultValue={defaultUsername}
            required
            minLength={3}
            maxLength={30}
            pattern="[a-z0-9_]+"
            onChange={(e) => { e.target.value = e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""); }}
            className="flex-1 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 bg-transparent outline-none min-w-0"
          />
          <span className="flex items-center pr-3 text-sm text-gray-400 dark:text-gray-500 select-none">.liens.app</span>
        </div>
      </label>

      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
        {t("email")}
        <input
          type="email"
          name="email"
          required
          autoComplete="email"
          onChange={(e) => (emailRef.current = e.target.value)}
          className={inputClass}
        />
      </label>

      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
        {t("password")}
        <input
          type="password"
          name="password"
          required
          minLength={10}
          autoComplete="new-password"
          onChange={(e) => (passwordRef.current = e.target.value)}
          className={inputClass}
        />
      </label>

      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
        {t("confirmPassword")}
        <input
          type="password"
          name="confirmPassword"
          required
          minLength={10}
          autoComplete="new-password"
          className={inputClass}
        />
      </label>

      <label className="flex items-start gap-2.5 cursor-pointer">
        <input
          type="checkbox"
          name="consent"
          required
          className="mt-0.5 h-4 w-4 shrink-0 rounded border-gray-300 dark:border-gray-600 accent-gray-900 dark:accent-white cursor-pointer"
        />
        <span className="text-sm text-gray-600 dark:text-gray-400">
          {t("consentPrefix")}{" "}
          <Link href="/privacy" target="_blank" className="underline hover:text-gray-900 dark:hover:text-gray-100 transition-colors">
            {t("consentLink")}
          </Link>{" "}
          {t("consentAnd")}{" "}
          <Link href="/terms" target="_blank" className="underline hover:text-gray-900 dark:hover:text-gray-100 transition-colors">
            {t("termsLink")}
          </Link>
        </span>
      </label>

      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-lg bg-gray-900 dark:bg-white px-4 py-2 text-sm font-medium text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-gray-100 disabled:opacity-50 transition-colors"
      >
        {isPending ? t("loading") : t("submit")}
      </button>

      <p className="text-center text-sm text-gray-500 dark:text-gray-400">
        <Link href="/login" className="underline hover:text-gray-900 dark:hover:text-gray-100 transition-colors">
          {t("loginLink")}
        </Link>
      </p>
    </form>
  );
}
