import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";
import { writeFile, mkdir, unlink } from "fs/promises";
import path from "path";
import { db } from "@/lib/db";
import { getPremiumStatus } from "@/lib/premium";
import { rateLimit } from "@/lib/rate-limit";
import sharp from "sharp";

const UPLOAD_DIR = process.env.UPLOAD_DIR ?? path.join(process.cwd(), "uploads");
const MAX_IMAGE_MB = 10;
const MAX_PDF_MB = 15;

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const ALL_EXTENSIONS = ["jpg", "png", "webp", "gif", "pdf"];

export async function POST(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const premium = await getPremiumStatus(session.user.id);
  if (!premium)
    return NextResponse.json(
      { error: "Fonctionnalité réservée aux comptes Premium." },
      { status: 403 }
    );

  const rl = rateLimit(`media:${session.user.id}`, 20, 60_000);
  if (!rl.allowed) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

  const formData = await req.formData();
  const file = formData.get("file") as File | null;
  const linkId = formData.get("linkId") as string | null;

  if (!file) return NextResponse.json({ error: "Aucun fichier reçu." }, { status: 400 });
  if (!linkId) return NextResponse.json({ error: "linkId manquant." }, { status: 400 });

  const link = await db.link.findFirst({ where: { id: linkId, userId: session.user.id } });
  if (!link) return NextResponse.json({ error: "Lien introuvable." }, { status: 404 });

  const isPdf = file.type === "application/pdf";
  const isImage = IMAGE_TYPES.has(file.type);

  if (!isPdf && !isImage)
    return NextResponse.json(
      { error: "Format non supporté. JPG, PNG, WebP, GIF ou PDF uniquement." },
      { status: 400 }
    );

  const maxMB = isPdf ? MAX_PDF_MB : MAX_IMAGE_MB;
  if (file.size > maxMB * 1024 * 1024)
    return NextResponse.json(
      { error: `Fichier trop lourd (max ${maxMB} Mo).` },
      { status: 400 }
    );

  const mediaDir = path.join(UPLOAD_DIR, "media");
  await mkdir(mediaDir, { recursive: true });

  for (const ext of ALL_EXTENSIONS) {
    await unlink(path.join(mediaDir, `${linkId}.${ext}`)).catch(() => {});
  }

  let filename: string;
  let buffer: Buffer;
  const fileType: "image" | "pdf" = isPdf ? "pdf" : "image";

  if (isPdf) {
    filename = `${linkId}.pdf`;
    buffer = Buffer.from(await file.arrayBuffer());
  } else {
    filename = `${linkId}.webp`;
    buffer = await sharp(Buffer.from(await file.arrayBuffer()))
      .webp({ quality: 85 })
      .toBuffer();
  }

  await writeFile(path.join(mediaDir, filename), buffer);

  const fileUrl = `/api/file/media/${filename}?t=${Date.now()}`;
  return NextResponse.json({ fileUrl, fileType });
}
