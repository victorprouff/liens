import { NextResponse } from "next/server";
import path from "path";
import { readFile } from "fs/promises";

const UPLOAD_DIR = process.env.UPLOAD_DIR ?? path.join(process.cwd(), "uploads");

const EXT_TO_MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  svg: "image/svg+xml",
  pdf: "application/pdf",
};

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path: segments } = await params;

  // Prevent path traversal
  if (segments.some((s) => s.includes(".."))) {
    return new NextResponse(null, { status: 404 });
  }

  const filePath = path.join(UPLOAD_DIR, ...segments);

  try {
    const data = await readFile(filePath);
    const ext = path.extname(filePath).slice(1).toLowerCase();
    const contentType = EXT_TO_MIME[ext] ?? "application/octet-stream";

    const isPdf = contentType === "application/pdf";
    const headers: Record<string, string> = {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      ...(isPdf
        ? { "Content-Disposition": "inline" }
        : {
            "Content-Security-Policy":
              "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox",
          }),
    };

    return new NextResponse(data, { headers });
  } catch {
    return new NextResponse(null, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
