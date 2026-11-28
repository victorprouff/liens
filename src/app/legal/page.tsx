import type { Metadata } from "next";
import Link from "next/link";
import { getLocale } from "next-intl/server";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter, SOURCE_CODE_URL } from "@/components/site/SiteFooter";

// Publisher / host details come from the environment so that every instance
// (liens.app or self-hosted) shows its own operator.
const env = {
  publisher: process.env.LEGAL_PUBLISHER_NAME,
  publisherDetails: process.env.LEGAL_PUBLISHER_DETAILS,
  publisherAddress: process.env.LEGAL_PUBLISHER_ADDRESS,
  director: process.env.LEGAL_PUBLICATION_DIRECTOR,
  hostName: process.env.LEGAL_HOST_NAME,
  hostAddress: process.env.LEGAL_HOST_ADDRESS,
  contact: process.env.CONTACT_EMAIL,
};

const COPY = {
  fr: {
    title: "Mentions légales",
    description: "Mentions légales de liens.app : éditeur, hébergeur, propriété intellectuelle et signalement de failles de sécurité.",
    publisher: "Éditeur du site",
    director: "Directeur de la publication",
    contact: "Contact",
    host: "Hébergeur",
    notConfigured: "Information non renseignée par l'opérateur de cette instance.",
    ipTitle: "Propriété intellectuelle",
    ipText: "Le code source de liens.app est distribué sous licence AGPL-3.0. Les contenus publiés sur les pages des utilisateurs (textes, images, liens) restent la propriété de leurs auteurs, qui en sont seuls responsables.",
    sourceCode: "Code source",
    reportTitle: "Signaler un contenu",
    reportText: "Pour signaler un contenu illicite publié sur une page liens.app, écrivez-nous à l'adresse de contact ci-dessus en précisant l'adresse de la page et la nature du problème. Nous traitons chaque signalement dans les meilleurs délais.",
    securityTitle: "Vous avez trouvé une faille de sécurité ?",
    securityText: "Merci de nous la signaler en privé à l'adresse de contact ci-dessus, avec les étapes pour la reproduire, plutôt que de la publier. Nous nous engageons à répondre rapidement, à corriger le problème et à vous créditer si vous le souhaitez. Merci de ne pas accéder aux données d'autres utilisateurs et de ne pas dégrader le service pendant vos tests.",
    privacyLink: "Politique de confidentialité",
    termsLink: "Conditions générales",
  },
  en: {
    title: "Legal notice",
    description: "liens.app legal notice: publisher, hosting provider, intellectual property and security vulnerability reporting.",
    publisher: "Publisher",
    director: "Publication director",
    contact: "Contact",
    host: "Hosting provider",
    notConfigured: "Not provided by the operator of this instance.",
    ipTitle: "Intellectual property",
    ipText: "The liens.app source code is distributed under the AGPL-3.0 licence. Content published on user pages (text, images, links) remains the property of its authors, who are solely responsible for it.",
    sourceCode: "Source code",
    reportTitle: "Report content",
    reportText: "To report illegal content published on a liens.app page, write to the contact address above with the page address and the nature of the problem. Every report is handled as quickly as possible.",
    securityTitle: "Found a security vulnerability?",
    securityText: "Please report it privately to the contact address above, with steps to reproduce, rather than disclosing it publicly. We commit to replying quickly, fixing the issue and crediting you if you wish. Please do not access other users' data or degrade the service while testing.",
    privacyLink: "Privacy policy",
    termsLink: "Terms of service",
  },
};

async function getCopy() {
  const locale = await getLocale();
  return locale === "fr" ? COPY.fr : COPY.en;
}

export async function generateMetadata(): Promise<Metadata> {
  const c = await getCopy();
  return { title: c.title, description: c.description };
}

export default async function LegalPage() {
  const c = await getCopy();
  const isMultiTenant = process.env.MULTI_TENANT === "true";
  const missing = <span className="italic text-gray-400">{c.notConfigured}</span>;

  return (
    <main className="min-h-screen bg-white dark:bg-gray-950">
      <SiteHeader />
      <div className="max-w-2xl mx-auto px-6 py-16 space-y-10 text-gray-700 dark:text-gray-300">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">{c.title}</h1>

        <Section title={c.publisher}>
          {env.publisher ? (
            <div className="space-y-1">
              <p className="font-medium text-gray-900 dark:text-gray-100">{env.publisher}</p>
              {env.publisherDetails && <p>{env.publisherDetails}</p>}
              {env.publisherAddress && <p>{env.publisherAddress}</p>}
            </div>
          ) : missing}
          <p className="mt-3"><strong>{c.director} :</strong> {env.director ?? missing}</p>
          <p className="mt-1">
            <strong>{c.contact} :</strong>{" "}
            {env.contact ? <a href={`mailto:${env.contact}`} className="underline">{env.contact}</a> : missing}
          </p>
        </Section>

        <Section title={c.host}>
          {env.hostName ? (
            <div className="space-y-1">
              <p className="font-medium text-gray-900 dark:text-gray-100">{env.hostName}</p>
              {env.hostAddress && <p>{env.hostAddress}</p>}
            </div>
          ) : missing}
        </Section>

        <Section title={c.ipTitle}>
          <p>{c.ipText}</p>
          <p className="mt-2"><a href={SOURCE_CODE_URL} className="underline" rel="noopener">{c.sourceCode}</a></p>
        </Section>

        <Section title={c.reportTitle}>
          <p>{c.reportText}</p>
        </Section>

        <Section title={c.securityTitle}>
          <p>{c.securityText}</p>
        </Section>

        <p className="text-sm flex gap-4">
          <Link href="/privacy" className="underline">{c.privacyLink}</Link>
          {isMultiTenant && <Link href="/terms" className="underline">{c.termsLink}</Link>}
        </p>
      </div>
      <SiteFooter />
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{title}</h2>
      <div className="text-sm leading-relaxed">{children}</div>
    </section>
  );
}
