/**
 * Where to go after signing in (`?next=`): only a page of this site.
 *
 * Checking the first characters is not enough: browsers drop tabs and line
 * breaks from URLs and read "\" as "/", so a value that starts with a single
 * "/" can still lead to another site. The value is therefore resolved like a
 * browser would, and kept only if it stays on the same origin.
 */
export function safeNext(next: string | null | undefined): string | null {
  if (!next || next.length > 2048 || !next.startsWith("/")) return null;
  // Control characters (tab, line break…) have no place in a path.
  if (/[\u0000-\u001f\u007f\\]/.test(next)) return null;
  const base = "http://local.invalid";
  let url: URL;
  try {
    url = new URL(next, base);
  } catch {
    return null;
  }
  if (url.origin !== base) return null;
  return `${url.pathname}${url.search}${url.hash}`;
}
