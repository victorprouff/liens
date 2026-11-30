/**
 * Links in columns: a separator can lay out the simple links that follow it
 * (until the next separator) on 2 or 3 columns. Other blocks keep the full
 * width and only interrupt the grid.
 */

export type LinkColumns = 1 | 2 | 3;

export function parseSeparatorColumns(metadata: unknown): LinkColumns {
  const c = (metadata as { columns?: unknown } | null)?.columns;
  return c === 2 || c === 3 ? c : 1;
}

export type LinkRow<T> =
  | { kind: "single"; link: T }
  | { kind: "grid"; columns: 2 | 3; links: T[] };

export function groupLinksIntoRows<T extends { type: string; metadata?: unknown }>(
  links: T[],
  isGridEligible: (link: T) => boolean,
): LinkRow<T>[] {
  const rows: LinkRow<T>[] = [];
  let columns: LinkColumns = 1;
  for (const link of links) {
    if (link.type === "separator") {
      columns = parseSeparatorColumns(link.metadata);
      rows.push({ kind: "single", link });
      continue;
    }
    if (columns > 1 && isGridEligible(link)) {
      const last = rows[rows.length - 1];
      if (last?.kind === "grid") last.links.push(link);
      else rows.push({ kind: "grid", columns: columns as 2 | 3, links: [link] });
      continue;
    }
    rows.push({ kind: "single", link });
  }
  return rows;
}
