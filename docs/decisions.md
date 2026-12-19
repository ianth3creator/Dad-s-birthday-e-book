# Decisions

Running log of what was chosen and why. Newest session at the bottom.

## Session 1 — 18 Dec 2026 (planning + Phase 1)

### What I took from each reference

**`assets-source/golf_draft_shot1-2.mp4`** (extracted at 2 fps and read frame by frame)
- 0–4.04 s: wide, locked-off shot. The man walks in from the left, addresses the ball. Sun low on the right behind a lone tree, heavy mist, pale peach sky (`#decbb9` at 0.2 s). The light is soft and diffuse.
- 4.04–8.08 s: low close-up at grass level. The club enters top-left, the strike lands around 4.3 s, then a fast whip pan and tilt up through backlit trees with strong sun flares into a saturated amber sky (`#f3c390` at 8.0 s).
- **Correction to the brief:** the last frame is *not* pure sky. A tree silhouette fills the bottom-right third, and birds or debris specks drift across the upper half. The 3D sky that takes over must therefore carry (a) the same amber gradient, (b) a dark tree mass bottom-right that we can slide out of frame as the camera tilts down, and (c) a few specks. This makes the seam easier, because the tree is a natural wipe.
- Colour story: pale misty peach → hot amber. The site follows the same arc into the earth: amber → ochre → umber → warm black, then back to warm light in the letter chamber.

**`references/ref-3d-gallery-walkthrough.mp4`** (the closest reference for the tunnel)
- The camera glides slowly at eye height, always moving and never stopping hard. A room is revealed by turning past a wall edge (a column or partition), so each new space arrives as a surprise.
- Every artwork sits in its own pool of light from a narrow downlight. The walls around it fall to darker tones, so the art reads as the brightest thing. This is exactly what the brief means by "memories are the light sources."
- Materials are matte and warm (plaster, oak, travertine), with no gloss except the floor. Palette: taupe, walnut, cream.
- The UI is nearly invisible: a small logo, a tiny nav, and small white circular hotspot dots on objects. **We take:** the pacing (slow constant glide), light pools per frame, partitions or bends that reveal the next memory, and tiny circular hotspots instead of big buttons.

**`references/ref-weblove-3d-scroll.mp4`**
- Hard scene changes driven by scroll: a hero object explodes into fragments, chains swing across the screen, the scene flips from light to dark red. Huge display type sits behind the 3D object.
- **We take:** confidence in transitions. A scene change is a single committed camera move, never a fade-to-black, and type at a scale that is part of the composition. **We leave:** the red/black palette, the chains, the frenetic speed.

**`references/golf-contact-sheet.jpg`, `references/frames/`**: these confirm the above. `golf_t8.0s.jpg` is the seam frame.

**Found references** (`references/found/NOTES.md`)
- Art Cave (Bade Stageberg Cox): a warm-lit gallery dug into a hillside. This is the mood board for the tunnel in one image.
- MAD Tunnel of Light: a dark tube with one bright oval of daylight. The composition for daylight shafts and the exit into the letter chamber.
- Turrell ARoS skyspace: an amber-drenched underground room. Proof that a near-monochrome amber space reads as calm, not muddy, which suits the letter chamber.
- Poly Haven textures (CC0): `dirt_floor` (walls), `coast_sand_04` (floor), `brown_mud_leaves_01` (top strata), `golf_course_sunrise` HDRI (lighting only).
- Codrops "Blender camera path" gallery (Jul 2026): a technique match for the spline camera plus placing images along a curve.

### Defaults taken from BRIEF.md §12 (until Ian answers)
- Address him as "Dad" only.
- New Firebase project `dad-birthday`; Ian fills in `.env.local`.
- Family passcode, memories live immediately, Ian can hide them via `/admin`.
- 3 music chapters with placeholder tracks.
- Desktop framing: focal-point crop, with the blurred-extension alternative shown as well (Phase 2).
- Domain: Vercel default.
- Caption "Always looking Forward ." stays **verbatim, stray space included**, until Ian says otherwise.

