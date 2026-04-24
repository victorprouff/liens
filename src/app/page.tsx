import Link from "next/link";

export default function HomePage() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-white px-4">
      <div className="max-w-lg text-center space-y-6">
        <h1 className="text-5xl font-bold tracking-tight text-gray-900">liens.app</h1>
        <p className="text-xl text-gray-500">
          Une page de liens simple, rapide et éthique. Open source &amp; self-hostable.
        </p>
        <div className="flex gap-4 justify-center">
          <Link
            href="/login"
            className="rounded-lg bg-gray-900 px-6 py-3 text-white font-medium hover:bg-gray-700 transition-colors"
          >
            Commencer gratuitement
          </Link>
          <a
            href="https://github.com/victorprouff/liens"
            className="rounded-lg border border-gray-300 px-6 py-3 text-gray-700 font-medium hover:bg-gray-50 transition-colors"
          >
            GitHub
          </a>
        </div>
      </div>
    </main>
  );
}
