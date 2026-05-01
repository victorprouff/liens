"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useTransition, useRef, useCallback } from "react";

export function AdminFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const update = useCallback((key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    startTransition(() => router.replace(`${pathname}?${params.toString()}`));
  }, [pathname, router, searchParams]);

  const handleText = (value: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => update("q", value), 300);
  };

  const inputClass = "rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm text-gray-900 dark:text-gray-100 px-3 py-2 focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-gray-400 placeholder:text-gray-400 dark:placeholder:text-gray-500";

  return (
    <div className={`flex flex-wrap gap-3 transition-opacity ${isPending ? "opacity-60" : ""}`}>
      <input
        type="search"
        placeholder="Rechercher par nom ou email…"
        defaultValue={searchParams.get("q") ?? ""}
        onChange={(e) => handleText(e.target.value)}
        className={`${inputClass} w-72`}
      />
      <select
        defaultValue={searchParams.get("status") ?? ""}
        onChange={(e) => update("status", e.target.value)}
        className={inputClass}
      >
        <option value="">Tous les statuts</option>
        <option value="admin">Admin</option>
        <option value="premium">Premium</option>
        <option value="inactive">Inactif</option>
      </select>
      <div className="flex items-center gap-2">
        <label className="text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">Inscrit depuis</label>
        <input
          type="date"
          defaultValue={searchParams.get("from") ?? ""}
          onChange={(e) => update("from", e.target.value)}
          className={inputClass}
        />
      </div>
      {(searchParams.get("q") || searchParams.get("status") || searchParams.get("from")) && (
        <button
          onClick={() => startTransition(() => router.replace(pathname))}
          className="text-sm text-gray-400 dark:text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 underline"
        >
          Réinitialiser
        </button>
      )}
    </div>
  );
}
