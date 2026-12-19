"use client";

import Image, { type ImageLoader } from "next/image";
import { useState } from "react";
import { imageUrl } from "@/lib/cloudinary";
import type { Memory } from "@/lib/types";

const cloudinaryLoader: ImageLoader = ({ src, width }) => imageUrl(src, width);

/**
 * A memory photo. Cloudinary media goes through Cloudinary's own resizing (f_auto, q_auto);
 * bundled seed photos go through next/image. If an image fails, a quiet placeholder takes its
 * place: memories must never look broken (BRIEF.md §2.4).
 */
export function MemoryImage({ memory, sizes, priority }: { memory: Memory; sizes: string; priority?: boolean }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={memory.caption || "A memory"}
        className="grid size-full place-items-center bg-umber text-sand/70"
      >
        <span className="font-serif text-lg italic">Still developing</span>
      </div>
    );
  }

  const alt = memory.caption || "A family memory";
  const common = {
    width: memory.width,
    height: memory.height,
    sizes,
    priority,
    onError: () => setFailed(true),
    className: "size-full object-cover",
  };

  return memory.publicId ? (
    <Image {...common} alt={alt} src={memory.publicId} loader={cloudinaryLoader} />
  ) : (
    <Image {...common} alt={alt} src={memory.src} quality={80} />
  );
}
