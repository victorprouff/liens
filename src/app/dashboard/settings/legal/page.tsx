import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getPublicProfileUrl } from "@/lib/custom-domain";
import { getPageHost, hasLegalNotice, legalNoticeUrl, parseLegalNotice, type LegalNotice } from "@/lib/legal-notice";
import { parseContactData } from "@/lib/contact";
import { parseAddressData, formatAddressLine } from "@/lib/address";
import { LegalNoticeForm } from "../_components/LegalNoticeForm";

/** Legal notice of the public page (LCEN). */
export default async function LegalSettingsPage() {
  const session = await auth();
  if (!session) redirect("/login");

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      username: true,
      displayName: true,
      legalNotice: true,
      links: { where: { type: { in: ["contact", "address"] } }, select: { type: true, metadata: true }, orderBy: { position: "asc" } },
    },
  });
  if (!user) redirect("/login");

  const saved = user.legalNotice !== null;
  let initial: LegalNotice = parseLegalNotice(user.legalNotice);
  if (!saved) {
    // First visit: start from what the page already says (contact card, address block).
    const contactLink = user.links.find((l) => l.type === "contact");
    const addressLink = user.links.find((l) => l.type === "address");
    const contact = contactLink ? parseContactData(contactLink.metadata) : null;
    const address = addressLink ? parseAddressData(addressLink.metadata) : null;
    initial = {
      ...initial,
      name: contact?.organization || contact?.name || user.displayName || "",
      address: address && (address.line1 || address.city) ? formatAddressLine(address) : "",
      director: contact?.name || "",
      email: contact?.email || "",
      phone: contact?.phone || address?.phone || "",
    };
  }

  const host = getPageHost();
  const pageUrl = await getPublicProfileUrl({ id: user.id, username: user.username });

  return (
    <LegalNoticeForm
      initial={initial}
      published={hasLegalNotice(user.legalNotice)}
      noticeUrl={legalNoticeUrl(pageUrl)}
      host={[host.operator, host.operatorAddress].filter(Boolean).join(" — ") || host.infraName || ""}
    />
  );
}
