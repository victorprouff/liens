import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Politique de confidentialité — liens.app",
};

const LAST_UPDATED = "2 mai 2026";

const contactEmail = process.env.CONTACT_EMAIL;

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-white dark:bg-gray-950 px-6 py-16">
      <div className="max-w-2xl mx-auto space-y-10 text-gray-700 dark:text-gray-300">

        <div className="space-y-2">
          <Link href="/" className="text-sm text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors">
            ← liens.app
          </Link>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
            Politique de confidentialité
          </h1>
          <p className="text-sm text-gray-400">Dernière mise à jour : {LAST_UPDATED}</p>
        </div>

        <Section title="1. Responsable du traitement">
          <p>
            Le responsable du traitement des données est l'opérateur de cette instance de liens.app.
            Pour toute question relative à vos données personnelles, contactez-le à l'adresse indiquée
            sur cette instance.
          </p>
        </Section>

        <Section title="2. Données collectées">
          <p>Lors de l'utilisation du service, les données suivantes peuvent être collectées :</p>
          <ul className="mt-3 space-y-2 list-disc list-inside">
            <li><strong>Compte :</strong> adresse e-mail, nom d'utilisateur, nom d'affichage, bio, photo de profil, thème visuel, préférence de langue.</li>
            <li><strong>Authentification :</strong> hachage du mot de passe (bcrypt, non réversible), jetons de session (cookie httpOnly).</li>
            <li><strong>Analytics :</strong> adresse IP anonymisée (dernier octet masqué), user-agent du navigateur, URL de provenance (referer), horodatage des clics sur les liens.</li>
          </ul>
          <p className="mt-3">
            Aucune donnée de navigation n'est transmise à des tiers. Aucune police externe ni tracker
            publicitaire n'est chargé.
          </p>
        </Section>

        <Section title="3. Finalités et bases légales">
          <table className="w-full text-sm border-collapse mt-2">
            <thead>
              <tr className="border-b border-gray-200 dark:border-gray-700">
                <th className="text-left py-2 pr-4 font-medium text-gray-900 dark:text-gray-100">Finalité</th>
                <th className="text-left py-2 font-medium text-gray-900 dark:text-gray-100">Base légale</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {[
                ["Fournir le service (compte, liens, dashboard)", "Exécution du contrat"],
                ["Authentification et sécurité", "Exécution du contrat"],
                ["Statistiques de clics sur vos liens", "Intérêt légitime"],
                ["Suivi agrégé des inscriptions/désinscriptions", "Intérêt légitime"],
              ].map(([purpose, basis]) => (
                <tr key={purpose}>
                  <td className="py-2 pr-4">{purpose}</td>
                  <td className="py-2">{basis}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>

        <Section title="4. Durée de conservation">
          <ul className="space-y-2 list-disc list-inside">
            <li><strong>Données de compte :</strong> conservées jusqu'à la suppression du compte.</li>
            <li><strong>Statistiques de clics :</strong> conservées pendant la durée d'activité du compte.</li>
            <li><strong>Jetons de session :</strong> expiration automatique selon la configuration du service.</li>
            <li><strong>Données de désinscription :</strong> enregistrement anonyme (dates + langue uniquement, sans donnée personnelle) conservé indéfiniment à des fins statistiques.</li>
          </ul>
        </Section>

        <Section title="5. Vos droits">
          <p>Conformément au RGPD, vous disposez des droits suivants :</p>
          <ul className="mt-3 space-y-2 list-disc list-inside">
            <li><strong>Accès et rectification :</strong> consultez et modifiez vos données depuis le dashboard.</li>
            <li><strong>Portabilité :</strong> exportez l'intégralité de vos données au format JSON depuis <em>Paramètres → Données</em>.</li>
            <li><strong>Effacement :</strong> supprimez votre compte depuis <em>Paramètres → Zone de danger</em>. Toutes vos données sont effacées immédiatement.</li>
            <li><strong>Opposition :</strong> contactez l'opérateur de l'instance pour toute demande spécifique.</li>
          </ul>
        </Section>

        <Section title="6. Cookies">
          <p>Ce service utilise uniquement des cookies strictement nécessaires :</p>
          <ul className="mt-3 space-y-2 list-disc list-inside">
            <li><strong>Session d'authentification</strong> (<code>authjs.session-token</code>) — requis pour rester connecté.</li>
            <li><strong>Préférence de langue</strong> (<code>NEXT_LOCALE</code>) — mémorise la langue choisie.</li>
            <li><strong>Mode sombre</strong> (<code>ADMIN_DARK</code>) — mémorise le thème d'interface.</li>
          </ul>
          <p className="mt-3">Aucun cookie de tracking ou publicitaire n'est utilisé. Aucun consentement au dépôt de cookies n'est requis.</p>
        </Section>

        <Section title="7. Contact">
          <p>Pour exercer vos droits ou pour toute question relative à cette politique :</p>
          {contactEmail ? (
            <p className="mt-2">
              <a
                href={`mailto:${contactEmail}`}
                className="underline hover:text-gray-900 dark:hover:text-gray-100 transition-colors"
              >
                {contactEmail}
              </a>
            </p>
          ) : (
            <p className="mt-2 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 px-4 py-3 text-amber-700 dark:text-amber-400">
              ⚠️ Adresse de contact non configurée. Définissez la variable d'environnement{" "}
              <code className="font-mono">CONTACT_EMAIL</code> sur votre instance.
            </p>
          )}
        </Section>

      </div>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{title}</h2>
      <div className="space-y-2 text-sm leading-relaxed">{children}</div>
    </section>
  );
}
