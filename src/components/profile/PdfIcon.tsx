/** True when the link opens a PDF file (e.g. a document imported from Linktree). */
export function isPdfUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try { return new URL(url).pathname.toLowerCase().endsWith(".pdf"); } catch { return false; }
}

/** Document pictogram shown on PDF links instead of the host's favicon. Uses the button's text colour. */
export function PdfIcon({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden>
      <path d="M6 2.75h8.25L19.25 7.75V20a1.25 1.25 0 0 1-1.25 1.25H6A1.25 1.25 0 0 1 4.75 20V4A1.25 1.25 0 0 1 6 2.75Z" />
      <path d="M14 2.75V8h5.25" />
      <text x="12" y="17.8" textAnchor="middle" fontSize="6.2" fontWeight="700" fill="currentColor" stroke="none" fontFamily="system-ui, sans-serif">PDF</text>
    </svg>
  );
}
