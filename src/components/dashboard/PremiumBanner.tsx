import Link from "next/link";

export function PremiumBanner() {
  return (
    <div className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/30 dark:to-orange-950/30 border-b border-amber-200 dark:border-amber-800/50">
      <div className="max-w-6xl mx-auto px-4 py-2 flex items-center justify-between gap-4 text-sm">
        <p className="text-amber-800 dark:text-amber-300">
          Débloquez les thèmes exclusifs, le CSS personnalisé, les liens planifiés et bien plus encore.
        </p>
        <Link
          href="/premium"
          className="shrink-0 rounded-md bg-amber-500 hover:bg-amber-600 text-white font-medium px-3 py-1 transition-colors"
        >
          Passer à Premium
        </Link>
      </div>
    </div>
  );
}
