# Assets and licences

Every asset that ships, with its source and licence. Anything CC-BY goes on the credits page (Phase 6).

| Asset | Where it's used | Source | Licence | Attribution needed |
|---|---|---|---|---|
| `public/gate/{day,night}-{720,1080}.{avif,webp}` | Gate (Beat 0) | Frame 0 of `assets-source/golf_draft_shot1-2.mp4`, made by `scripts/make-gate-plates.mjs` | Ian's footage | No |
| `public/seed/photo1–7.jpg` (copies of `legacy/photo1–7.jpg`) | Seed memories, local fallback | Family photos | Family | No |
| Instrument Serif | Display, letter, captions | Google Fonts, self-hosted by `next/font` | SIL OFL 1.1 | No |
| Hanken Grotesk | UI | Google Fonts, self-hosted by `next/font` | SIL OFL 1.1 | No |

| `public/golf/{720,1080}/NNN.{avif,webp}` + `manifest.json` (194 frames) | Drive (Beat 1), scroll-scrubbed canvas | `assets-source/golf_draft_shot1-2.mp4`, made by `scripts/extract-golf-frames.mjs` | Ian's footage | No |
| `public/golf/drive-720.mp4` | Drive in the 2D version | Same video, re-encoded (H.264, 1.3 MB) | Ian's footage | No |
| `public/tex/golf_course_sunrise_1k.hdr` | Outside lighting only (not shown as a background) | Poly Haven `golf_course_sunrise` | CC0 | No (credited anyway) |
| `public/tex/dirt_floor_{diff,nor,rough}-{512,1024}.webp` | Tunnel walls | Poly Haven `dirt_floor` (source in `assets-source/textures/`) | CC0 | No (credited anyway) |
| `public/tex/coast_sand_04_diff-{512,1024}.webp` | Tunnel floor | Poly Haven `coast_sand_04` | CC0 | No (credited anyway) |
| `public/tex/grass_{diff,nor}-{512,1024}.webp` | Fairway and green | ambientCG `Grass004` | CC0 | No (credited anyway) |
| `public/audio/strike.mp3`, `land.mp3`, `cup.mp3` | Club strike, ball landing, ball into the cup | Ian's SFX folder (`whoosh/swoosh_01`, `impact_hit/saas_soft_thump`, `pop_click/low_pluck`). These were cut from an editor's tutorial video | **Unclear: Ian to confirm or swap for freesound CC0** | ? |
| `public/audio/crumble.mp3`, `dig.mp3` | Niche carve-in, mole digging | Synthesised with ffmpeg (filtered noise) | Ours | No |
| `public/audio/burna-boy-love.mp3` | Music, first song (plays from Begin) | Burna Boy, "Love". Ian's file (was `music.mp3` in the old page), re-encoded to 128 kbps, tags stripped. Original in `assets-source/music/` | Commercial recording. Fine for a private family page; not cleared for public use | n/a |
| `public/audio/flavour-igwe.mp3` | Music, second song | Flavour, "Igwe". Ian's file, re-encoded to 128 kbps. Original in `assets-source/music/` | Commercial recording. Fine for a private family page; not cleared for public use | n/a |
| Trees, flag, mole, ants, worms, roots, pebbles | Scene | Drawn in code (canvas / primitives) | Ours | No |

Not shipped: `brown_mud_leaves_01` and the sand normal/roughness maps were tried and dropped (sources stay in `assets-source/textures/`).
Kenney/Quaternius models were not needed: the mole and the small life are primitives.

`references/found/` holds design references only. They are not shipped and not deployed (see `.vercelignore`).
