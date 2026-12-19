Paste everything below the line into Claude Code, opened in this folder.

---

You're rebuilding my Dad's birthday e-book into a scroll-driven 3D experience called "The Memory Tunnel".

1. Read `CLAUDE.md`, then read `BRIEF.md` in full. BRIEF.md is the source of truth; follow it over your own defaults.
2. Look at everything in `references/` and `assets-source/`. For each .mp4, extract frames with ffmpeg
   (e.g. `ffmpeg -i in.mp4 -vf fps=2 frames/%03d.jpg`) and actually look at them, plus the contact sheets and
   `references/frames/`. Then write a short note in `docs/decisions.md` on what you're taking from each reference.
3. Make sure the design skills are available. They're in
   `C:\Users\iannn\Desktop\software projects\Digital Products Skills`. If `/skills` doesn't list impeccable,
   emil-design-eng and design-taste-frontend, run that folder's `install-into-project.bat` from this project (pick web
   and video). Add the Playwright MCP for this project if it isn't there.
4. Read `C:\Users\iannn\Desktop\software projects\my new portfolio\CLAUDE.md` and the parts of that codebase the brief
   tells you to reuse (Cloudinary signed upload, Firestore Admin SDK, Lenis+GSAP provider, R3F canvas, reduced-motion hook).
5. Before writing code, find more visual references online as BRIEF.md §6 says, save them to `references/found/`,
   then run `/impeccable shape` and write `docs/PLAN.md`: the look (palette, type, materials, lighting), each beat's
   motion plan with durations and easing, the asset list with sources and licences, and the risks.
6. Then build **Phase 1 only** (BRIEF.md §11). Use the skills as the brief lists them on every UI and motion task.
   Check it with Playwright at 390×844 and 1440×900, fix what looks cheap, and run `npm run build` with no errors.
7. Stop and give me: what you built, screenshots, how to run it, a Vercel preview link if you can deploy, what you
   need from me (keys in `.env.local`, music, answers to BRIEF.md §12), and what Phase 2 will do.

Don't ask me questions you can answer from the brief, the references or the code. Where the brief gives a default,
use it and note it in `docs/decisions.md`. Never rewrite the letter or the captions.
