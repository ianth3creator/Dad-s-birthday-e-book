/**
 * The family's words: the letter as Ian rewrote it (19 Dec), the rest verbatim from BRIEF.md §3.
 * Do not edit, "fix" or restyle the text here.
 * (The stray space in "Always looking Forward ." is intentional until Ian says otherwise.)
 */

export const TITLE = "Happy Birthday, Dad";
export const SUBLINE = "Written early this morning, because today matters.";
export const GALLERY_HEADING = "Moments Through Time";

// Rewritten by Ian on 19 Dec 2026 (dictated): new salutation, shorter, ends "We love you."
export const LETTER = {
  salutation: "Our Global Dad,",
  paragraphs: [
    "Today is about celebrating your birthday, that's true. But most importantly, it's about celebrating the man you are.",
    "We've watched you move through life with discipline, purpose, and an understanding that success is built by positioning, self-assessment, challenges, choices, and consequences. You've shown us what consistency looks like.",
    "Thank you for being a guide, a protector, and a standard. Thank you for showing us how to think long-term and stay grounded, and how to carry ourselves with integrity.",
    "Happy Birthday, Dad. We love you.",
  ],
  signOff: "With love,",
  signature: "Ian, Immortal and Xavier",
} as const;

/** The seed memories (files in public/seed/), in wall order. Width/height are the source pixels. */
export const SEED_MEMORIES = [
  { file: "photo1.jpg", caption: "BOSS LIFE.", width: 607, height: 1080 },
  { file: "photo2.jpg", caption: "It isn't a small world.", width: 390, height: 1000 },
  { file: "photo3.jpg", caption: "Lessons without words.", width: 390, height: 1000 },
  { file: "photo4.jpg", caption: "Time well spent.", width: 912, height: 684 },
  { file: "photo5.jpg", caption: "Calm under pressure.", width: 1080, height: 1005 },
  { file: "photo6.jpg", caption: "GROWTH.", width: 421, height: 585 },
  { file: "photo7.jpg", caption: "Always looking Forward .", width: 574, height: 1020 },
  // added by Ian on 19 Dec: a blast from the past
  { file: "IMG-20260705-WA0028.jpg", caption: "Been big since the beginning.", width: 750, height: 1000 },
  { file: "IMG-20260705-WA0029.jpg", caption: "Stylish.", width: 750, height: 1000 },
  { file: "IMG-20260705-WA0030.jpg", caption: "Stylish.", width: 750, height: 1000 },
  { file: "IMG-20261219-WA0012.jpg", caption: "2020 couldn't stop the party.", width: 1224, height: 1632, year: 2020 },
  // newer ones (captions are placeholders Ian can change in /admin)
  { file: "IMG-20261208-WA0030.jpg", caption: "Good company.", width: 773, height: 1280 },
  { file: "IMG-20261218-WA0012(1).jpg", caption: "Sharp as ever.", width: 1679, height: 2519 },
] as const;
