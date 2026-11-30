/** "Contact form" block (Premium): visitors leave a message to the page owner. */

export interface ContactFormData {
  /** Short text above the form. */
  intro: string;
  /** Ask for a phone number (optional field). */
  askPhone: boolean;
  /** Email the owner on each new message. */
  notify: boolean;
}

export const CONTACT_FORM_LIMITS = { intro: 200, name: 100, email: 200, phone: 30, message: 2000 } as const;

export function parseContactFormData(metadata: unknown): ContactFormData {
  const m = metadata as { intro?: unknown; askPhone?: unknown; notify?: unknown } | null;
  return {
    intro: typeof m?.intro === "string" ? m.intro.trim().slice(0, CONTACT_FORM_LIMITS.intro) : "",
    askPhone: m?.askPhone === true,
    notify: m?.notify !== false,
  };
}

export const DEFAULT_CONTACT_FORM: ContactFormData = { intro: "", askPhone: false, notify: true };

/** Envelope icon (stroke). */
export const CONTACT_FORM_ICON_PATH = "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM22 6l-10 7L2 6";
