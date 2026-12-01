/**
 * "Featured" link: a link button drawn with the theme's colours inverted
 * (solid background, contrasting text) and a light shadow, to put one or two
 * calls to action forward (book an audit, order…). Stored in Link.metadata.featured.
 */

export const MAX_FEATURED_LINKS = 2;

export function isFeaturedLink(link: { type?: string | null; metadata?: unknown }): boolean {
  if ((link.type ?? "link") !== "link") return false;
  return (link.metadata as { featured?: unknown } | null)?.featured === true;
}

/** Prisma filter: the owner's other featured links (for the limit check). */
export function featuredLinksWhere(userId: string, exceptId?: string) {
  return {
    userId,
    type: "link",
    metadata: { path: ["featured"], equals: true },
    ...(exceptId ? { id: { not: exceptId } } : {}),
  };
}
