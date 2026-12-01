import sharp from "sharp";
import { avatarCropRect, isDefaultCrop, type AvatarCrop } from "./avatar-crop";

/** Applies the stored framing to an uploaded avatar, as a square sharp pipeline (server only). */
export async function croppedAvatar(input: Buffer, crop: AvatarCrop): Promise<ReturnType<typeof sharp>> {
  const img = sharp(input);
  if (isDefaultCrop(crop)) return img;
  const { width, height } = await img.metadata();
  if (!width || !height) return img;
  const r = avatarCropRect(width, height, crop);
  return sharp(input).extract({ left: r.left, top: r.top, width: r.size, height: r.size });
}
