import path from "path";
import { readdir, rm, unlink } from "fs/promises";
import { parseMenuData, menuPhotoFiles } from "@/lib/menu";

const UPLOAD_DIR = process.env.UPLOAD_DIR ?? path.join(process.cwd(), "uploads");

export function menuPhotoDir(linkId: string): string {
  return path.join(UPLOAD_DIR, "menu", path.basename(linkId));
}

/** Deletes the photos of a menu block that its saved data no longer uses. */
export async function pruneMenuPhotos(linkId: string, metadata: unknown): Promise<void> {
  const keep = menuPhotoFiles(parseMenuData(metadata));
  const dir = menuPhotoDir(linkId);
  const files = await readdir(dir).catch(() => [] as string[]);
  await Promise.all(files.filter((f) => !keep.has(f)).map((f) => unlink(path.join(dir, f)).catch(() => {})));
}

/** Deletes every photo of a menu block (block deleted). */
export async function removeMenuPhotos(linkId: string): Promise<void> {
  await rm(menuPhotoDir(linkId), { recursive: true, force: true }).catch(() => {});
}
