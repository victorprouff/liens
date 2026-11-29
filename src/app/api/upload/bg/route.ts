import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { getPremiumStatus } from "@/lib/premium";
import { rateLimit } from "@/lib/rate-limit";
import sharp from "sharp";

const UPLOAD_DIR = process.env.UPLOAD_DIR ?? path.join(process.cwd(), "uploads");
const MAX_INPUT_MB = 15;

const ACCEPTED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

export async function POST(req: Request) {
  const formData = await req.formData();
  const file = formData.get("file") as File | null;

  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const premium = await getPremiumStatus(session.user.id);
  if (!premium) return NextResponse.json({ error: "Fonctionnalité réservée aux comptes Premium." }, { status: 403 });

  const rl = rateLimit(`bg:${session.user.id}`, 10, 60_000);
  if (!rl.allowed) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  if (!file) return NextResponse.json({ error: "Aucun fichier reçu." }, { status: 400 });

  if (!ACCEPTED_TYPES.has(file.type)) {
    return NextResponse.json({ error: "Format non supporté. JPG, PNG, WebP ou GIF uniquement." }, { status: 400 });
  }

  if (file.size > MAX_INPUT_MB * 1024 * 1024) {
    return NextResponse.json({ error: `Fichier trop lourd (max ${MAX_INPUT_MB} Mo).` }, { status: 400 });
  }

  const compressed = await sharp(Buffer.from(await file.arrayBuffer()))
    .resize(1920, undefined, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();

  const bgDir = path.join(UPLOAD_DIR, "bg");
  await mkdir(bgDir, { recursive: true });

  const filename = `${session.user.id}.webp`;
  await writeFile(path.join(bgDir, filename), compressed);

  // Versioned URL: the file is served with a 1-year immutable cache, so a new
  // background needs a new address or returning visitors keep the old one.
  return NextResponse.json({ url: `/api/file/bg/${filename}?t=${Date.now()}` });
}
