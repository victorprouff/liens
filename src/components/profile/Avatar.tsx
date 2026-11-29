import Image from "next/image";
import { avatarImageStyle, DEFAULT_AVATAR_CROP, type AvatarCrop } from "@/lib/avatar-crop";

interface Props {
  src: string;
  alt: string;
  /** Diameter in pixels. */
  size: number;
  crop?: AvatarCrop;
  className?: string;
  onError?: () => void;
}

/** Round profile photo with its non-destructive framing (zoom + focal point). */
export function Avatar({ src, alt, size, crop = DEFAULT_AVATAR_CROP, className = "", onError }: Props) {
  // Uploaded files and SVGs are served as-is; external photos go through next/image.
  const plain = src.startsWith("/api/") || src.endsWith(".svg") || src.startsWith("blob:") || src.startsWith("data:");
  return (
    <div className={`relative rounded-full overflow-hidden shrink-0 ${className}`} style={{ width: size, height: size }}>
      {plain ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} draggable={false} style={avatarImageStyle(crop)} onError={onError} />
      ) : (
        <Image src={src} alt={alt} width={Math.round(size * 2)} height={Math.round(size * 2)} draggable={false} style={avatarImageStyle(crop)} onError={onError} />
      )}
    </div>
  );
}
