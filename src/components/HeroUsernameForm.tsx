"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

export function HeroUsernameForm() {
  const t = useTranslations("home.hero");
  const router = useRouter();
  const [username, setUsername] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clean = username.trim();
    if (!clean) return;
    router.push(`/register?username=${encodeURIComponent(clean)}`);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row items-center gap-2 w-full max-w-md mx-auto">
      <div className="flex items-stretch flex-1 w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
        <input
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
          placeholder={t("usernamePlaceholder")}
          maxLength={30}
          className="flex-1 px-4 py-3 text-sm text-gray-900 dark:text-gray-100 bg-transparent outline-none min-w-0"
        />
        <span className="flex items-center pr-4 text-sm text-gray-400 dark:text-gray-500 select-none whitespace-nowrap">.liens.app</span>
      </div>
      <button
        type="submit"
        data-umami-event="cta-register"
        data-umami-event-location="home-hero"
        className="w-full sm:w-auto shrink-0 rounded-xl bg-gray-900 dark:bg-white px-6 py-3 text-sm font-medium text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-gray-100 transition-colors"
      >
        {t("usernameSubmit")}
      </button>
    </form>
  );
}
