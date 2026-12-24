/**
 * Accounts created before the guided start (app/(start)) were given five
 * example blocks. Those still untouched are never shown to visitors, and the
 * owner can remove them in one click from the Links page.
 */

interface Block {
  type: string;
  url?: string | null;
  title?: string | null;
  metadata?: unknown;
  isExample?: boolean;
}

const EXAMPLE_INSTAGRAM = "https://instagram.com/username";
const EMPTY_EXAMPLE_TITLES = new Set(["Mon site web", "Me contacter"]);

/**
 * A block created at sign-up and never filled in. The old "Ignore" button
 * cleared the isExample flag without removing anything, so the content is
 * checked too. (Default opening hours are the exception: without the flag,
 * nothing tells them apart from a business really open 9 to 6.)
 */
export function isExampleBlock(block: Block): boolean {
  if (block.isExample) return true;
  if (block.type === "link") {
    return block.url === EXAMPLE_INSTAGRAM || (!block.url && EMPTY_EXAMPLE_TITLES.has(block.title ?? ""));
  }
  if (block.type === "address") {
    const a = (block.metadata as { address?: { line1?: unknown; postalCode?: unknown } } | null)?.address;
    return a?.line1 === "12 rue de la Paix" && a?.postalCode === "75001";
  }
  return false;
}

/** Examples, and link buttons that lead nowhere. */
export function isHiddenFromVisitors(block: Block): boolean {
  return isExampleBlock(block) || (block.type === "link" && !block.url);
}
