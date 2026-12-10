/**
 * Shown instantly when switching tabs, while the server prepares the page.
 * It also lets Next.js prefetch the dashboard tabs (dynamic pages are only
 * prefetched down to their loading screen).
 */
export default function DashboardLoading() {
  return (
    <div className="animate-pulse space-y-4" aria-busy="true" aria-live="polite">
      <div className="h-7 w-48 rounded-md bg-gray-200 dark:bg-gray-800" />
      <div className="h-4 w-72 max-w-full rounded bg-gray-200 dark:bg-gray-800" />
      <div className="space-y-3 pt-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-16 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800" />
        ))}
      </div>
    </div>
  );
}
