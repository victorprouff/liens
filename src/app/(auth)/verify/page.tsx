import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Vérifiez votre email" };

export default function VerifyPage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="max-w-sm text-center space-y-4">
        <div className="text-5xl">📬</div>
        <h1 className="text-2xl font-bold text-gray-900">Vérifiez votre email</h1>
        <p className="text-gray-500">
          Un lien de connexion vous a été envoyé. Cliquez dessus pour accéder à votre compte.
        </p>
        <Link href="/login" className="text-sm text-gray-400 hover:text-gray-600 underline">
          Retour à la connexion
        </Link>
      </div>
    </main>
  );
}
