/** True when the link opens a PDF file (e.g. a document imported from Linktree). */
export function isPdfUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try { return new URL(url).pathname.toLowerCase().endsWith(".pdf"); } catch { return false; }
}

/**
 * Thumbnail for PDF links that have no image of their own: a document page
 * with a red "PDF" label on a light tile, readable on any button colour.
 */
export function PdfIcon({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 44 44" aria-hidden>
      <rect x="0.5" y="0.5" width="43" height="43" rx="8" fill="#fff" fillOpacity="0.95" stroke="#e5e7eb" />
      <path d="M13 8h12l7 7v19a2 2 0 0 1-2 2H13a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2Z" fill="#fff" stroke="#d1d5db" />
      <path d="M25 8v5a2 2 0 0 0 2 2h5" fill="#f3f4f6" stroke="#d1d5db" />
      <rect x="14" y="17" width="12" height="1.6" rx="0.8" fill="#d1d5db" />
      <rect x="14" y="20.5" width="15" height="1.6" rx="0.8" fill="#d1d5db" />
      <rect x="14" y="24" width="10" height="1.6" rx="0.8" fill="#d1d5db" />
      <rect x="8" y="27" width="19" height="9" rx="2" fill="#e5322d" />
      <text x="17.5" y="33.6" textAnchor="middle" fontSize="6.5" fontWeight="800" fill="#fff" fontFamily="system-ui, sans-serif" letterSpacing="0.3">PDF</text>
    </svg>
  );
}
