/**
 * Cloudinary delivery URLs. Safe on server and client (uses only the public cloud name).
 * Folder layout (BRIEF.md §8): dad-birthday/{seed,memories,golf-frames}.
 */

export const CLOUD_NAME = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME ?? "";
export const cloudinaryConfigured = Boolean(CLOUD_NAME);

export const FOLDER = {
  seed: "dad-birthday/seed",
  memories: "dad-birthday/memories",
  golfFrames: "dad-birthday/golf-frames",
} as const;

/** Auto format + quality, resized to `width`. */
export function imageUrl(publicId: string, width: number) {
  return `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/f_auto,q_auto,c_limit,w_${width}/${publicId}`;
}

/** First frame of a video as a web image (used as poster and placeholder texture). */
export function videoPosterUrl(publicId: string, width: number) {
  return `https://res.cloudinary.com/${CLOUD_NAME}/video/upload/so_0,f_auto,q_auto,c_limit,w_${width}/${publicId}.jpg`;
}

export function videoUrl(publicId: string, width: number) {
  return `https://res.cloudinary.com/${CLOUD_NAME}/video/upload/f_auto:video,q_auto,c_limit,w_${width}/${publicId}`;
}

export const IMAGE_WIDTHS = [480, 720, 1080, 1440] as const;

export function imageSrcSet(publicId: string) {
  return IMAGE_WIDTHS.map((w) => `${imageUrl(publicId, w)} ${w}w`).join(", ");
}
