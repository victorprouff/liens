/** "Save contact" block: data stored in Link.metadata.contact and vCard export. */

/** "User plus" icon (stroke), shared by the dashboard and the public page. */
export const CONTACT_ICON_PATH =
  "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM19 8v6M22 11h-6";

export interface ContactData {
  name: string;
  organization: string;
  jobTitle: string;
  phone: string;
  email: string;
  website: string;
}

export const DEFAULT_CONTACT: ContactData = {
  name: "",
  organization: "",
  jobTitle: "",
  phone: "",
  email: "",
  website: "",
};

/**
 * "Call" and "Write" buttons under the block (Link.metadata.quickActions):
 * the phone and email become one tap away, without saving the card.
 */
export function hasQuickActions(metadata: unknown): boolean {
  return (metadata as { quickActions?: unknown } | null)?.quickActions === true;
}

/** tel: link of a phone number as typed ("06 12 34 56 78" → "tel:0612345678"). */
export function telHref(phone: string): string | null {
  const digits = phone.replace(/[^\d+]/g, "");
  return digits.replace(/\D/g, "").length >= 3 ? `tel:${digits}` : null;
}

/** mailto: link of an email address, or null when it doesn't look like one. */
export function mailtoHref(email: string): string | null {
  const e = email.trim();
  return /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(e) ? `mailto:${e}` : null;
}

export function parseContactData(metadata: unknown): ContactData {
  const m = metadata as { contact?: Partial<ContactData> } | null;
  if (m?.contact && typeof m.contact === "object") {
    const out = { ...DEFAULT_CONTACT };
    for (const k of Object.keys(DEFAULT_CONTACT) as (keyof ContactData)[]) {
      const v = m.contact[k];
      if (typeof v === "string") out[k] = v.slice(0, 200);
    }
    return out;
  }
  return { ...DEFAULT_CONTACT };
}

/** Escapes a vCard 3.0 text value (RFC 2426 §4). */
function esc(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/[,;]/g, (c) => `\\${c}`).replace(/\r/g, "");
}

/** Folds lines longer than 75 octets, as the spec asks (some phones need it). */
function fold(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  let size = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (size + n > (parts.length === 0 ? 75 : 74)) {
      parts.push(current);
      current = "";
      size = 0;
    }
    current += ch;
    size += n;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

export interface VCardInput {
  contact: ContactData;
  fallbackName: string;
  profileUrl: string;
  address?: { line1: string; line2: string; postalCode: string; city: string; country: string; phone: string } | null;
  note?: string | null;
  /** JPEG photo, base64. */
  photoJpegBase64?: string | null;
}

export function buildVCard({ contact, fallbackName, profileUrl, address, note, photoJpegBase64 }: VCardInput): string {
  const person = contact.name.trim();
  const organization = contact.organization.trim() || (person ? "" : fallbackName);
  const phone = contact.phone.trim() || address?.phone.trim() || "";
  const lines = ["BEGIN:VCARD", "VERSION:3.0", `FN:${esc(person || organization)}`];
  if (person) {
    // "Marie Dupont" → family "Dupont", given "Marie".
    const words = person.split(/\s+/);
    const family = words.length > 1 ? words.slice(1).join(" ") : person;
    const given = words.length > 1 ? words[0] : "";
    lines.push(`N:${esc(family)};${esc(given)};;;`);
  } else {
    // A business card: phones show it under the company name.
    lines.push("N:;;;;", "X-ABShowAs:COMPANY");
  }
  if (organization) lines.push(`ORG:${esc(organization)}`);
  if (contact.jobTitle.trim()) lines.push(`TITLE:${esc(contact.jobTitle.trim())}`);
  if (phone) lines.push(`TEL;TYPE=WORK,VOICE:${esc(phone)}`);
  if (contact.email.trim()) lines.push(`EMAIL;TYPE=INTERNET,WORK:${esc(contact.email.trim())}`);
  if (address && (address.line1 || address.city)) {
    const street = [address.line1, address.line2].filter(Boolean).join(", ");
    lines.push(`ADR;TYPE=WORK:;;${esc(street)};${esc(address.city)};;${esc(address.postalCode)};${esc(address.country)}`);
  }
  if (contact.website.trim()) lines.push(`URL;TYPE=WORK:${esc(contact.website.trim())}`);
  lines.push(`URL:${esc(profileUrl)}`);
  if (note) lines.push(`NOTE:${esc(note.slice(0, 500))}`);
  if (photoJpegBase64) lines.push(`PHOTO;ENCODING=b;TYPE=JPEG:${photoJpegBase64}`);
  lines.push("END:VCARD");
  return lines.map(fold).join("\r\n") + "\r\n";
}
