# The Memory Tunnel — Plan

Source of truth: `BRIEF.md`. This file turns it into concrete looks, motion values, assets and risks.
Mode: **Experience**. Direction is pinned by the brief (`seed: none (pinned)`): "golden-hour warmth outside → warm earth inside … a film, not a game".

---

## 1. The look

### Thesis
A single unbroken camera move from a misty sunrise into the earth, where the only real light comes from the family's memories.
It refuses the "birthday website" default (confetti, cards, script fonts) and the "3D showcase" default (neon, chrome, glass).

### Palette (sampled from the video, then extended into the earth)
| Token | Hex | Where |
|---|---|---|
| `--soot` | `#0e0a07` | Gate ground, tunnel darkness between memories |
| `--umber` | `#2b1d13` | Deep soil, sheet backgrounds |
| `--loam` | `#4a3324` | Mid strata, plaque metal shadow |
| `--ochre` | `#b8853f` | Lit sand, wood frames |
| `--sand` | `#dcc09a` | Lit wall faces, secondary text on dark (AA on soot: 10.6:1) |
| `--dawn` | `#decbb9` | Video frame 0 sky (pre-gate reveal) |
| `--amber` | `#f3c390` | Seam sky (`golf_t8.0s`); 3D sky top `#f4c18c` → mid `#fec57e` |
| `--bone` | `#f6ead6` | Primary text on dark (AA on soot: 16:1) |
| `--brass` | `#c9a25b` | The one accent: focus rings, Begin rule, ball pill glow. Rare. |

Rules: no pure black, no pure white. Neutrals are always tinted warm. Brass never fills a large area.

### Type
- **Instrument Serif** (400 + italic): title, letter, chamber headings, plaques (uppercase, +0.18em tracking, engraved via
  canvas text with a 1 px inner highlight/shadow pair).
- **Hanken Grotesk** (400/500/600): buttons, hints, captions in the viewer, forms, admin.
- Scale (phone → desktop, `clamp`): display 56→128 px / 0.92 leading / -0.02em; letter 22→30 px / 1.45; UI 15→16 px;
  micro labels 12 px uppercase +0.14em.
- Letter measure max 34ch. `text-wrap: balance` on headings and `pretty` on letter paragraphs.

### Materials and lighting
- **Outside (Beats 1–2):** the video itself, then a 3D sky shader carrying the same two-stop gradient, a dark tree mass
  bottom-right (matches the last frame), drifting specks, and Poly Haven `golf_course_sunrise` for IBL only. Fog `#e8c39a`,
  exponential, so the course dissolves like the video's mist.
- **Tunnel:** `dirt_floor` walls, `coast_sand_04` floor, `brown_mud_leaves_01` top strata band, all blended by height with a
  noise-warped strata mask. Normal + roughness maps, displacement only on the near segment (phone budget). Ambient ~0.04.
  Each memory has a narrow SpotLight (cone 22°, penumbra 0.6, warm 2900 K-ish `#ffd9a8`), aimed 30° down at the frame
  (museum practice; no grazing glare). Only the 3 nearest spots cast light (pooled). The rest are baked as emissive "light pool" decals.
- **Frames:** warm oak for photos, aged brass for videos (type cue). Sand spill via an alpha-tested decal at the frame base.
- **Post:** bloom (threshold high, lights only), vignette 0.35, grain 0.04. DOF only in side chambers.

---

## 2. Motion plan (per beat)

Rules (Emil → GSAP): motion only where it carries the story; scroll-linked motion is `scrub` with Lenis lerp 0.1, so easing
comes from the smoothing, not from tweens; one-shot UI entrances < 400 ms, ease-out `cubic-bezier(0.22,1,0.36,1)`; press
scale 0.97, 120 ms. Everything has a reduced-motion state.