### Design decisions
- **Mode:** Experience (impeccable). The artefact leads and the chrome recedes.
- **Gate = pre-dawn.** The gate is not a generic dark screen. It shows the video's own first frame, graded down to pre-dawn darkness (low exposure, cooled, the sun a dim ember). Tapping **Begin** brings the sun up: the frame grades back to its true colours over ~1.8 s, and that lit frame is frame 0 of the scroll-scrubbed drive in Phase 2. There is no cut between the gate and Beat 1. The sub line ("Written early this morning…") is literally what happens on screen.
- **Type:** Instrument Serif (display, letter, plaques in tracked caps) + Hanken Grotesk (UI, captions). Both are named in BRIEF.md §6. I chose Instrument Serif over Fraunces because it is the more condensed, quieter face: it sits over a photographic frame without shouting, and Fraunces is on impeccable's over-used list. Both are self-hosted via `next/font` (files are served from our domain, no Google requests).
- **Colour:** brief-pinned. Golden hour → earth: soot `#0e0a07`, umber `#2b1d13`, ochre `#b8853f`, sand `#dcc09a`, warm white `#f6ead6`. Brass `#c9a25b` is the only UI accent, used for focus rings, the Begin rule and later the ball's pill. Strategy: drenched in the photograph itself, restrained in the UI.
- **Phase 1 shows the 2D version below the gate.** The calm gallery (memories + letter) is what reduced-motion visitors will get in Phase 6. Building it now proves the Cloudinary/Firestore data path end to end, and gives Ian something real to read on his phone.
- **Local seed fallback.** Until `.env.local` is filled, memories come from `public/seed/photo1–7.jpg` with the verbatim captions, so the site never shows empty or broken media.
- **Skills already installed globally** (impeccable, emil-design-eng, design-taste-frontend etc.), so `install-into-project.bat` was not needed. The Playwright MCP is added in `.mcp.json` (it loads next session). This session QA runs Playwright directly via `scripts/shoot.mjs`.

### Changes made during the Phase 1 build
- **Begin exit easing:** PLAN.md first said `power2.in` for the text leaving. Emil's rule is never ease-in for UI, so it is
  `power3.out`, 400 ms: fast when the system responds, slow (2.6 s) for the sunrise itself.
- **Begin placement:** low left, in the title's column, not low centre. The sun sits right of centre in the frame, so a left
  text column balances it on both phone and desktop.
- **Gate entrance in CSS, not GSAP.** It runs on the compositor while the page is still loading, before hydration. It waits
  for the night plate (`data-ready`, 2.5 s fallback), so nothing plays over an empty screen on 4G. Without JS it still plays
  (noscript style).
- **Night grade:** the first grade turned the sun grey, which read as a fog lamp. The highlights are now kept warm, so the sun
  is an ember and pre-dawn crossfades into the misty peach frame like a real sunrise. Reproducible via `scripts/make-gate-plates.mjs`.
- **Light pools** use `radial-gradient(closest-side …)`. The first version clipped at its box and showed hard rectangles.
- **Letter measure:** `ch` resolves against the element's own font size, so the text size sits on the `<article>` (36ch at the letter size).
- **Phase 1 display max is 6rem** (impeccable craft floor), not the 128 px in PLAN.md §1.
- **Deploy:** the Vercel CLI was already logged in (ianth3creator). Created project `dad-birthday-memory-tunnel` and ran
  `vercel deploy` (a preview command). Vercel promoted it to Production because it was the project's first deployment.
  `.vercelignore` keeps `assets-source/`, `references/` and `legacy/` out of the upload.

### Phases 2–6 (19 Dec 2026, built in one go at Ian's request: "finish all phases")
- **Drive = image sequence on a canvas**, 194 frames (every frame, `-fps_mode passthrough`), AVIF with WebP fallback, 720 on
  phones and 1080 on desktop. The first 30 frames load before Begin settles and the rest stream in batches of 6; the canvas draws
  the nearest loaded frame, so a slow network shows a lower frame rate, never a blank. Frames are served from `public/` for now;
  `--upload` puts them on Cloudinary once the keys are in.
- **Desktop framing: focal-point crop is the default.** Focus keys per frame keep the golfer's head in frame and never pan across
  the cut at frame 97. `?framing=blur` shows the alternative (contain-fit over a blurred copy) for Ian to compare.
- **Textures are WebP, not KTX2.** Five maps at 512/1024 are small enough. KTX2 would add a transcoder (~250 KB) for little gain.
- **The camera "glances".** In portrait the side-wall niches are out of view from a chase camera, so the look target leans toward
  each niche or chamber as the ball nears it (weight 0.82 portrait, 0.6 landscape). Without it the memories are invisible on a phone.
- **The "Add memory" pill stays on screen.** When the glance swings the ball off-frame, the pill hugs the screen edge instead of clipping.
- **Side chambers are opt-in.** Scrolling past a chamber shows its photos through the mouth. "Look inside" turns the camera into the
  room and pauses scroll; "Back to the tunnel" (or Esc) returns. Scroll never hijacks into a room.
- **Chamber content:** every 5th niche opens a chamber. It takes the next video if there is one, otherwise a cluster of the previous
  three photos. With fewer than 3 memories there are no chambers.
