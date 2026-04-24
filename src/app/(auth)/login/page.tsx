import type { Metadata } from "next";
import { MagicLinkForm } from "@/components/auth/MagicLinkForm";
import { CredentialsForm } from "@/components/auth/CredentialsForm";

export const metadata: Metadata = { title: "Connexion" };

export default function LoginPage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-sm space-y-8">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-900">liens.app</h1>
          <p className="mt-2 text-gray-500">Connectez-vous à votre compte</p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-8 space-y-6">
          <MagicLinkForm />

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-200" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="bg-white px-3 text-gray-400">ou</span>
            </div>
          </div>

          <CredentialsForm />
        </div>

        <p className="text-center text-sm text-gray-500">
          Pas encore de compte ? Demandez un lien magique avec votre email.
        </p>
      </div>
    </main>
  );
}
