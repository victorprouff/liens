/** "Text" block (free): a free text in Markdown, anywhere on the page. */

export const TEXT_BLOCK_MAX = 2000;

export function parseTextBlockContent(metadata: unknown): string {
  const c = (metadata as { content?: unknown } | null)?.content;
  return typeof c === "string" ? c.slice(0, TEXT_BLOCK_MAX) : "";
}

/** Paragraph icon (stroke). */
export const TEXT_BLOCK_ICON_PATH = "M4 6h16M4 10h16M4 14h10M4 18h12";
