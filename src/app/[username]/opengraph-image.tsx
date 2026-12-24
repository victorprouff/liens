import path from "path";
import { readFile } from "fs/promises";
import { ImageResponse } from "next/og";
import { db } from "@/lib/db";
import { ONLINE_ACCOUNT } from "@/lib/email-check";
import { ogColorsFor } from "@/lib/og-colors";
import { getPublicProfileUrl } from "@/lib/custom-domain";
import { cropFromUser, type AvatarCrop } from "@/lib/avatar-crop";
import { croppedAvatar } from "@/lib/avatar-image";

export const alt = "liens.app";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const UPLOAD_DIR = process.env.UPLOAD_DIR ?? path.join(process.cwd(), "uploads");

/** Uploaded avatar as a PNG data URI (the image renderer can't read WebP). */
async function avatarDataUri(avatarUrl: string | null, crop: AvatarCrop): Promise<string | null> {
  if (!avatarUrl) return null;
  try {
    let input: Buffer;
    const prefix = "/api/file/avatars/";
    if (avatarUrl.startsWith(prefix)) {
      const file = avatarUrl.slice(prefix.length).split("?")[0];
      if (!/^[\w-]+\.(webp|png|jpe?g)$/i.test(file)) return null;
      input = await readFile(path.join(UPLOAD_DIR, "avatars", file));
    } else {
      // External avatar URLs are not fetched (no request to third parties).
      return null;
    }
    const png = await (await croppedAvatar(input, crop)).resize(320, 320, { fit: "cover" }).png().toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
}

/** Link preview of a public page (WhatsApp, Instagram, iMessage, Slack…). */
export default async function Image({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const user = await db.user.findUnique({
    where: { username, ...ONLINE_ACCOUNT },
    select: {
      id: true,
      username: true,
      displayName: true,
      tagline: true,
      avatarUrl: true,
      avatarZoom: true,
      avatarPosX: true,
      avatarPosY: true,
      theme: true,
      isPremium: true,
      customBgColor: true,
      customTextColor: true,
      customButtonColor: true,
      links: {
        where: {
          enabled: true,
          type: "link",
          AND: [
            { OR: [{ startsAt: null }, { startsAt: { lte: new Date() } }] },
            { OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }] },
          ],
        },
        orderBy: { position: "asc" },
        take: 3,
        select: { title: true },
      },
    },
  });

  const c = ogColorsFor(
    user?.theme ?? "sunset",
    user ? { bgColor: user.customBgColor, textColor: user.customTextColor, buttonColor: user.customButtonColor } : null,
  );
  const name = user?.displayName || user?.username || "liens.app";
  const avatar = user ? await avatarDataUri(user.avatarUrl, cropFromUser(user)) : null;
  const pageUrl = user ? (await getPublicProfileUrl(user)).replace(/^https?:\/\//, "") : "liens.app";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          padding: "0 90px",
          gap: 70,
          background: `linear-gradient(135deg, ${c.from}, ${c.to})`,
          fontFamily: "sans-serif",
        }}
      >
        {avatar ? (
          <img src={avatar} width={300} height={300} alt="" style={{ borderRadius: 9999, objectFit: "cover" }} />
        ) : (
          <div
            style={{
              width: 300,
              height: 300,
              borderRadius: 9999,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: c.pill,
              border: `4px solid ${c.pillBorder}`,
              color: c.text,
              fontSize: 140,
              fontWeight: 700,
            }}
          >
            {name.charAt(0).toUpperCase()}
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: name.length > 22 ? 52 : 68, fontWeight: 700, color: c.text, lineHeight: 1.1 }}>
            {name.length > 40 ? `${name.slice(0, 39)}…` : name}
          </div>
          {user?.tagline && (
            <div style={{ fontSize: 30, color: c.subtext, marginTop: 14 }}>
              {user.tagline.length > 60 ? `${user.tagline.slice(0, 59)}…` : user.tagline}
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 34 }}>
            {(user?.links ?? []).map((l, i) => (
              <div
                key={i}
                style={{
                  display: "flex",
                  justifyContent: "center",
                  padding: "14px 24px",
                  borderRadius: 16,
                  background: c.pill,
                  border: `2px solid ${c.pillBorder}`,
                  color: c.text,
                  fontSize: 26,
                }}
              >
                {l.title.length > 38 ? `${l.title.slice(0, 37)}…` : l.title}
              </div>
            ))}
          </div>
          <div style={{ fontSize: 24, color: c.subtext, marginTop: 30, opacity: 0.85 }}>{pageUrl}</div>
        </div>
      </div>
    ),
    { ...size },
  );
}
