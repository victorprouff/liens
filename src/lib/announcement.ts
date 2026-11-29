/** "Announcement" block (Premium): a highlighted message, optionally scheduled. */

export type AnnouncementTone = "theme" | "alert";

export interface AnnouncementData {
  message: string;
  tone: AnnouncementTone;
}

export function parseAnnouncementData(metadata: unknown): AnnouncementData {
  const m = metadata as { message?: unknown; tone?: unknown } | null;
  return {
    message: typeof m?.message === "string" ? m.message.slice(0, 280) : "",
    tone: m?.tone === "alert" ? "alert" : "theme",
  };
}

/** Megaphone icon (stroke). */
export const ANNOUNCEMENT_ICON_PATH = "M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13";
