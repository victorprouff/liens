import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";
import { writeFile, mkdir, unlink } from "fs/promises";
import path from "path";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";

const UPLOAD_DIR = process.env.UPLOAD_DIR ?? path.join(process.cwd(), "uploads");
const MAX_MB = Number(process.env.AVATAR_MAX_SIZE_MB ?? 2);

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/svg+xml": "svg",
};

export async function POST(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // 10 uploads per user per minute
  const rl = rateLimit(`avatar:${session.user.id}`, 10, 60_000);
  if (!rl.allowed) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

  const formData = await req.formData();
  const file = formData.get("file") as File | null;

  if (!file) return NextResponse.json({ error: "Aucun fichier reçu." }, { status: 400 });

  const ext = MIME_TO_EXT[file.type];
  if (!ext) {
    return NextResponse.json(
      { error: "Format non supporté. JPG, PNG, WebP, GIF ou SVG uniquement." },
      { status: 400 }
    );
  }

  if (file.size > MAX_MB * 1024 * 1024) {
    return NextResponse.json(
      { error: `Fichier trop lourd (max ${MAX_MB} Mo).` },
      { status: 400 }
    );
  }

  const avatarsDir = path.join(UPLOAD_DIR, "avatars");
  await mkdir(avatarsDir, { recursive: true });

  // Remove previous avatar (any extension)
  for (const e of Object.values(MIME_TO_EXT)) {
    await unlink(path.join(avatarsDir, `${session.user.id}.${e}`)).catch(() => {});
  }

  const filename = `${session.user.id}.${ext}`;
  await writeFile(path.join(avatarsDir, filename), Buffer.from(await file.arrayBuffer()));

  const url = `/api/file/avatars/${filename}`;

  await db.user.update({
    where: { id: session.user.id },
    data: { avatarUrl: url },
  });

  return NextResponse.json({ url });
}
