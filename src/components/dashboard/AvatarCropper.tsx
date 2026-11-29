"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Avatar } from "@/components/profile/Avatar";
import { DEFAULT_AVATAR_CROP, MAX_AVATAR_ZOOM, isDefaultCrop, normalizeAvatarCrop, type AvatarCrop } from "@/lib/avatar-crop";

interface Props {
  src: string;
  crop: AvatarCrop;
  onChange: (crop: AvatarCrop) => void;
}

const FRAME = 144;

/**
 * Frames the profile photo without touching the file: drag the photo (or use
 * the arrow keys) to move it, the slider to zoom.
 */
export function AvatarCropper({ src, crop, onChange }: Props) {
  const t = useTranslations("appearance.profile.crop");
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const drag = useRef<{ id: number; x: number; y: number; start: AvatarCrop } | null>(null);

  /** Percent of the focal point moved by one pixel of drag, per axis. */
  function percentPerPixel(c: AvatarCrop) {
    const w = natural?.w ?? 1;
    const h = natural?.h ?? 1;
    const visible = Math.min(w, h) / c.zoom; // source pixels shown across the frame
    const per = (free: number) => (free > 0.5 ? (visible / FRAME / free) * 100 : 0);
    return { x: per(w - visible), y: per(h - visible) };
  }

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, start: crop };
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const k = percentPerPixel(d.start);
    // Dragging the photo right shows more of its left side.
    onChange(normalizeAvatarCrop({
      zoom: d.start.zoom,
      x: d.start.x - (e.clientX - d.x) * k.x,
      y: d.start.y - (e.clientY - d.y) * k.y,
    }));
  }

  function onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (drag.current?.id === e.pointerId) drag.current = null;
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const step = e.shiftKey ? 10 : 2;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step],
    };
    const m = moves[e.key];
    if (!m) return;
    e.preventDefault();
    onChange(normalizeAvatarCrop({ ...crop, x: crop.x + m[0], y: crop.y + m[1] }));
  }

  return (
    <div className="mt-3 flex items-center gap-4">
      <div
        role="application"
        tabIndex={0}
        aria-label={t("frameLabel")}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        className="relative shrink-0 rounded-full cursor-grab active:cursor-grabbing touch-none select-none ring-2 ring-gray-200 dark:ring-gray-700 focus:outline-none focus-visible:ring-gray-900 dark:focus-visible:ring-gray-100"
        style={{ width: FRAME, height: FRAME }}
      >
        <Avatar src={src} alt="" size={FRAME} crop={crop} />
        {/* Hidden copy to read the photo's real size (needed to convert a drag into %). */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt=""
          aria-hidden
          className="hidden"
          onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth || 1, h: e.currentTarget.naturalHeight || 1 })}
        />
      </div>
      <div className="flex-1 min-w-0 space-y-2">
        <p className="text-xs text-gray-500 dark:text-gray-500">{t("hint")}</p>
        <label className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-500">
          <span className="shrink-0">{t("zoom")}</span>
          <input
            type="range"
            min={1}
            max={MAX_AVATAR_ZOOM}
            step={0.05}
            value={crop.zoom}
            onChange={(e) => onChange(normalizeAvatarCrop({ ...crop, zoom: Number(e.target.value) }))}
            className="flex-1 min-w-0 accent-gray-900 dark:accent-gray-100"
          />
          <span className="tabular-nums w-10 text-right">×{crop.zoom.toFixed(1)}</span>
        </label>
        {!isDefaultCrop(crop) && (
          <button
            type="button"
            onClick={() => onChange(DEFAULT_AVATAR_CROP)}
            className="text-xs text-gray-400 dark:text-gray-600 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
          >
            ↺ {t("reset")}
          </button>
        )}
      </div>
    </div>
  );
}