| Beat | Scroll length | Motion | Duration / easing |
|---|---|---|---|
| 0 Gate (load) | 0 | Pre-dawn frame fades in from soot; title lines rise from a mask; sub line, then Begin | Frame 1.4 s `power2.out`; lines 900 ms `expo.out` stagger 110 ms starting at 300 ms; Begin at 1.1 s, 400 ms |
| 0 Gate (Begin) | 0 | Text lifts 12 px and fades; the pre-dawn plate crossfades to the true frame while the frame settles from scale 1.04 to 1; the ember blooms then hands over to the real sun; scroll cue appears | Text 400 ms `power3.out`; day plate 1.9 s `power2.inOut`; settle 2.6 s; ember 1.1 s out then 1 s fade; cue at +1.5 s, 500 ms; rail loop 2.4 s |
| 1 Drive | ~360 vh | Canvas pinned; scroll → frame index 0–193, smoothed with a 0.15 lerp in the ticker; desktop focal point keyframes (man x 18%→46%, then ball, then sky centre) | Linear map to scroll, `scrub: true`; focal point `power1.inOut` between keys |
| 2 Handoff | ~240 vh | Cross-fade the last frame → 3D sky (0.4 of the beat); camera tilts down 70°; the tree slides out bottom-right; ball falls (gravity curve), bounces once (restitution 0.35), rolls 6 m with decaying speed, drops into the cup; camera follows into the cup; the wall material lerps grass → sand | Cross-fade linear over 30 vh; tilt `power2.inOut`; ball path is a pre-computed physics curve sampled by scroll (deterministic, reversible) |
| 3 Tunnel | 120 vh × memories (min 6) + side chambers | Ball moves along a CatmullRom spline, `rotation = distance / r`; chase cam 1.4 m behind and 0.5 m up, damped (λ 6); look-around drag springs back (stiffness 120, damping 18); memory spots warm up 0→1 over the 8 m approach | Scrub; spring via `maath/easing.damp` |
| 3 Tap memory | — | Camera eases to 1.2 m in front of the frame, then the DOM viewer opens with a shared-element scale from the frame rect | Camera 700 ms `power3.inOut`; viewer 320 ms ease-out; close reverses in 260 ms |
| 4 Letter | 60 vh per paragraph | The tunnel opens (walls flare out and the light rises 0.04 → 0.5 ambient), the ball settles in its cradle; letter lines reveal by mask as their line crosses 70% of the viewport | Lines 700 ms `expo.out`, triggered (not scrubbed) and reversible |

Signature interactions: **the sunrise on Begin** and **the ball into the cup**. These two get the most polish time.

---

## 3. Assets

| Asset | Source | Licence | Phase |
|---|---|---|---|
| Golf drive video | `assets-source/golf_draft_shot1-2.mp4` (Ian) | Ian's | 1 (gate frame), 2 |
| 7 family photos + captions | `legacy/photo1–7.jpg` | Family | 1 |
| Instrument Serif | Google Fonts via `next/font` (self-hosted) | OFL 1.1 | 1 |
| Hanken Grotesk | Google Fonts via `next/font` (self-hosted) | OFL 1.1 | 1 |
| Sunrise HDRI `golf_course_sunrise` | polyhaven.com | CC0 | 3 |
| `dirt_floor`, `coast_sand_04`, `brown_mud_leaves_01`, `coast_sand_rocks_02` | polyhaven.com | CC0 | 3 |
| Grass for the green | Poly Haven / ambientCG `Grass004` | CC0 | 3 |
| Golf ball | Modelled: sphere + baked dimple normal map | Own | 3 |
| Flag, pin, cup | Kenney Minigolf Kit (or modelled) | CC0 | 3 |
| Mole, ant, beetle | Quaternius animals / Sketchfab CC-BY (credit) | CC0 / CC-BY | 5 |
| Earthworm | Procedural tube, vertex-animated | Own | 5 |
| Roots, pebbles | Procedural + Poly Haven rocks | Own / CC0 | 5 |
| SFX (strike, whoosh, crumble, dig, roll) | Ian's `Ian_SFX_library.zip` first, then freesound CC0 | Ian's / CC0 | 5 |
| Music (3 chapters) | Ian supplies; placeholders until then | TBD | 5 |

Every asset is logged in `ASSETS.md` as it lands.

---

## 4. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Frame-sequence weight (194 frames × 2 sizes) | AVIF at q≈45 for 720×1280 is about 35–60 KB per frame, so ~9 MB total for phones. First 30 preloaded (~1.5 MB); the rest stream in scroll direction; draw the nearest loaded frame. Served from Cloudinary with `f_auto`. |
| The video → 3D seam looks like a cut | The last frame has a tree; build the 3D sky and tree mass to match by eye (sampled colours above). Cross-fade over a long 30 vh while the camera is static, then move. Test frame-by-frame screenshots at the seam. |
| 60 fps on mid-range Android | One canvas, DPR ≤ 1.5, `PerformanceMonitor` drops bloom → spots → DPR; pooled tunnel segments (6 live); only 3 real spotlights; KTX2 textures 1K on phones; one video decoder. |
| iOS Safari: 100vh jumps, audio unlock, WebGL context loss | `svh`/`dvh` units; Howler unlocked on Begin; handle `webglcontextlost` by swapping to the 2D version. |
| 0 / 1 / 200 memories | Tunnel length = max(6, n) niches. Empty niches become "carved, waiting" niches with a soft "Add a memory here" plaque. At 200, only nearby niches load textures. |
| Upload abuse | Passcode checked on the server before signing; Cloudinary upload preset restricts types and sizes; `/admin` can hide. |
| Lenis + pinned canvas jitter | Lenis driven by the GSAP ticker (portfolio pattern), `lagSmoothing(0)`, all scroll reads via ScrollTrigger. |
| Secrets | `.env.local` only; the API secret is used only in route handlers; Firestore rules deny all client access. |
| Next 16 API drift | Read `node_modules/next/dist/docs` before using cache APIs (done: `'use cache'`, `cacheTag`, `updateTag`). |
