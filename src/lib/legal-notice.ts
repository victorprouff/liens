import { z } from "zod";

/**
 * Legal notice of a public page (French LCEN, art. 6-III): who publishes the
 * page, how to reach them, and who hosts it. Stored in User.legalNotice and
 * shown at <page>/mentions-legales, linked at the bottom of the page.
 * The host part is not entered by the user: it is liens.app's operator,
 * read from the LEGAL_* environment variables (see app/legal).
 */

export const LEGAL_NOTICE_PATH = "mentions-legales";

export const LEGAL_NOTICE_FIELDS = ["name", "legalForm", "address", "registration", "vat", "director", "email", "phone", "extra"] as const;
export type LegalNoticeField = (typeof LEGAL_NOTICE_FIELDS)[number];
export type LegalNotice = Record<LegalNoticeField, string>;

const LIMITS: Record<LegalNoticeField, number> = {
  name: 120,
  legalForm: 160,
  address: 300,
  registration: 160,
  vat: 40,
  director: 120,
  email: 200,
  phone: 40,
  extra: 1000,
};

export const EMPTY_LEGAL_NOTICE: LegalNotice = Object.fromEntries(LEGAL_NOTICE_FIELDS.map((f) => [f, ""])) as LegalNotice;

/** Every field optional (merged into the current notice); the API and the settings form use it. */
export const legalNoticeSchema = z.object(
  Object.fromEntries(LEGAL_NOTICE_FIELDS.map((f) => [f, z.string().trim().max(LIMITS[f]).optional()])) as Record<LegalNoticeField, z.ZodOptional<z.ZodString>>,
).strict();

export function parseLegalNotice(value: unknown): LegalNotice {
  const out = { ...EMPTY_LEGAL_NOTICE };
  if (value && typeof value === "object") {
    for (const f of LEGAL_NOTICE_FIELDS) {
      const v = (value as Record<string, unknown>)[f];
      if (typeof v === "string") out[f] = v.slice(0, LIMITS[f]);
    }
  }
  return out;
}

/** The notice is published (and linked from the page) once a name is filled in. */
export function hasLegalNotice(value: unknown): boolean {
  return parseLegalNotice(value).name.trim() !== "";
}

/** Database value: null when every field is empty. */
export function toStoredLegalNotice(notice: LegalNotice): LegalNotice | null {
  return LEGAL_NOTICE_FIELDS.some((f) => notice[f].trim()) ? notice : null;
}

/** Host of every page (liens.app's operator), from the environment. */
export function getPageHost() {
  return {
    operator: process.env.LEGAL_PUBLISHER_NAME || null,
    operatorAddress: process.env.LEGAL_PUBLISHER_ADDRESS || null,
    contact: process.env.CONTACT_EMAIL || null,
    infraName: process.env.LEGAL_HOST_NAME || null,
    infraAddress: process.env.LEGAL_HOST_ADDRESS || null,
  };
}

export function legalNoticeUrl(profileUrl: string): string {
  return `${profileUrl.replace(/\/$/, "")}/${LEGAL_NOTICE_PATH}`;
}
