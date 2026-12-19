# Dad's Birthday: "The Memory Tunnel" — Build Brief

A scroll-driven 3D birthday experience for Dad, rebuilt from the old one-page `index.html`.
Written 18 Dec 2026 from Ian's voice brief. **Read this whole file before writing code.**

---

## 1. The idea in one paragraph

The page opens on a real video: at sunrise, a man (Dad's stand-in) walks up to a golf ball and drives it. As the visitor
scrolls, the video scrubs forward and the camera follows the ball into the golden sky. The video hands off seamlessly to
3D: the ball comes down onto the green, rolls, and drops into the hole. The hole is the entrance to an underground tunnel.
From there, the visitor rides behind the ball in third person. The tunnel is an art gallery dug in sand and soil: framed
memories (photos and videos) are set into carved niches on both walls, lit like museum pieces. Moles break through to make
side chambers where a video memory plays. Ants march, earthworms move through the walls, roots hang from the ceiling.
A glowing **Add memory** button floats on the back of the ball, so the family can add photos and videos (stored in
Cloudinary) that appear on the walls. The journey ends in a final chamber with the birthday letter.

It must look **expensive, warm, calm and real**: a film, not a game. Clean, smooth, realistic, stellar type.

## 2. Non-negotiables

1. **Words are sacred.** The letter, signature and photo captions below are used exactly as written. No rewriting,
   "improving" or adding sentimental copy in Ian's voice. Short UI labels (buttons, hints) are fine.
2. **Phone first.** Dad will most likely open it from a WhatsApp link on his phone. Design and test at 390×844 first,
   then desktop. 60 fps target on a mid-range Android phone.
3. **Scroll is the main control.** Everything works with scroll/swipe alone. Looking around is a bonus.
4. **Memories must never break.** Any number of memories (0, 7, 40, 200) must look intentional. Missing media shows a
   tasteful placeholder, never a broken image.
5. **Accessibility:** `prefers-reduced-motion` gets a calm 2D version (the letter and all memories in a scroll gallery).
   Visible focus, 44 px targets, AA contrast for all text.
6. **No secrets in the repo.** Cloudinary and Firebase keys in `.env.local` (git-ignored). The Cloudinary API secret
   is only used server-side.
7. **Music starts only after a tap** (browser autoplay rules). The opening gate's "Begin" tap unlocks audio.

## 3. Existing content (keep it)

From the old `index.html` (move the old file to `legacy/index.html`, don't delete it):

- Title: **Happy Birthday, Dad**
- Sub line: *Written early this morning, because today matters.*
- The letter (use verbatim; Ian rewrote it on 19 Dec 2026, the original is in `legacy/index.html`):

> Our Global Dad,
>
> Today is about celebrating your birthday, that's true. But most importantly, it's about celebrating the man you are.
>
> We've watched you move through life with discipline, purpose, and an understanding that success is built by positioning, self-assessment, challenges, choices, and consequences. You've shown us what consistency looks like.
>
> Thank you for being a guide, a protector, and a standard. Thank you for showing us how to think long-term and stay grounded, and how to carry ourselves with integrity.
>
> Happy Birthday, Dad. We love you.
>
> With love,
> Ian, Immortal and Xavier

- Gallery heading: **Moments Through Time**
- The 7 existing photos become the first 7 memories on the walls, in this order, with these captions:

| File | Caption |
|---|---|
| photo1.jpg | BOSS LIFE. |
| photo2.jpg | It isn't a small world. |
| photo3.jpg | Lessons without words. |
| photo4.jpg | Time well spent. |
| photo5.jpg | Calm under pressure. |
| photo6.jpg | GROWTH. |
| photo7.jpg | Always looking Forward . |

(Order checked against the old `index.html`.) Upload them to Cloudinary as the seed set. (The caption "Always looking Forward ." has a stray space; ask
Ian before changing it.)

Note: the old page points to a `music.mp3` that isn't in the folder, and the old README describes an Express upload
server whose files aren't here either. Ignore it; the new
stack replaces it.

## 4. Stack

- **Next.js 16 (App Router) + React 19 + TypeScript + Tailwind v4.** Deploy on Vercel.
- **React Three Fiber + drei + three.js** for the 3D scene. `@react-three/postprocessing` sparingly (bloom on lights,
  vignette, subtle film grain, depth of field only in side chambers).
- **GSAP + ScrollTrigger** for the scroll timeline; **Lenis** as the only smooth scroll, synced to the GSAP ticker.
  ("Luna" in Ian's voice note = Lenis.)
- **Motion** (motion/react) only for small UI presence animations (sheets, toasts). Never animate one element with both.
- **Cloudinary** for all media (photos, videos, the golf frame sequence). `next-cloudinary` for `CldImage`/upload widget.
- **Firebase (Firestore, free plan)** for memory metadata (who, caption, date, Cloudinary public id, type, order,
  approved). Server-side access with the Admin SDK only; client rules deny everything.
- **Howler.js** (or Web Audio) for music crossfades and positional sound (dirt crumbles, mole digging).

**Copy proven patterns from Ian's portfolio** at `C:\Users\iannn\Desktop\software projects\my new portfolio`: its
Cloudinary signed upload (`/api/sign-cloudinary-params`), Firestore Admin SDK setup, `updateTag()` cache refresh, the
Lenis ↔ GSAP sync provider, the shared R3F canvas, and the reduced-motion hook. Read that project's CLAUDE.md first.
Don't copy its glass look; this project has its own look.

## 5. The experience, beat by beat

Scroll length is driven by content: the intro is fixed, the tunnel grows with the number of memories.

### Beat 0 — The gate (0 scroll)
A dark, warm screen. "Happy Birthday, Dad" in the display face, the sub line under it, and one **Begin** button
(this tap unlocks audio and starts preloading). A tiny "scroll" cue after Begin.

### Beat 1 — The drive (scroll-scrubbed video)
- Source: `assets-source/golf_draft_shot1-2.mp4` — 1080×1920, 24 fps, 8.08 s, no meaningful audio.
  Two shots joined at **4.04 s**: (1) wide shot, man walks up and addresses the ball at sunrise in mist;
  (2) low close-up, the club strikes, camera chases the ball over the grass and tilts up into a plain golden sky.
  See `references/golf-contact-sheet.jpg` and `references/frames/`.
- **Scrub it as an image sequence on a canvas, not `video.currentTime`** (currentTime seeking stutters on phones).
  Extract ~194 frames with ffmpeg (or Cloudinary video→image URLs with `so_<seconds>`), AVIF/WebP, two sizes
  (720×1280 for phones, 1080×1920 for big screens). Preload the first 30, stream the rest, draw the nearest loaded frame.
  Write the extraction as `scripts/extract-golf-frames.mjs`.
- Pin the canvas; scroll maps to frame index with a little easing. Optional: soft whoosh on the strike frame (~4.3 s).
- **Desktop framing:** the video is portrait. Default: cover-crop with an animated focal point that follows the man,
  then the ball (keyframe `object-position` per beat). Alternative if it looks wrong: centered portrait with a
  blurred, colour-matched extension. Show Ian both on desktop before deciding.

### Beat 2 — The handoff (video → 3D)
The video's last ~1 s is almost pure sky (sampled: `#f4c18c` top → `#fec57e` middle). That's the seam.
- Cross-fade from the last frame to a 3D sky with the **same gradient** (match it by eye from
  `references/frames/golf_t8.0s.jpg`), with a few drifting specks like the video.
- The 3D camera then tilts **down**: a sunrise golf course (Poly Haven sunrise HDRI + grass + mist + silhouetted trees
  matching the video), the ball falls into view, bounces once on the green, rolls toward the flag, and **drops into the cup**.
- The camera follows it into the cup. The cup's walls become sand. We are underground.
- This beat sells the whole site. Spend time on it.

### Beat 3 — The Memory Tunnel (the main section)
- **Camera:** third person, behind and slightly above the ball (think chase cam, close). Scroll moves the ball forward
  along a gently curving spline; the ball rolls with real rotation (distance / radius). Scrolling back reverses.
- **Look around:** drag (or phone gyroscope, opt-in) turns the view, clamped to about ±60° yaw and ±35° pitch, and
  springs back when released. Keep it optional; never required.
- **Tunnel:** a sand-and-soil tube along the spline, built in segments and recycled. PBR sand/soil materials with
  normal + displacement, strata layers in the walls, embedded pebbles, roots hanging from the ceiling, fine dust motes
  drifting through light. Occasionally a shaft of daylight comes down from a hole in the ceiling.
- **Light:** warm, low and intimate — the memories are the light sources (each frame has its own small spotlight, like
  the gallery reference), plus the soft daylight shafts. Darkness between memories is good; it gives rhythm.
- **Memories:** each one is set into a carved niche in the wall, in a frame (warm wood or aged brass, vary by memory type)
  that looks pressed into the sand, with sand spilling at the edges. A small engraved plaque under it shows the caption
  (and who added it / year, if given). Alternate left and right walls. Photos as textured planes; videos play muted when
  near the camera, pause when far.
- **Tap a memory** → it comes forward: the camera eases toward it, the photo/video opens full-screen in a clean viewer
  (swipe to next/previous, unmute for videos, close returns you to the exact scroll position).
- **The ball's "Add memory" button:** a small, glowing pill anchored to the back of the ball (drei `<Html>`), always
  visible in the tunnel. Tap → a bottom sheet: pick photo or video, caption, "from" name, optional year → uploads to
  Cloudinary with a progress state → the new memory is carved into the **next empty niche ahead of the ball**, with a
  satisfying reveal (sand crumbles away, light comes on).
- **Life in the walls (small, occasional, never cartoonish):**
  - **Moles:** roughly every 5–6 memories, a mole breaks through a wall (dust burst, crumbling sound) and leaves a side
    tunnel. A side chamber is a little room where one **video memory plays large**; tapping the opening turns the
    camera in to watch, back out continues. If there are no videos, the side chamber shows a photo cluster instead.
  - **Ants:** instanced lines of ants marching along the floor edge and around frames.
  - **Earthworms:** a few worms slowly moving in and out of the walls (vertex-animated tubes).
  - Also: roots twitching slightly, pebbles trickling, a beetle now and then. Ambient, quiet, real.
- **Music:** background music crossfades by chapter (the tunnel is split into 2–4 chapters by scroll position).
  Ian's idea: when you **look up** (pitch past ~25°), a daylight shaft/the sky appears with a small music control
  (current track name + next). Build chapters first; the look-up control is Phase 5. Ian will supply the tracks; use
  placeholders in `public/audio/` until then, and a mute button always top-right.

### Beat 4 — The letter
The tunnel opens into a final, warmer chamber (more light, smoother walls, maybe the ball comes to rest in a little
cradle). The heading, the full letter and the signature appear line by line as you scroll, in the serif face, on a soft
surface (a stone slab or paper-like panel set in the wall). Then a final line: "Happy Birthday, Dad", and a button to
**Add a memory** and one to **Go back through the tunnel**.

## 6. Look and type

- **Mood:** golden-hour warmth outside → warm earth inside. Sand, umber, ochre, soft black, warm white light.
  One accent colour for UI (a warm brass/gold), used rarely. No neon, no purple gradients, no glassmorphism.
- **References in `references/`:**
  - `ref-3d-gallery-walkthrough.mp4` — scroll-driven walk through 3D rooms with art lit on the walls and small hotspot
    buttons. **This is the closest reference for the tunnel**: lighting, pacing, art spotlights, hotspots.
  - `ref-weblove-3d-scroll.mp4` — bold 3D objects reacting to scroll, big type, cinematic transitions between scenes.
    Take its **energy and transitions**, not its red/black palette or chains.
  - `golf-contact-sheet.jpg`, `frames/` — the opening video.
- **Find more references yourself** before designing: Awwwards/FWA scroll-3D sites, Dribbble and Behance underground/
  museum lighting, Pinterest boards for "sand tunnel", "earth strata", "museum niche lighting", "ant farm cross-section".
  Save the useful ones into `references/found/` with a one-line note each in `references/found/NOTES.md`.
- **Type:** the old fonts (Dancing Script, Playfair, Montserrat) are out. Default pairing to try: a refined display
  serif (Fraunces, Instrument Serif or similar) for headings and the letter, a calm grotesk (Geist, Hanken Grotesk or
  Satoshi) for UI and captions, plus engraved small caps for plaques. Self-host the fonts. Let `impeccable typeset`
  and `design-taste-frontend` confirm or improve the pairing.

## 7. Assets (3D, textures, sound)

Prefer free/CC0. Record every asset with its source and licence in `ASSETS.md` (credits page if any need attribution).

- **Textures and HDRIs:** Poly Haven (polyhaven.com — sand, soil, rock, roots, sunrise HDRIs, golf grass), ambientCG.
  Compress to KTX2; use 1K–2K maps on phones.
- **Models:** Poly Haven, Sketchfab (check each licence; CC-BY needs a credit), Quaternius, Kenney. Needed: golf ball
  (or model one: sphere + dimple normal map), flag and cup, mole, ant, earthworm, beetle, picture frames, roots, pebbles.
  Optimise with gltf-transform (Draco or Meshopt, texture resize).
- **Blender:** if a model can't be found, build it in Blender. Blender MCP is an option
  (`ahujasid/mcp-for-blender`, now `mcp-for-blender`). Ask Ian before installing it.
- **Sound:** freesound.org (CC0/CC-BY) for dirt crumble, digging, soft wind, the club strike, ball rolling. Ian also has
  his own SFX library: `C:\Users\iannn\Downloads\Ian_SFX_library.zip` — check it first.

## 8. Adding memories (Cloudinary + Firestore)

- Cloudinary folder `dad-birthday/` with subfolders `seed/`, `memories/`, `golf-frames/`.
- **Upload:** signed uploads through `/api/sign-cloudinary-params` (copy from the portfolio). Limit to images and
  videos; max 100 MB video, 20 MB image; Cloudinary eager transforms make a poster for videos and web-sized images.
- **Who can add:** default is a **family passcode** (one short word Ian sets in `.env.local` as `FAMILY_PASSCODE`),
  checked on the server, remembered on the device after the first correct entry. New memories go live immediately.
  An `/admin` page (Google sign-in, Ian's email only, like the portfolio) can reorder, edit captions, hide or delete.
- **Data:** Firestore collection `memories` → `{ id, type: 'image'|'video', publicId, caption, from, year, createdAt,
  order, hidden }`. The site reads them server-side with `'use cache'` + `cacheTag('memories')`; adding or editing
  calls `updateTag('memories')` so everyone sees changes at once.
- **Placement:** memories fill wall niches in `order`; side chambers take the next video. The tunnel length is
  computed from the count.

## 9. Performance budget

- Initial load on 4G: gate + first 30 video frames visible in under 3 s. Everything else streams.
- One R3F canvas for the whole 3D part. Segment pooling for the tunnel; only memories within ~3 niches of the ball get
  full-res textures, the rest are tiny placeholders. Videos: one decoding at a time on phones.
- DPR 1.5 max on phones, `PerformanceMonitor` to drop effects/DPR when frame rate falls. Instanced ants/pebbles.
- Pause the render loop when the tab is hidden. Lighthouse mobile performance ≥ 80 (3D page), accessibility 100.
- Fallback: no WebGL or reduced motion → the 2D gallery version (gate, video as normal video, memories grid, letter,
  add-memory button).

## 10. Skills and tools to use

Skills live in `C:\Users\iannn\Desktop\software projects\Digital Products Skills` (see its README). If they aren't
installed globally yet, run `install-into-project.bat` from that folder in this project (pick web + video).

- Plan and review every screen: **impeccable** (`shape` → `craft` → `critique`, `audit`, `polish`, `typeset`).
- Direction and anti-slop: **design-taste-frontend** (dials: VARIANCE medium, MOTION high, DENSITY low),
  **high-end-visual-design**, **frontend-design**.
- Motion judgement: **emil-design-eng**, **animate**, **choreograph**, **gestures** (ball drag / look-around),
  **review-animations**, **interrupt-ui**, **design-motion-principles**.
- Implementation: **gsap-react**, **gsap-scrolltrigger**, **gsap-timeline**, **gsap-performance**,
  **vercel-react-best-practices**, **animation-performance**, **fix-layout-shift**.
- 3D reference data: `ui-ux-pro-max` (its `threejs` stack guidelines) as a checklist.
- QA: **Playwright MCP** (`claude mcp add playwright -s project -- npx -y @playwright/mcp@latest`) — screenshot every
  beat at 390×844 and 1440×900, and **break-ui** with 0, 1 and 60 memories.
- Media/firebase: **firebase-basics**, **firebase-firestore**, **firebase-ssr**, **firestore-rules-creation**.

Priority when skills disagree: this brief → Emil (whether/how things move) → GSAP skills (implementation) →
impeccable/taste (craft) → ui-ux-pro-max (checklist only).

## 11. Build phases (stop after each one for Ian to test on his phone)

1. **Foundation:** Next.js app, move old page to `legacy/`, fonts, Lenis+GSAP provider, Cloudinary + Firestore wiring,
   seed the 7 photos, the gate. Deploy a Vercel preview.
2. **The drive:** frame extraction script, scroll-scrubbed canvas, desktop framing options. Must feel buttery on phone.
3. **Handoff + tunnel v1:** matched sky, course, ball into cup, tunnel along spline with sand materials, ball chase cam,
   memories in niches with spotlights, tap-to-view. (Ian approves the look here before more is built.)
4. **Add memory:** ball button, passcode, upload sheet, live carve-in reveal, `/admin`.
5. **Life + sound:** moles and side chambers with video, ants, worms, roots, dust, daylight shafts, chapter music,
   look-up music control, SFX.
6. **Letter + polish:** final chamber and letter reveal, reduced-motion/2D version, performance pass, full skill review
   passes (impeccable critique/audit/polish, review-animations, break-ui), credits.

Keep a running `docs/decisions.md` (what was chosen and why) and `docs/HANDOFF.md` (what's done, what's next, how to
run it) updated at the end of every session.

## 12. Open questions for Ian (don't block on them; use the default and note it)

| Question | Default until Ian answers |
|---|---|
| Dad's name / how to address him anywhere beyond "Dad"? | Just "Dad" |
| Cloudinary cloud name and Firebase project (new or reuse)? | New Firebase project `dad-birthday`; Ian fills `.env.local` |
| Who can add memories, and do they need approval? | Family passcode, live immediately, Ian can hide via /admin |
| Which music tracks, and how many chapters? | 3 chapters, placeholder tracks |
| Desktop framing of the portrait golf video? | Focal-point crop; show both options |
| Deadline / Dad's birthday date? | Ask Ian; prioritise phases 1–3 + 6 if time is short |
| Domain? | Vercel default URL |
