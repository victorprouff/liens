import { z } from "zod";

/**
 * URL a visitor can open from a public page: web links, plus mailto: and
 * tel: for "send an email" / "call" buttons. Anything else (javascript:,
 * data:, file:…) is refused when saved.
 */
export const SAFE_LINK_PROTOCOLS = ["http:", "https:", "mailto:", "tel:"];

export function isSafeLinkUrl(value: string): boolean {
  try {
    return SAFE_LINK_PROTOCOLS.includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

export const linkUrlSchema = z.string().max(2048).url().refine(isSafeLinkUrl, "URL non autorisée (http, https, mailto ou tel uniquement).");

/** Size limit of a block's settings (JSON): a large menu fits easily. */
export const MAX_BLOCK_METADATA_CHARS = 300_000;
