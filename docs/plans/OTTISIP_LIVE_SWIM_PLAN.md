# OttiSip Step 1.5 — Lifelike 60fps Live2D-Style Swimming & Full Otter Behaviors Plan

**Status:** LOCKED by Coordinator (Antigravity)  
**Scope:** `frontend/` only (zero backend/API changes).

## 1. Problem Statement
- Our new Waterllama/Ghibli studio-illustrated WebP pets (`sea_otter-swim.webp`, `sea_otter-float.webp`, `axolotl-swim.webp`, `seal-swim.webp`, `penguin-swim.webp`, `capybara-swim.webp`) look adorable, **BUT**:
  1. Rendering them as a single static `<image>` inside SVG makes them slide stiffly like a rigid cardboard cutout (no tail swish, no spine undulation, no organic swimming propulsion).
  2. The 6 lifelike behaviors the user loved (`glide_arc` + barrel roll, `backstroke_float` holding clam shell, `dive_swoop` + surface breach splash, `shore_sit` on a cozy sandbank, `dock_jump` leaping off a wooden dock with splash, and `pair_play` synchronized mate play) plus the 5 one-tap interaction pills (`Vuốt ve`, `Lượn sóng`, `Bơi ngửa`, `Lên bờ cát`, `Nhảy cầu`) were removed in Step 1.
  3. At 0%–10% hydration, `levelY` only left a thin 16% water strip, leaving almost no vertical depth for swimming/diving.
  4. Next.js static prerendered pages (`/`, `/app`, `/studio`) sent `Cache-Control: s-maxage=31536000`, causing Cloudflare/browsers to serve stale HTML after updates.

## 2. Locked Technical Architecture

### 2.1 Real-Time 60fps 2D Mesh-Deformed Swimming (`components/swim/LivePetCanvas.tsx`, `≤ 260` lines)
- Render the swimming pets on a **HiDPI Retina `<canvas>`** (`devicePixelRatio` capped at `2`) layered cleanly between the back water/seabed and the translucent front wave!
- **28-Strip Progressive Spine & Tail Sine-Wave Deformation (Live2D / Spine2D technique):**
  - Preload `/pets/${species}-swim.webp` (and `/pets/sea_otter-float.webp`) into an in-memory `Map<string, HTMLImageElement>` cache (zero flicker on re-render).
  - For each swimming pet, slice the sprite horizontally into `N = 28` vertical strips (`u = 0` at head/nose → `u = 1` at tail tip, with `1px` overlap to prevent subpixel seams).
  - Apply a **progressive traveling wave along the body** per species:
    - `dy(u) = amp * Math.pow(u, 1.65) * Math.sin(u * freq - swimPhase)` (head stays steady and expressive while torso curves smoothly and the tail/hind flippers whip naturally!)
    - Subtle `scaleY` breathing/kick stretch (`1 + 0.04 * Math.sin(swimPhase)`) and subtle vertical stroke bob (`Math.sin(swimPhase * 2) * 2.5px`).
    - Species-tuned kinematics:
      - `sea_otter`: supple S-wave (`amp: 11, freq: 5.2, speed: 6.2`) + switches smoothly to `sea_otter-float.webp` when `mode === "float"` (rocking gently on the waves with subtle paw/shell bob, zero tail whip!).
      - `axolotl`: rapid silky finned-tail flutter (`amp: 13, freq: 6.4, speed: 7.4`) with gentle head gill pulse.
      - `seal`: sleek smooth torpedo undulation (`amp: 10, freq: 4.8, speed: 5.8`).
      - `penguin`: agile underwater wing-flight bounce (`amp: 8.5, freq: 4.2, speed: 7.0`) + playful swoops.
      - `capybara`: calm buoyant surface paddle (`amp: 6.5, freq: 4.0, speed: 4.6`, stays near surface band with yuzu upright!).
  - **Soft Underwater Shadow & Wake Ribbons:**
    - Subtle curved translucent white wake trails (`2` fading sine ribbons behind the tail tip when swimming fast/gliding/diving!) and gentle iridescent rising bubble particles spawned from the nose & tail!
  - **Pair Mate:** Drawn on the same Retina canvas (`scale * 0.85`, cute sakura blossom badge near ear, phase-shifted stroke `+1.2 rad`, swims smoothly behind/beside leader, holds paws side-by-side when floating, takes alternating dock jumps!).
  - **Shop Accessories:** Clean vector canvas overlays (sunglasses, headphones, bucket hat, leaf crown, boba float) tracking the head/torso anchor cleanly!

