/**
 * Checks that a file really is a PDF, whatever type the browser claimed:
 * it must start with the "%PDF-1.x" / "%PDF-2.x" header and end with the
 * "%%EOF" marker (in the last 1 KB, as PDF writers may add trailing bytes).
 */
export function looksLikePdf(buf: Buffer): boolean {
  if (buf.length < 16) return false;
  if (!/^%PDF-[12]\.\d/.test(buf.subarray(0, 8).toString("latin1"))) return false;
  return buf.subarray(Math.max(0, buf.length - 1024)).toString("latin1").includes("%%EOF");
}
