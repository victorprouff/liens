/**
 * Rights of an API key. Every key can read the page; writing is limited to
 * the parts ticked when the key was created. "*" = full access (keys created
 * before rights existed, or "everything" ticked).
 */

export const API_SCOPES = ["profile", "hours", "events", "menu", "links", "blocks"] as const;
export type ApiScope = (typeof API_SCOPES)[number];
export const FULL_ACCESS = "*";

/** Write right needed to change a block of this type. */
export function scopeForBlockType(type: string): ApiScope {
  switch (type) {
    case "hours": return "hours";
    case "events": return "events";
    case "menu": return "menu";
    case "link": return "links";
    default: return "blocks";
  }
}

export function hasScope(scopes: string[], scope: ApiScope): boolean {
  return scopes.includes(FULL_ACCESS) || scopes.includes(scope);
}

/** Cleans the rights ticked in the form: known values only, all ticked = "*". */
export function normalizeScopes(input: string[]): string[] {
  const picked = API_SCOPES.filter((s) => input.includes(s));
  return picked.length === API_SCOPES.length ? [FULL_ACCESS] : picked;
}
