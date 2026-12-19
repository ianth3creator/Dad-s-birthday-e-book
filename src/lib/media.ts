import { imageUrl, videoPosterUrl, videoUrl } from "@/lib/cloudinary";
import type { Memory } from "@/lib/types";

/**
 * Image URLs for a memory at a given width. Cloudinary media is resized by Cloudinary (f_auto,q_auto);
 * the bundled seed photos go through Next's image optimizer (widths must be in its allowed list:
 * 32…384 and 640…3840).
 */
export function memoryImageUrl(m: Memory, width: 96 | 384 | 828 | 1080 | 1920) {
  if (m.publicId) return m.type === "video" ? videoPosterUrl(m.publicId, width) : imageUrl(m.publicId, width);
  if (!m.src) return "";
  return `/_next/image?url=${encodeURIComponent(m.src)}&w=${width}&q=75`;
}

export function memoryVideoUrl(m: Memory, width = 720) {
  return m.type === "video" && m.publicId ? videoUrl(m.publicId, width) : "";
}
