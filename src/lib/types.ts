/** What the page renders: a memory with its media resolved to URLs. */
export type Memory = {
  id: string;
  type: "image" | "video";
  caption: string;
  from?: string;
  year?: number;
  width: number;
  height: number;
  /** Cloudinary public id, or null for the bundled seed photos. */
  publicId: string | null;
  /** Fallback/local image URL (seed photos, or a poster for videos). */
  src: string;
};