- **Lights are pooled** (3 memory spots, 1 shaft spot, 1 chamber light). Each one's intensity follows the ball's distance, so they
  move to the next niche unseen. This keeps the shader count fixed however many memories there are (checked with 60).
- **Music:** three chapter tracks crossfade (2.4 s) as the ball moves through the tunnel. Starts only after Begin. Looking up
  (drag or gyro) shows the music panel. Mute is remembered on the device and the tab goes quiet when hidden.
- **Gyro is opt-in** (a button; iOS asks permission). Touch drag turns left/right only, so it never fights vertical scroll.
- **2D version** (`?mode=flat`, reduced motion, no WebGL, or a lost WebGL context): the gate, the drive as a video, the gallery
  (tap opens the viewer), "Add a memory" and the letter.
- **New memories go after the ball.** The ball's position picks the next niche ahead; the memory is placed there (order between
  its neighbours) and carves itself in. Tapping an empty niche fills that niche.
- **Passcode rate limit:** 8 wrong tries per 10 minutes per IP, in memory (enough for one family; resets on a cold start).
- **/admin:** Google sign-in limited to `ADMIN_EMAIL`, a session cookie, then hide/show, edit the caption, reorder, delete
  (also deletes the Cloudinary asset). Every change calls `updateTag` so the prerendered page refreshes.
- **ESLint:** `react-hooks/immutability` is off for `src/components/journey/scene/**` only. three.js objects are mutated every
  frame by design; the rule stays on everywhere else.
- **QA runs in the installed Chrome** (`channel: "chrome"`). Windows Application Control blocks Playwright's own Chromium on this
  machine. `?qa-memories=N` repeats the seed set client-side for break-ui runs (0, 1, 60).
- **Credits** sit under the 2D version and the finale: Poly Haven, ambientCG, Instrument Serif, Hanken Grotesk. Nothing needs
  attribution, but it costs nothing to say thank you.
- **Finale on phone:** the actions get extra space below them so they sit above the ball's cradle, not on it.

### 19 Dec 2026: Firebase dropped, Cloudinary is the database
- Ian found the Firebase setup too long for today. Memories are now the assets in Cloudinary's `dad-birthday/memories`
  folder; caption, from, year, wall order and hidden live on each asset as contextual metadata (`src/lib/memory-store.ts`).
  Listing merges "by asset folder" and "by public-id prefix", so both newer and older Cloudinary accounts work.
- Free plan limits: 10 MB per photo (the sheet now says 10 MB), 100 MB per video, ~25 credits/month, ~500 Admin API calls/hour.
  The page reads the list once and caches it until a memory changes, so the call budget is never close.
- /admin is one password (`ADMIN_PASSCODE`, signed cookie for five days) instead of Google sign-in.
- `firebase`, `firebase-admin` and `firestore.rules` removed. `npm run seed` uploads the seven seed photos into the folder.
- Until the folder has memories, the bundled seed photos show. Seed before the family starts adding, or the first new
  memory would replace the bundled set on the wall.

### 19 Dec 2026: Ian's second round
- **Desktop drive is 3D** (`src/lib/journey/drive.ts`, `scene/drive3d.tsx`): the golfer's own view, gloved hands on a driver,
  ball on a tee, scroll-scrubbed swing, the camera lifts off after the ball. Landscape screens only; portrait keeps the video
  (it is shot portrait). `?drive=3d|video` forces either. The hands are primitives (no licensed model needed).
- **The title is written in cloud** (`src/lib/journey/sky.ts`, `scene/clouds.tsx`): a new 2.2-unit sky beat after the drive.
  TITLE verbatim, set in Instrument Serif on a canvas, sampled into ~4k soft puffs (one instanced draw). Phones: three lines;
  desktop: one line. The ball punches a hole through "Birthday," and the camera follows it in; a warm white-out covers the
  cut to the green. Lettering sits 12 m above the flight so the low sun is below it, not behind it.
- **Tunnel slower:** 2.2 lvh per niche (was 1.2).
- **Look-around follows the hand:** drag right looks right, drag up looks up (it was "grab the world", which Ian found inverted).
- **Music = Ian's two songs**, a playlist from 0:00 (Burna Boy "Love" from Begin, then Flavour "Igwe", loop), streamed as
  HTML5 audio. No more chapter crossfades by scroll: real songs shouldn't be cut. If a song can't load or play, the other one
  starts; if neither can, the page carries on silently.
- **The letter** was rewritten by Ian (dictated): "Our Global Dad," … "Happy Birthday, Dad. We love you." Kept "With love," +
  the signature after it. BRIEF.md §3 and `src/lib/content.ts` updated together.
