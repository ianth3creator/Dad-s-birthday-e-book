# Design system — The Memory Tunnel

The built world as of Phase 1. The tokens live in `src/app/globals.css` (`@theme`); the reasoning is in `docs/PLAN.md` §1.

## World
Golden hour outside, warm earth inside. The photograph (later the 3D scene) is the surface; UI recedes.
Light comes from the memories. Darkness between them is rhythm, not emptiness.

## Colour
`soot #0e0a07` ground · `umber #2b1d13` · `loam #4a3324` · `ochre #b8853f` · `sand #dcc09a` secondary text ·
`bone #f6ead6` primary text · `amber #f3c390` closing line / sun · `brass #c9a25b` the single accent (focus ring, Begin border,
plaque rule). No pure black/white, no gradients on text, no glass.

## Type
- Instrument Serif 400 / italic: title (max 6rem, 0.92 leading, −0.02em), headings, letter (clamp 21→32 px, 1.45, 36ch), captions (italic).
- Hanken Grotesk 500/600: buttons and cues, uppercase, +0.16–0.22em tracking, 12–15 px.

## Components
- **Begin**: pill, 52 px tall, 1 px brass border at 65%, soot 35% fill, a small amber "sun" dot, press scale 0.97.
- **Plaque**: 24 px brass rule + italic serif caption; meta line (from, year) in Hanken 13 px sand.
- **Memory**: photo at its true ratio, 2 px radius, deep soft shadow, its own warm light pool (radial, closest-side, no edges).

## Motion
Easing: `--ease-out cubic-bezier(.23,1,.32,1)` for UI, `--ease-cine cubic-bezier(.16,1,.3,1)` for the title rise.
One authored moment per beat. Gate entrance in CSS (waits for the plate); the Begin sunrise is a GSAP timeline (2.6 s).
Reduced motion: opacity only, same sequence.
