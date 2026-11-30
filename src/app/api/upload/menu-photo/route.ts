import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";
import { writeFile, mkdir, readdir } from "fs/promises";
import { randomBytes } from "crypto";
import path from "path";
import { db } from "@/lib/db";
import { getPremiumStatus } from "@/lib/premium";
import { rateLimit } from "@/lib/rate-limit";
import { menuPhotoDir } from "@/lib/menu-photos";
import sharp from "sharp";

const MAX_MB = 10;
/** Safety net: at most one photo per line, plus some unsaved uploads. */
const MAX_FILES = 300;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/heic", "image/heif"]);

/**
 * Photo of a menu line (Premium). Stored as uploads/menu/<linkId>/<random>.webp:
 * a new name on each upload, so the file can be cached forever. Files no
 * longer referenced are deleted when the menu is saved (PATCH /api/links/[id]).
 */
export async function POST(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!(await getPremiumStatus(session.user.id)))
    return NextResponse.json({ error: "Premium required" }, { status: 403 });

  const rl = rateLimit(`menu-photo:${session.user.id}`, 30, 60_000);
  if (!rl.allowed) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

  const formData = await req.formData();
  const file = formData.get("file") as File | null;
  const linkId = formData.get("linkId") as string | null;
  if (!file || !linkId) return NextResponse.json({ error: "Missing file or linkId" }, { status: 400 });

  const link = await db.link.findFirst({ where: { id: linkId, userId: session.user.id, type: "menu" }, select: { id: true } });
  if (!link) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (!IMAGE_TYPES.has(file.type)) return NextResponse.json({ error: "format" }, { status: 400 });
  if (file.size > MAX_MB * 1024 * 1024) return NextResponse.json({ error: "size" }, { status: 400 });

  const dir = menuPhotoDir(link.id);
  await mkdir(dir, { recursive: true });
  if ((await readdir(dir)).length >= MAX_FILES) return NextResponse.json({ error: "Too many photos" }, { status: 400 });

  let buffer: Buffer;
  try {
    buffer = await sharp(Buffer.from(await file.arrayBuffer()))
      .rotate()
      .resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
  } catch {
    return NextResponse.json({ error: "format" }, { status: 400 });
  }

  const filename = `${randomBytes(9).toString("base64url")}.webp`;
  await writeFile(path.join(dir, filename), buffer);
  return NextResponse.json({ url: `/api/file/menu/${link.id}/${filename}` });
}
