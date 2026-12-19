# Dad's Birthday — The Memory Tunnel

Scroll-driven 3D birthday experience: a golf drive (scrubbed video) → the ball drops into the hole → a sand tunnel
gallery of family memories, ending in Dad's letter. **Read `BRIEF.md` fully before any work.** It is the source of truth.

## Rules
- Words are sacred: the letter, signature and captions in BRIEF.md §3 are used verbatim.
- Phone first (390×844), 60 fps on mid-range Android. Reduced motion / no WebGL → the 2D version.
- Stack: Next.js 16 + R3F/drei + GSAP ScrollTrigger + Lenis + Cloudinary + Firestore (Admin SDK, server only).
  Reuse patterns from `C:\Users\iannn\Desktop\software projects\my new portfolio` (read its CLAUDE.md).
- Skills: use the design/motion skills from `Digital Products Skills` on every UI or motion task (BRIEF.md §10).
  Priority: BRIEF → Emil (whether/how it moves) → GSAP (implementation) → impeccable/taste (craft).
- Check every beat with Playwright at 390×844 and 1440×900 before calling it done.
- Build in the phases of BRIEF.md §11 and stop after each for Ian to test on his phone.
- Secrets in `.env.local` only. Log every asset and licence in `ASSETS.md`.
- Keep `docs/decisions.md` and `docs/HANDOFF.md` current. Keep this file short.

## Files Ian drops in
- `assets-source/` — source media (the golf video is here). New videos he adds go here too.
- `references/` — reference videos, frames and contact sheets. Look at them (extract frames with ffmpeg) before designing.
