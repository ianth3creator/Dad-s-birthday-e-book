# Handoff

## State: all phases built + Ian's second round, 19 Dec 2026. Live with Cloudinary; waiting on Ian's phone test.

### What's built
- **Gate (Beat 0):** `src/components/gate/`. Pre-dawn frame, Begin starts music and raises the sun, then hands over to the drive.
- **Drive (Beat 1):** phones: `drive-canvas.tsx`, 194 video frames scrubbed by scroll (`public/golf/`). Desktop: the 3D golfer's-eye
  swing (`lib/journey/drive.ts`, `scene/drive3d.tsx`). `?drive=3d|video` forces either.
- **Sky:** `lib/journey/sky.ts`, `scene/clouds.tsx`. The ball climbs through "Happy Birthday, Dad" written in cloud and punches through.
- **Handoff (Beat 2):** `src/lib/journey/handoff.ts` + `scene/outside.tsx`. The ball lands on the green, rolls, drops into the cup,
  the camera dives after it and an iris closes into the tunnel. Entirely a function of scroll, so scrolling back plays it backwards.
- **Tunnel (Beat 3):** `src/lib/journey/{layout,path,tunnel-geometry}.ts`, `scene/{tunnel,memories,life}.tsx`. One niche per memory
  (plaque with the verbatim caption), a waiting empty niche, side chambers every 5th niche, moles, ants, worms, roots, dust,
  daylight shafts, pebbles. Tap a memory to open the viewer; drag (or gyro) to look around.
- **Add a memory:** the ball's pill, the finale button or an empty niche opens `overlays/add-sheet.tsx`: passcode (once per device),
  pick a photo or video, caption/from/year, signed upload to Cloudinary, `addMemory` server action, then it carves in behind the ball.
- **Letter (Beat 4):** `LetterChamber` in `journey.tsx`. The slab scrolls over the final chamber, line by line; then the finale.
- **2D version:** `src/components/experience.tsx` picks it on reduced motion, no WebGL, a lost context or `?mode=flat`.
- **/admin:** one password (`ADMIN_PASSCODE`), hide/show, caption edit, reorder, delete.
- **Data:** no database. Cloudinary's `dad-birthday/memories` folder is the list; details live on each asset (`lib/memory-store.ts`).
- Sound: `src/lib/sound.ts` (Howler): Burna Boy "Love" then Flavour "Igwe", with a fallback. Words: `src/lib/content.ts`.

### How to run
```bash
npm install
npm run dev                                         # http://localhost:3000
npm run build && npx next start -p 3100
npm run shoot -- http://localhost:3100              # screenshots to qa/phone, qa/desktop
npm run shoot -- http://localhost:3100 --reduced    # also --flat, --memories=0|1|60, --framing=blur, --only=phone, --quick
npm run extract:golf                                # rebuild the drive frames (needs ffmpeg); add --upload for Cloudinary
npm run seed                                        # uploads the 7 seed photos into Cloudinary (done 19 Dec; safe to re-run)
```

### Deploy
Linked to Vercel project `ianth3creators-projects/dad-birthday-memory-tunnel` (`.vercel/`, git-ignored).
`npx vercel deploy -y` for a preview. The six env vars from `.env.example` are set in Vercel (Production + Preview, 19 Dec).
After `npm run seed`, redeploy once so the prerendered page picks up the Cloudinary URLs. Edits from the site and /admin refresh it themselves.

### Waiting on Ian
- Phone test on a mid-range Android and an iPhone: the drive on 4G, the sky beat's frame rate, music starting on Begin.
- The stray space in "Always looking Forward ." (kept verbatim).
- Licence of the strike/land/cup SFX (see `ASSETS.md`). The two songs are commercial: fine for a private family link.

### Known gaps
- Performance is measured only in desktop Chrome. `PerformanceMonitor` drops DPR and bloom when frames slow, but nothing has run on a real phone yet.
- The passcode rate limit is in memory, so it resets on each cold start.
