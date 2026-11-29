import { revalidateProfileOf } from "@/lib/public-profile";
import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";
import { writeFile, mkdir, unlink } from "fs/promises";
import path from "path";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import sharp from "sharp";
import { revalidatePath } from "next/cache";

const UPLOAD_DIR = process.env.UPLOAD_DIR ?? path.join(process.cwd(), "uploads");
const MAX_INPUT_MB = 10;

const ACCEPTED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/svg+xml"]);
const ALL_EXTENSIONS = ["jpg", "png", "webp", "gif", "svg"];

export async function POST(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rl = rateLimit(`avatar:${session.user.id}`, 10, 60_000);
  if (!rl.allowed) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

  const formData = await req.formData();
  const file = formData.get("file") as File | null;

  if (!file) return NextResponse.json({ error: "Aucun fichier reçu." }, { status: 400 });

  if (!ACCEPTED_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: "Format non supporté. JPG, PNG, WebP, GIF ou SVG uniquement." },
      { status: 400 }
    );
  }

  if (file.size > MAX_INPUT_MB * 1024 * 1024) {
    return NextResponse.json(
      { error: `Fichier trop lourd (max ${MAX_INPUT_MB} Mo).` },
      { status: 400 }
    );
  }

  const avatarsDir = path.join(UPLOAD_DIR, "avatars");
  await mkdir(avatarsDir, { recursive: true });

  // Remove all previous avatar files for this user
  for (const ext of ALL_EXTENSIONS) {
    await unlink(path.join(avatarsDir, `${session.user.id}.${ext}`)).catch(() => {});
  }

  let filename: string;
  let buffer: Buffer;

  if (file.type === "image/svg+xml") {
    filename = `${session.user.id}.svg`;
    buffer = Buffer.from(await file.arrayBuffer());
  } else {
    filename = `${session.user.id}.webp`;
    buffer = await sharp(Buffer.from(await file.arrayBuffer()))
      .resize(512, 512, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer();
  }

  await writeFile(path.join(avatarsDir, filename), buffer);

  const url = `/api/file/avatars/${filename}?t=${Date.now()}`;
  await db.user.update({ where: { id: session.user.id }, data: { avatarUrl: url, avatarZoom: 1, avatarPosX: 50, avatarPosY: 50 } });

  revalidatePath("/dashboard", "layout");
  await revalidateProfileOf(session.user.id);

  return NextResponse.json({ url });
}
