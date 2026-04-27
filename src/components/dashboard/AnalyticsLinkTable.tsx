"use client";

import { useRouter, useSearchParams } from "next/navigation";

interface LinkRow {
  id: string;
  title: string;
  url: string | null;
  totalClicks: number;
}

interface Props {
  links: LinkRow[];
  selectedIds: string[];
  clearLabel: string;
}

export function AnalyticsLinkTable({ links, selectedIds, clearLabel }: Props) {
  const router = useRouter();
  const sp = useSearchParams();

  function toggle(id: string) {
    const params = new URLSearchParams(sp.toString());
    const next = selectedIds.includes(id)
      ? selectedIds.filter((x) => x !== id)
      : [...selectedIds, id];
    if (next.length === 0) {
      params.delete("links");
    } else {
      params.set("links", next.join(","));
    }
    router.push(`?${params.toString()}`);
  }

  function clearAll() {
    const params = new URLSearchParams(sp.toString());
    params.delete("links");
    router.push(`?${params.toString()}`);
  }

  return (
    <>
      {selectedIds.length > 0 && (
        <tr className="border-b border-gray-100 dark:border-gray-800 bg-indigo-50/40 dark:bg-indigo-950/40">
          <td colSpan={2} className="px-4 py-1.5 text-right">
            <button
              onClick={clearAll}
              className="text-xs text-indigo-500 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 transition-colors"
            >
              {clearLabel}
            </button>
          </td>
        </tr>
      )}
      {links.map((link) => {
        const selected = selectedIds.includes(link.id);
        return (
          <tr
            key={link.id}
            onClick={() => toggle(link.id)}
            className={`border-b border-gray-50 dark:border-gray-800 last:border-0 cursor-pointer select-none transition-colors ${
              selected
                ? "bg-indigo-50/60 dark:bg-indigo-950/50 hover:bg-indigo-50 dark:hover:bg-indigo-950/70"
                : "hover:bg-gray-50 dark:hover:bg-gray-800"
            }`}
          >
            <td className="px-4 py-3">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-2 h-2 rounded-full shrink-0 transition-all ${
                    selected ? "bg-indigo-500" : "bg-gray-200 dark:bg-gray-700"
                  }`}
                />
                <div className="min-w-0">
                  <span
                    className={`block truncate font-medium text-sm ${
                      selected
                        ? "text-indigo-900 dark:text-indigo-300"
                        : "text-gray-900 dark:text-gray-100"
                    }`}
                  >
                    {link.title}
                  </span>
                  {link.url && (
                    <span className="text-xs text-gray-400 dark:text-gray-600 truncate block">{link.url}</span>
                  )}
                </div>
              </div>
            </td>
            <td className="px-4 py-3 text-right font-medium tabular-nums text-sm text-gray-700 dark:text-gray-300">
              {link.totalClicks}
            </td>
          </tr>
        );
      })}
    </>
  );
}
