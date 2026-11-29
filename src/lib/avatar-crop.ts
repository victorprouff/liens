import type { CSSProperties } from "react";

/**
 * Non-destructive framing of the profile photo: the uploaded file is never
 * changed, only these values are stored and applied when it is displayed.
 * zoom: 1 (whole photo, cropped to a circle) to MAX_AVATAR_ZOOM.
 * x / y: focal point in percent (0 = left/top, 50 = centre, 100 = right/bottom).
 */
export interface AvatarCrop {
  zoom: number;
  x: number;
  y: number;
}

export const MAX_AVATAR_ZOOM = 3;
export const DEFAULT_AVATAR_CROP: AvatarCrop = { zoom: 1, x: 50, y: 50 };

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const num = (v: unknown, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);

export function normalizeAvatarCrop(c: { zoom?: unknown; x?: unknown; y?: unknown } | null | undefined): AvatarCrop {
  return {
    zoom: clamp(num(c?.zoom, 1), 1, MAX_AVATAR_ZOOM),
    x: clamp(num(c?.x, 50), 0, 100),
    y: clamp(num(c?.y, 50), 0, 100),
  };
}

/** Crop stored on the user row (avatarZoom / avatarPosX / avatarPosY). */
export function cropFromUser(u: { avatarZoom?: number | null; avatarPosX?: number | null; avatarPosY?: number | null }): AvatarCrop {
  return normalizeAvatarCrop({ zoom: u.avatarZoom, x: u.avatarPosX, y: u.avatarPosY });
}

export function isDefaultCrop(c: AvatarCrop): boolean {
  return c.zoom === 1 && c.x === 50 && c.y === 50;
}

/**
 * Style for an <img> that fills a square, round frame (the frame needs
 * overflow: hidden). object-position picks the visible window, and the
 * zoom scales around the same focal point, so the point stays in place.
 */
export function avatarImageStyle(c: AvatarCrop): CSSProperties {
  const pos = `${c.x}% ${c.y}%`;
  return {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    objectPosition: pos,
    ...(c.zoom > 1 ? { transform: `scale(${c.zoom})`, transformOrigin: pos } : {}),
  };
}

/**
 * The square of the source image (in pixels) that the style above shows,
 * for server-side renders (share image, vCard photo).
 */
export function avatarCropRect(width: number, height: number, c: AvatarCrop) {
  const side = Math.max(1, Math.floor(Math.min(width, height) / c.zoom));
  return {
    left: Math.round(((width - side) * c.x) / 100),
    top: Math.round(((height - side) * c.y) / 100),
    size: side,
  };
}