### 2.2 Cozy Sand Shore, Wooden Jumping Dock & Full 6 Lifelike Behaviors (`components/swim/useSwimEngine.ts` + `Lagoon.tsx`, `≤ 340` lines each)
- **Lagoon Depth (`lib/ottisip/swim-math.ts`):** Raise base water floor from `0.16` → **`0.34`** (0% = lush 34% pool, 100% = 86% brim) so pets always have ample depth to dive, swoop, and breach!
- **Cozy Mini Sand Shore (left edge) & Wooden Jumping Dock (right edge):** Rendered cleanly inside `Lagoon.tsx` right at the waterline (repositioned smoothly with the water surface or resting on the left/right edges so they look natural in all 5 habitats — subtle warm wood dock pilings & sandy cove bank!).
- **6 Rich Autonomous & On-Demand Behaviors:**
  1. `cruise` — silky organic figure-8 swimming with natural turns & speed variations.
  2. `glide` — graceful curved swoop + playful 360° barrel roll / underwater loop with swirling bubble ribbon!
  3. `dive` — deep downward plunge toward the seabed followed by an energetic upward **surface breach** (pops cleanly slightly above the wave crest with splash droplets & expanding ripple rings!).
  4. `float` — flips smoothly onto back at the water surface (Otti uses `sea_otter-float.webp` hugging pink clam shell!), rocking peacefully on the waves.
  5. `shore` — swims over to the cozy sandy shore ledge, hops gently onto the sandbank, sits breathing peacefully with happy heart/blush pulse, then slides back into the water after ~6–8s.
  6. `dock` — zero-delay swim to the wooden dock on the right, hops onto the planks (`0.35s`), performs a joyful parabolic **dock leap** into the lagoon with a BIG 12-droplet splash burst & wave shockwave (`energy = 2.8`)!
  - Plus `gulp` (darts to surface, gulps 3× with splash whenever user pours a drink!) and `pet` (happy bounce, blush hearts, golden sparkles & `pet()` SFX when user taps pet or clicks `Vuốt ve`!).
- **5 Clean One-Tap Action Pills (`HomeLagoon.tsx`):**
  - Tucked neatly as a translucent floating pill strip directly above `PourDock` (compact, wraps cleanly on 390px mobile, bilingual VI/EN):
    `🤲 Vuốt ve` · `🌊 Lượn sóng` · `🐚 Bơi ngửa` · `🏖️ Lên bờ cát` · `🤸 Nhảy cầu`
  - Keep `HomeLagoon` header `%` nicely padded (`pt-4 sm:pt-6`, `text-5xl sm:text-6xl`) so the percentage NEVER clips on any desktop or mobile viewport!

### 2.3 Zero Stale Cache (`frontend/next.config.ts`)
- Add `async headers()` returning `Cache-Control: no-store, must-revalidate` on `/`, `/app`, `/studio` so Cloudflare Tunnel & browsers ALWAYS load the latest build immediately!

## 3. Verification Criteria (Round 3 Audit)
1. Retina `<canvas>` renders all 5 species + `sea_otter-float.webp` with smooth 28-strip tail/body undulation at 60fps (`dt` clamped ≤ 50ms, pauses when tab hidden, zero React state per frame).
2. All 5 one-tap action buttons (`Vuốt ve`, `Lượn sóng`, `Bơi ngửa`, `Lên bờ cát`, `Nhảy cầu`) respond immediately with zero delay, trigger authentic motion + splash/hearts, and never trap the pet off-screen.
3. Pair Mate swims smoothly alongside leader, floats side-by-side, and never crashes when toggling `paired`.
4. `levelY` base pool 34% gives plenty of swim depth even at 0%–10% hydration; `sim.test.ts` + `tsc --noEmit` + `next build` pass `0` errors.
5. `Cache-Control: no-store, must-revalidate` verified on `/app` and `/studio`; mobile 390px zero horizontal overflow (`scrollWidth <= 390`).
