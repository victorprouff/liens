"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Icon = "account" | "subscription" | "legal" | "api" | "data";

const ICONS: Record<Icon, string> = {
  account: "M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.5 20.1a7.5 7.5 0 0 1 15 0A17.9 17.9 0 0 1 12 21.75c-2.68 0-5.22-.58-7.5-1.65Z",
  subscription: "M11.48 3.5a.56.56 0 0 1 1.04 0l2.12 5.1a.56.56 0 0 0 .47.34l5.5.44c.5.04.7.66.32.99l-4.2 3.6a.56.56 0 0 0-.18.55l1.29 5.37a.56.56 0 0 1-.84.61l-4.71-2.88a.56.56 0 0 0-.59 0l-4.71 2.88a.56.56 0 0 1-.84-.61l1.28-5.37a.56.56 0 0 0-.18-.55l-4.2-3.6a.56.56 0 0 1 .32-.99l5.5-.44a.56.56 0 0 0 .47-.34l2.12-5.1Z",
  legal: "M12 3v17.25m0 0c-1.47 0-2.87.31-4.13.87m4.13-.87c1.47 0 2.87.31 4.13.87M18.75 4.97A48.4 48.4 0 0 0 12 4.5c-2.29 0-4.55.16-6.75.47m13.5 0c1.01.14 2.01.31 3 .52m-3-.52 2.62 10.73c.12.5-.11 1.03-.58 1.25a5.98 5.98 0 0 1-2.04.47 5.98 5.98 0 0 1-2.03-.47c-.47-.22-.7-.75-.58-1.25L18.75 4.97Zm-16.5.52c.99-.2 1.99-.38 3-.52m0 0 2.62 10.73c.12.5-.11 1.03-.58 1.25a5.98 5.98 0 0 1-2.04.47 5.98 5.98 0 0 1-2.03-.47c-.47-.22-.7-.75-.58-1.25L5.25 4.97Z",
  api: "M17.25 6.75 22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3-4.5 16.5",
  data: "M20.25 6.375c0 2.278-3.694 4.125-8.25 4.125S3.75 8.653 3.75 6.375m16.5 0c0-2.278-3.694-4.125-8.25-4.125S3.75 4.097 3.75 6.375m16.5 0v11.25c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125V6.375m16.5 5.625c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125",
};

interface Item {
  href: string;
  label: string;
  icon: Icon;
}

/** Settings sections: vertical side menu on desktop, scrollable tabs on mobile. */
export function SettingsNav({ items }: { items: Item[] }) {
  const pathname = usePathname();
  return (
    <nav className="-mx-4 px-4 md:mx-0 md:px-0 md:w-52 md:shrink-0">
      <ul className="flex gap-1 overflow-x-auto whitespace-nowrap scrollbar-hide md:sticky md:top-6 md:flex-col md:overflow-visible">
        {items.map((item) => {
          // The root (Account) is only active on itself, not on its sub-sections.
          const active = item.href === "/dashboard/settings" ? pathname === item.href : pathname.startsWith(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${
                  active
                    ? "bg-white text-gray-900 font-medium shadow-sm ring-1 ring-gray-200 dark:bg-gray-900 dark:text-gray-100 dark:ring-gray-800"
                    : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-900 dark:hover:text-gray-100"
                }`}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 shrink-0" aria-hidden>
                  <path d={ICONS[item.icon]} />
                </svg>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
