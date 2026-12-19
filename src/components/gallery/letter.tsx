import { LETTER, TITLE } from "@/lib/content";

/** The letter, verbatim (BRIEF.md §3). In Phase 6 it moves into the final chamber with a line-by-line reveal. */
export function Letter() {
  return (
    <section
      aria-labelledby="letter-title"
      className="relative px-6 pt-[16svh] pb-[22svh] sm:px-[7vw]"
      style={{
        // the warmer chamber: a glow that fades out before every edge of the section
        background:
          "radial-gradient(closest-side at 50% 45%, rgb(74 51 36 / 0.5), rgb(43 29 19 / 0.3) 55%, rgb(14 10 7 / 0))",
      }}
    >
      <article className="mx-auto max-w-[36ch] font-serif text-[clamp(1.3125rem,0.9rem+1.5vw,2rem)] text-bone">
        <h2 id="letter-title" className="m-0 text-[clamp(2.25rem,9vw,3.5rem)] leading-none font-normal">
          {LETTER.salutation}
        </h2>
        <div className="mt-10 space-y-[1.1em] leading-[1.45] text-bone/92">
          {LETTER.paragraphs.map((p) => (
            <p key={p.slice(0, 24)}>
              {p}
            </p>
          ))}
        </div>
        <p className="mt-14 leading-[1.35] italic text-sand">
          {LETTER.signOff}
          <br />
          <span className="text-bone">{LETTER.signature}</span>
        </p>
      </article>

      <p
        className="mx-auto mt-[18svh] max-w-[12ch] text-center font-serif text-[clamp(2.75rem,12vw,6rem)] leading-[0.95] tracking-[-0.015em] text-amber"
      >
        {TITLE}
      </p>
    </section>
  );
}
