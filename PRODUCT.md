# Product

<!-- impeccable:product-schema 1 -->

All facts below come from `BRIEF.md` (18 Dec 2026). Interview skipped at Ian's request ("don't ask questions the brief answers").

## Platform

web

## Users
- **Dad**, the one reader who matters. He opens it from a WhatsApp link on his phone on his birthday. Not a tech audience. One go-through, probably more than once.
- **The family** (Ian, Immortal, Xavier and others) come back to add photos and videos behind a family passcode.
- **Ian** curates through `/admin`.

## Product Purpose
A birthday gift: a scroll-driven film that starts with a golf drive at sunrise, drops the ball into the hole, and carries it through an underground gallery of family memories, ending in a letter from his sons. Success means Dad feels it was made for him and finishes the letter.

## Positioning
Nothing like it exists: it uses his sport, his morning ritual and his family's own memories. It is a gift, not a product.

## Capabilities and Constraints
- Next.js 16, R3F, GSAP + Lenis, Cloudinary, Firestore Admin SDK, Vercel.
- Phone first (390×844), 60 fps on a mid-range Android phone. Reduced motion or no WebGL gets a calm 2D version.
- Any number of memories (0–200) must look intentional.
- Music only after a tap.

## Brand Commitments
- **Words are sacred**: the title, sub line, letter, signature and captions are verbatim from BRIEF.md §3.
- Expensive, warm, calm, real: a film, not a game. No neon, no purple, no glass.

## Evidence on Hand
- `assets-source/golf_draft_shot1-2.mp4` (the drive)
- 7 photos and captions (`legacy/photo1–7.jpg`)
- The letter text

## Product Principles
1. The memories are the light: everything else recedes.
2. Scroll alone works. Everything else is a bonus.
3. Never broken: missing media, zero memories or slow networks still look deliberate.
4. Restraint over spectacle: fewer, better moments.

## Accessibility & Inclusion
AA contrast, visible focus, 44 px targets, `prefers-reduced-motion` respected, Lighthouse a11y 100.
