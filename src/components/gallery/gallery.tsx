import { GALLERY_HEADING } from "@/lib/content";
import type { Memory } from "@/lib/types";
import { MemoryImage } from "./memory-image";
import s from "./gallery.module.css";

function shape(m: Memory) {
  const r = m.height / m.width;
  if (r > 1.2) return s.portrait;
  if (r < 0.85) return s.landscape;
  return s.square;
}

/** Memories in wall order, alternating walls, each in its own pool of light. */
export function Gallery({ memories, id, onOpen }: { memories: Memory[]; id: string; onOpen?: (i: number) => void }) {
  return (
    <section className={s.section} aria-labelledby={id}>
      <h2 id={id} tabIndex={-1} className={s.heading}>
        {GALLERY_HEADING}
      </h2>

      {memories.length === 0 ? (
        <p className={s.empty}>No memories on the walls yet.</p>
      ) : (
        <ol className={s.wall}>
          {memories.map((m, i) => (
            <li
              key={m.id}
              className={`${s.memory} ${shape(m)}`}
              style={{ "--ratio": `${m.width} / ${m.height}` } as React.CSSProperties}
            >
              <figure className="m-0">
                {onOpen ? (
                  <button
                    type="button"
                    className={`${s.media} ${s.open}`}
                    onClick={() => onOpen(i)}
                    aria-label={`Open memory: ${m.caption || "untitled"}`}
                  >
                    <MemoryImage memory={m} priority={i === 0} sizes="(min-width: 48rem) 40vw, 90vw" />
                  </button>
                ) : (
                  <div className={s.media}>
                    <MemoryImage memory={m} priority={i === 0} sizes="(min-width: 48rem) 40vw, 90vw" />
                  </div>
                )}
                {(m.caption || m.from || m.year) && (
                  <figcaption className={s.plaque}>
                    <span className={s.rule} aria-hidden />
                    <span className={s.caption}>
                      {m.caption}
                      {(m.from || m.year) && (
                        <span className={s.meta}>{[m.from, m.year].filter(Boolean).join(", ")}</span>
                      )}
                    </span>
                  </figcaption>
                )}
              </figure>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
