import path from "path";
import { readFile } from "fs/promises";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { awaitsEmailCheck } from "@/lib/email-check";
import { parseAddressData } from "@/lib/address";
import { buildVCard, parseContactData } from "@/lib/contact";
import { getPublicProfileUrl } from "@/lib/custom-domain";
import { cropFromUser, type AvatarCrop } from "@/lib/avatar-crop";
import { croppedAvatar } from "@/lib/avatar-image";

const UPLOAD_DIR = process.env.UPLOAD_DIR ?? path.join(process.cwd(), "uploads");

/** The uploaded avatar as a small JPEG (phones don't read WebP in contacts). */
async function avatarJpeg(avatarUrl: string | null, crop: AvatarCrop): Promise<string | null> {
  const prefix = "/api/file/avatars/";
  if (!avatarUrl?.startsWith(prefix)) return null;
  const file = avatarUrl.slice(prefix.length).split("?")[0];
  if (!/^[\w-]+\.(webp|png|jpe?g)$/i.test(file)) return null;
  try {
    const input = await readFile(path.join(UPLOAD_DIR, "avatars", file));
    const jpeg = await (await croppedAvatar(input, crop)).resize(256, 256, { fit: "cover" }).jpeg({ quality: 80 }).toBuffer();
    return jpeg.toString("base64");
  } catch {
    return null;
  }
}

/** Downloads the contact card (.vcf) of a "Save contact" block. */
export async function GET(_req: Request, { params }: { params: Promise<{ linkId: string }> }) {
  const { linkId } = await params;
  const link = await db.link.findUnique({
    where: { id: linkId },
    select: {
      type: true,
      userId: true,
      enabled: true,
      metadata: true,
      user: {
        select: {
          username: true,
          displayName: true,
          tagline: true,
          avatarUrl: true,
          avatarZoom: true,
          avatarPosX: true,
          avatarPosY: true,
          isActive: true,
          emailVerified: true,
          emailCheckRequired: true,
          links: { where: { type: "address", enabled: true }, orderBy: { position: "asc" }, take: 1, select: { metadata: true } },
        },
      },
    },
  });
  if (!link || link.type !== "contact" || !link.enabled || !link.user.isActive || awaitsEmailCheck(link.user)) {
    return new NextResponse(null, { status: 404 });
  }

  const { user } = link;
  const addressLink = user.links[0];
  const vcard = buildVCard({
    contact: parseContactData(link.metadata),
    fallbackName: user.displayName || user.username,
    profileUrl: await getPublicProfileUrl({ id: link.userId, username: user.username }),
    address: addressLink ? parseAddressData(addressLink.metadata) : null,
    note: user.tagline,
    photoJpegBase64: await avatarJpeg(user.avatarUrl, cropFromUser(user)),
  });

  return new NextResponse(vcard, {
    headers: {
      "Content-Type": "text/vcard; charset=utf-8",
      "Content-Disposition": `attachment; filename="${user.username}.vcf"`,
      "Cache-Control": "no-store",
    },
  });
}
