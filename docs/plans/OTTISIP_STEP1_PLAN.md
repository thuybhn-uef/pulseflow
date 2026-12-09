# OttiSip Step 1 — Rebrand, 2D Swimming Lagoon & Live Activity Studio (Round 1 Plan)

Status: **DRAFT from Claude (Planner), Round 1.** No code changed. The Coordinator locks this file, then Round 2 starts.
Base: `fd8b1fa` (V14). Scope: `frontend/` only. **No backend, DB or API contract change** (see §8 for the two contract notes).

---

## 0. Decisions locked by this plan (read first)

| # | Decision | Why |
|---|---|---|
| D1 | `/studio` runs a **local simulation**: it is seeded read-only from `GET /live-activity` + `GET /dashboard` (fallback `SAMPLE_LIVE` when the BFF is down), and the +250/+200/+350/Reset buttons change **only local state**. | The old demo "Reset" called `POST /day/reset` and wiped the real day. A design sandbox must not pollute the real log, burn rate limits (§9.1) or pay shells. Real logging stays on `/app`. |
| D2 | Pet / Pair Mate switching in `/studio` is local preview, no purchase. | Choosing a design must not need shells or a login. |
| D3 | Swimming = **SVG + one `requestAnimationFrame` loop per scene, writing transforms to refs** (no React state per frame). `framer-motion` (already installed) only for UI springs and island morphing. **No new dependencies.** | 60fps on mid-range phones; no canvas/WebGL needed for 1–2 pets. |
| D4 | WebGL/Three.js leaves `/app`. `DreamWorld`, `Aquarium3D`, the Focus tab, soundscapes and the eye-break UI are **unlinked** from `/app`; their files are deleted in a separate cleanup commit only if `grep` shows zero importers (see §4.4). | User asked to drop the clunky low-poly spheres and the 4-tab clutter. |
| D5 | Hydration safety (contract §10.1) is shown on `/app` exactly as today, and `/studio`'s simulation re-implements the same tier rules locally, so the designs show what a warning looks like on the Island / Lock Screen. | Safety stays 100%; designers see the warning state too. |
| D6 | Local storage keys (`pulseflow-lang`) and the `pf_session` cookie are **not renamed**. | Renaming silently resets users' language and session. Only user-visible text is rebranded. |
| D7 | `+200ml Coffee` = `ca_phe_sua_da` (default 200 ml, factor 0.85, 150 mg). `+350ml Electrolyte` = `electrolyte` (factor 1.05). Factors come from `lib/sample.ts` `SAMPLE_CATALOG`, not new constants. | Reuse; matches contract §2.1. |

---

## 1. What exists and is reused (inspection results)

| Existing piece | File | Reused as |
|---|---|---|
| BFF client, envelope, `BffError`, auth, export, delete | `lib/bff.ts` | unchanged (only 2 error strings rebranded) |
| All view-model types, `HydrationSafety` | `lib/types.ts` | unchanged |
| Write orchestration (`run`, `logDrink`, `onShop`, `onAccessory`, `checkIn`, `buyFreeze`, `claimQuest`, `onExportData`, `onDeleteAccount`, OAuth greeting, 60 s refresh) | `components/studio/PulseFlowStudio.tsx` L26–315 | **moved** into `components/ottisip/useOttiSip.ts` (logic copied verbatim minus focus/eye/task code) |
| Safety banner + `hydrationSafety()` fallback for pre-V13 BFF | `components/studio/HeroCards.tsx` L137–200 | **moved** to `components/ottisip/SafetyNotice.tsx` |
| `DrinkPicker` (private) | `HeroCards.tsx` L220+ | **exported** and reused by `PourDock` "More drinks" |
| Species/habitat/pair/accessory catalog (bilingual) | `components/companion/catalog.ts` | unchanged; single source for 5 pets, mates, 6 accessories, 5 habitats |
| Head rig: `SpeciesFace`, `SpeciesBackHead`, `SpeciesTail`, `Eyes`, `Accessory`, `LOOKS`, `INK` | `components/companion/PetParts.tsx` | reused inside the new swimming body (faces stay identical to the shop art) |
| `OttiSvg` / `OttiAvatar` | `components/companion/PetSvg.tsx` | still used by shop cards, landing, island avatars |
| `HABITAT_THEME` + kelp/fish | `components/companion/Tank.tsx` | **export** `HABITAT_THEME` (one word) so the Lagoon tints per habitat |
| `CoveShop`, `ProgressionStrip`, `StreakShieldCard`, `Timeline`, `HydrationCard`, `CaffeineCard`, `WeeklyStreak`, `SettingsDrawer`, `Toasts`, `ShareCardModal`, `AccountMenu`, `LangSwitch`, `LoadingOrError`, `GuestLock`, `MobileTabBar` | various | reused as-is in the new shell |
| SFX `pour()`, `pet()`, `chime()` | `lib/audio.ts` | reused (pour on log, pet on tap, chime on goal) |
| `IPhoneFrame`, `DynamicIsland`, `PhoneStudio` | `components/phone.tsx` (494 lines) | **left alone** for `landing.tsx`; the studio gets its own new files |

---

## 2. Brand & logo

### 2.1 Names and strings
- Product: **OttiSip**. Tagline EN "Sip with Otti, your water buddy" / VI "Uống nước cùng Otti".
- `lib/ottisip/brand.ts` (~15 lines): `BRAND = { name: "OttiSip", teal: "#14B8A6", deep: "#0B5563", foam: "#E6FBF8", otter: "#9A6B47", muzzle: "#F3E3CF", ink: "#2B1A10" }`.
- Wordmark: Sora 700, "Otti" in ink `#1F2A33`, "Sip" in teal `#0E8A9D`, letter-spacing −0.01em.

### 2.2 Logo anatomy (viewBox `0 0 64 64`, one source, three render sizes)
1. **Droplet**: `M32 4 C32 4 12 27 12 40 A20 20 0 0 0 52 40 C52 27 32 4 32 4 Z`. Fill linear gradient top→bottom `#7DE3D6 → #14B8A6 → #0E8A9D`.
2. **Water line inside droplet**: wave path at y≈30 (`M13 31 q5 -3 9.5 0 t9.5 0 t9.5 0 t9.5 0`), upper part lighter (`#B8F1E9` at 60%) so it reads as a *filled glass of water*.
3. **Highlight**: white crescent at upper-left (`opacity .55`), the classic droplet shine.
4. **Otti face** in the lower half: round ears r3.5 at (21,33)/(43,33) `#9A6B47`; head circle r12.5 at (32,43) `#9A6B47`; muzzle ellipse (32,47) rx8 ry5.5 `#F3E3CF`; nose rounded triangle `#2B1A10` at (32,44.5); eyes r1.9 at (27,40)/(37,40) with 0.7 white glint; "w" smile; blush ellipses `#F9A8B8 .7` at (22.5,46)/(41.5,46).
5. **Sparkles**: two 4-point stars (top-right at (50,12) r4, small at (56,22) r2) in `#FFF6C9`.

Size rules (component prop `size`):
- **≤ 20px (favicon)**: droplet + water line + ears/head/muzzle/eyes only. No sparkles, whiskers, blush, highlight. Strokes none (fills only) so it doesn't blur.
- **40px (header)**: everything except the small sparkle.
- **≥ 64px / 180px (app icon)**: full art on a full-bleed square, gradient `#0B5563 → #14B8A6` (iOS applies its own squircle mask, so no rounded corners in the PNG), droplet scaled to 78% and centred, soft drop shadow `rgba(0,0,0,.18)`.

Files:
- `components/ottisip/OttiSipLogo.tsx` (~90): `<OttiSipLogo size withWordmark? tile? />` — inline SVG, `useId()` for gradient ids (several logos per page).
- `app/icon.svg` (rewrite, ~1 line): 64×64 tile variant, favicon rules.
- `app/apple-icon.tsx` (~25, new): Next `ImageResponse` 180×180 rendering the tile SVG as a data-URI `<img>`.
- `app/layout.tsx`: metadata title "OttiSip — Sip with Otti", description, `themeColor "#E6FBF8"`.

### 2.3 Rebrand sweep (user-visible text only)
`grep -rn PulseFlow frontend/src` currently hits 22 files (vi.ts 24, en.ts 13, legal.tsx 10, landing.tsx 5, StudioHeader 5, …). All visible copy → OttiSip, including `bff.ts` network error, export filename `ottisip-data.json`, page metadata on `/login /register /privacy /terms /app`. **Not renamed**: identifiers in code (`PulseFlowStudio` is deleted anyway), storage keys, cookie, `LandingViewModel.brand.name` type (§8). Acceptance: `grep -rni pulseflow frontend/src` returns only storage-key/type lines that are listed in a comment.

---

## 3. Organic 2D Swimming Companion Engine (`components/swim/`, `lib/ottisip/`)

### 3.1 Loop and performance rules
- `lib/ottisip/useRafLoop.ts` (~50): one rAF per scene; `dt` clamped to 50 ms; paused when `document.hidden` or the scene is off-screen (`IntersectionObserver`); with `prefers-reduced-motion` it renders one static pose and stops.
- Each frame writes `transform` attributes on ≤ 12 refs per pet + 3 wave `d` strings. **No `setState` in the loop.** No SVG `filter: blur` in animated layers (expensive on iOS Safari); glow = pre-baked radial gradients.
- Small surfaces in `/studio` (widget, island, lock screen) use `MiniLagoon`: CSS-keyframe waves + one pet, so the studio never runs more than 2 rAF loops at once (main preview + nothing else; gallery thumbnails are static).

### 3.2 Pure math (`lib/ottisip/swim-math.ts`, ~120, no React, no `@/` imports)
- `figure8(t, A, B) → {x: A·sin t, y: B·sin 2t}`; heading `atan2(dy, dx)`; body faces travel direction (`scaleX = sign(dx)`, eased over 250 ms so turns don't snap).
- `arcGlide(from, to, u)`: quadratic Bézier, ease-in-out, used for "dart to surface" and "dive".
- `spring(x, v, target, k=120, c=18, dt)`: critically-damped-ish step for water level, pet position and mate follow.
- `waveY(x, t, layer)`: sum of two sines `a1·sin(kx + ω1t) + a2·sin(1.7kx − ω2t)`; 3 layers (back/mid/front) with amplitudes 6/4/3 px, speeds 0.6/0.9/1.3.
- `wavePath(width, levelY, t, layer, points=24)`: SVG path string for one wave layer.

### 3.3 Behaviour state machine (`components/swim/useSwimEngine.ts`, ~200)
States and triggers:
| State | Motion | Trigger |
|---|---|---|
| `cruise` | figure-8 with random A/B every loop, period 9–14 s, paddling 2.2 Hz, tail swish 1.4 Hz | default |
| `glide` | arc to a random point, paws tucked (no paddle) for 1.2 s | random every 6–10 s |
| `gulp` | arc to surface, 3 gulps (head dip ±6°, cheek scale 1.08), **splash burst** + ring ripple at surface, `pour()` already played by the shell | `gulpKey` increments (a drink was logged) |
| `float` | belly-up on the surface (rotate 180° about the body axis = flip `scaleY`), paws on chest, slow bob 0.25 Hz | idle > 20 s, mood `hydrated`/`resting`, or water ≥ 100% |
| `loop` | one 360° loop-de-loop + `chime()` (once per day, guarded by key) | goal reached **and** safety `ok` |
| `slow` | float near the bottom, speech bubble "Slow down a little 🫧" | safety `pacing_fast`/`overhydration_*` — no celebration, no hearts (matches `rewardPaused`) |
| `thirsty` | swims low, slower (0.7×) | water < 30% |

Always-on micro-motions: blink every 2.5–5 s (eyelid scaleY 1→0.1→1 in 120 ms), 2 blush hearts float up on tap (`pet()` SFX), bubble trail every 1.5 s from the mouth.

**Pair mate**: second `SwimPet` driven by the same engine instance as a follower: target = leader position delayed 0.6 rad of phase, offset (−38 px, +14 px), scale 0.85, paddle phase +π/2 (synchronised stroke). On `float` both float side by side holding paws (mate rotates toward leader). Rendered only when `companion.pairedSpecies` includes the active species (or the studio toggle is on).

### 3.4 Pet art (`components/swim/`)
- `SwimPet.tsx` (~200): `<g>` tree: `body` (torso ellipse, species colour from `LOOKS`), `limbs` (from `SwimLimbs`), `head` (reused `SpeciesBackHead` + `SpeciesFace` + `Eyes` + head `Accessory`), body `Accessory` layer. Props: `species, accessory, mood, mate?: boolean, refs` (engine-owned). The head stays upright-ish (counter-rotates 60% of body pitch) so the face is always readable, the Brownie/Waterllama trick.
- `SwimLimbs.tsx` (~180): per species, horizontal pose:
  - sea_otter: 4 small paws + flat rudder tail; back-float pose holds a shell.
  - axolotl: 3+3 frilly gills that wave (phase-shifted), 4 tiny legs, finned tail.
  - seal: 2 fore-flippers (paddle), fused hind flippers (swish vertical).
  - penguin: 2 wings as flippers (big strokes), feet trailing.
  - capybara: 4 legs doggy-paddle, nose above water in `cruise` (capybaras swim at the surface — engine clamps its y to the top band).
- `SwimFx.tsx` (~120): `SplashBurst` (8 droplets on ballistic arcs, 600 ms), `RippleRing`, `Hearts`, `BubbleTrail`, `SpeechBubble`. CSS/framer, keyed by counters.
- Accessories: all 6 reuse `Accessory` from `PetParts` (`boba_float` renders as a ring around the torso when floating).

### 3.5 Lagoon scene (`components/swim/Lagoon.tsx`, ~220)
Layers back→front: sky/glass gradient (habitat `sky`) → back wave → caustic light (5 blurred-edge radial-gradient blobs drifting with CSS transforms, `mix-blend-mode: screen`) → floor decor (habitat kelp/coral/lotus/bamboo/aurora reused from `Tank.tsx` theme colours) → pets → rising bubbles (CSS keyframes) → mid wave → front translucent wave (`over` colour) so a diving pet is genuinely under water.
- Water level: `levelY = H · (1 − clamp(pct, 4, 100)/100 · 0.86)`, spring-eased toward target; above 100% the level stops at the brim and a gentle foam band appears (no overflow animation that rewards over-drinking).
- `MiniLagoon.tsx` (~90): same look, CSS-only, for widgets/island/lock screen.

---

## 4. Minimal `/app` shell (`components/ottisip/`)

### 4.1 Layout
```
┌ AppHeader ─ [OttiSip logo] ······ [🐚 120] [Island Studio ↗] [⚙] [VI|EN] [Account] ┐
│                                                                                    │
│  HOME: full-bleed Lagoon (min(100dvh − header − tabbar, 760px))                    │
│     top centre:  64%   ·  1,600 / 2,500 ml   (Sora, tabular)                       │
│     top right:   [Check-in ✓ day 3] pill                                           │
│     SafetyNotice banner (only when status ≠ ok)                                    │
│     pets swimming · tap pet = pet() + hearts                                       │
│     bottom PourDock: [ +250 ml 💧 (primary) ] [☕ +200] [⚡ +350] [More…]             │
│                                                                                    │
└ MobileTabBar (<lg) / top segmented (≥lg):  Otti · History · Cove ──────────────────┘
```
- **Home**: `HomeLagoon.tsx` (~200) + `PourDock.tsx` (~140, "More…" opens the existing `DrinkPicker` sheet incl. back-dating and custom caffeine/sugar) + `SafetyNotice.tsx` (~70).
- **History**: `HistoryView.tsx` (~80): `ProgressionStrip` (check-in + quests), `HydrationCard`, `CaffeineCard`, `WeeklyStreak`, `Timeline` (undo + settings save). Same props as today.
- **Cove**: `CoveView.tsx` (~70): `CoveShop` + `StreakShieldCard` + Share card button.
- **Header**: `AppHeader.tsx` (~120): logo+wordmark → `/app`; "Island Studio" `<Link href="/studio">` (1 click, icon `Smartphone`, label hidden < 400px but `aria-label` kept); settings opens `SettingsDrawer`; `LangSwitch`; `AccountMenu` (login/logout/export/delete, unchanged).
- Shell: `OttiSipApp.tsx` (~200) + data hook `useOttiSip.ts` (~300, see §1). `app/app/page.tsx` imports `OttiSipApp`.

### 4.2 Retired from the main screen (backend untouched)
| Retired UI | What replaces it / what's kept |
|---|---|
| Focus tab, Top 3 tasks, timer, soundscape mixer, Focus aquarium | gone from `/app`; endpoints stay for future |
| Eye-break countdown, desktop alerts bar, break nudge | gone; the island no longer shows eye minutes — it shows next sip (`nextDrinkReminderMin`) |
| 3D Dream World + Aquarium3D (Three.js) | replaced by the 2D Lagoon |
| RhythmCard "energy score" hero | % + ml of water is the hero; caffeine stays in History |
| Demo "Simulate" + `resetDay` button on `/app` | moved to `/studio` as a local simulation (D1) |
| Shop's 3D `OttiAquarium` preview (shop.tsx imports it) | shop preview uses `MiniLagoon` + `SwimPet` so `/app` loads zero WebGL |

**Kept 100%**: safety banner + no celebration when `rewardPaused`, check-in & streak shields (member-only → `onRequireAuth` for guests, same copy), quests, Cove shop (species/habitat/accessory/pair), auth modal & OAuth greeting toast, export JSON, delete account, 401 → auth modal, 429 toast, 60 s refresh, `pour()`/`pet()`/`chime()` gated by `settings.soundEnabled`.

**Quest edge case (needs Coordinator ruling, §8):** `focus` and `wellness` daily quests can no longer be completed from the UI. Plan: `HistoryView` shows only `checkin` and `hydration` quests; others are hidden, not shown as failed.

Settings drawer: hide eye-break interval and focus fields (`Modals.tsx` edit, rows removed); keep water goal, caffeine limit, wake/sleep, reminder interval, sound, Live Activity toggle.

### 4.3 Responsive
- 390px: Lagoon is `100vw` wide, no horizontal padding; overlay text has 16px insets plus `env(safe-area-inset-*)`; PourDock buttons ≥ 44×44 px, 4 buttons fit in 358px (primary 1.6fr, others 1fr). Header hides the Studio text label below 400px.
- ≥ lg: Lagoon max 1200px wide, rounded 32px card; History/Cove keep their existing 2-column grids.

### 4.4 Dead-code cleanup (separate commit, after `next build` is green)
Candidates: `studio/PulseFlowStudio.tsx`, `studio/FocusTab.tsx`, `studio/FocusStage.tsx`, `studio/SoundscapeMixer.tsx`, `lib/useSoundscape.ts`, `lib/soundscapes.ts`, `lib/audio-buffers.ts`(if only soundscapes use it), `dream/*`, `dream-world.tsx`, `scene3d/*`, `aquarium3d.tsx`, `companion/OttiAquarium.tsx`, `desk.tsx` parts. Rule: delete a file only when `grep -rn "<module path>" frontend/src` shows no importer (landing still imports `phone.tsx` → keep). If all of `scene3d/` goes, remove `three` + `@types/three` from `frontend/package.json`. Do **not** commit the root `package-lock.json` (currently untracked).

---

## 5. Apple HIG Live Activity Studio (`/studio`)

### 5.1 Page layout
`app/studio/page.tsx` (~10) → `components/livestudio/LiveStudio.tsx` (~220).
```
Header: [OttiSip logo] Live Activity Studio · Step 1        [← Back to app] [VI|EN]
┌───────────── iPhone 18 mockup ─────────────┐  ┌── Controls ──────────────────────┐
│ Surface: Dynamic Island | Lock | Widget     │  │ Surface  (segmented)            │
│ live preview of the selected design        │  │ Design   A · B · C               │
│                                             │  │ Island   Minimal·Compact·Expanded│
└─────────────────────────────────────────────┘  │ Simulate +250💧 +200☕ +350⚡ ⟲0% │
Gallery: 3×3 static grid (Design × State) or     │ Pet  Otti Loti Mochi Pino Capi   │
3 lock / 3 widget thumbnails – click to select   │ Pair Mate  ◯                      │
                                                 │ ★ Favorite summary card          │
                                                 └──────────────────────────────────┘
```
Mobile 390: phone on top (scaled), controls stacked under it, gallery scrolls horizontally inside its own container (`overflow-x:auto`, page itself never overflows).

### 5.2 iPhone 18 hardware frame (`IPhone18Frame.tsx`, ~120)
- Logical screen **393 × 852 pt**, display corner radius 55, titanium band 10px (`#8E9196 → #5B5E63 → #A7AAAF` gradient, 1px inner highlight), black bezel 3px.
- Buttons: left Action button (y 116, h 30) + volume up/down (y 170/226, h 52); right side button (y 196, h 86) and Camera Control (y 396, h 40, flush sapphire look).
- Status bar: "9:41" left, signal/5G/battery right, both outside the island zone. Home indicator 134×5 at bottom 8.
- Scaling: rendered at 393×852 and scaled with `transform: scale(s)` where `s = min(1, containerWidth / 413)` from a small `ResizeObserver` hook; the wrapper reserves `852·s` height so nothing overlaps.

### 5.3 Island geometry & morph (`livestudio/geometry.ts` ~50, `IslandShell.tsx` ~150)
HIG-based constants (pt = CSS px at scale 1):
| State | Size | Radius | Content rule |
|---|---|---|---|
| Resting pill (sensor) | 126 × 37, top 11 | 18.5 | no content over the camera/sensor zone |
| Compact | 126 + leading + trailing; leading/trailing slots **≤ 62 wide**, total ≈ 250 × 37 | 18.5 | one glyph/number each side; text ≥ 12pt semibold; nothing in the centre 126 |
| Minimal | detached circle **37 × 37** to the right of the pill (gap 6) — the multi-activity case | 18.5 | single glyph or ring, no text longer than 3 chars |
| Expanded | **371 × 160** (screen width − 2·11), top 11 | 44 (concentric with the display corner 55 − 11) | regions: leading (top-left), trailing (top-right), center (below sensor, 1 line), bottom (actions); inner padding 18 horizontal, 14 top; nothing under the sensor's 126×37 |

- Morph: framer `layout` on the black container, spring `{stiffness: 420, damping: 34, mass: 0.9}`; content crossfades with `opacity + blur(4px) + scale .94` and is staggered 60 ms after the shape, matching Apple's "shape first, content follows".
- Interaction mimics iOS: **tap** = compact ↔ minimal demo toggle via controls; **long-press 400 ms or click-and-hold** = expand; tap outside expanded = collapse. Segmented control sets the state directly (keyboard accessible, `aria-pressed`).
- Text: SF-like stack `-apple-system, "SF Pro Text", Inter`; numbers `tabular-nums`; contrast ≥ 4.5:1 on black.

### 5.4 Three Dynamic Island designs (`livestudio/islands/DesignA|B|C.tsx`, ~180 each)
Each file exports `{ Minimal, Leading, Trailing, Expanded }` taking `SimState`.

**Design A — "Otti Glass"** (literal, glanceable)
- Compact leading: mini glass 18×24 with water fill at % (CSS wave). Trailing: `64%` teal `#5EEAD4`.
- Minimal: droplet glyph filled bottom-up to %.
- Expanded: leading = pet avatar swimming in a 56×56 `MiniLagoon` circle; trailing = `1.6 / 2.5 L`; center = "Next sip in 12 min" (or safety line); bottom = wave progress bar + two capsule buttons `+250 ml` `+200 ☕` (become App Intents in Step 2).

**Design B — "Ring Pulse"** (data-forward)
- Compact leading: 22px progress ring with droplet. Trailing: next-sip countdown `12m` (`Number→t.min()` for VI).
- Minimal: the ring alone.
- Expanded: leading big 64px ring with % inside; trailing column: ml / goal, caffeine `150 mg`, streak `🔥 3`; center: mood line; bottom: 3 chips `+250 💧 +200 ☕ +350 ⚡`.

**Design C — "Pet Peek"** (character-first, Brownie style)
- Compact leading: species face (OttiAvatar crop 24px) with blush on drink. Trailing: `1.6L`.
- Minimal: species face inside a thin % ring.
- Expanded: whole width is a 335×84 `MiniLagoon` strip with the pet (+ mate) swimming at the real water level; leading/trailing overlays `64%` and goal; bottom: single wide `+250 ml` capsule + safety text when needed.

All three: when safety ≠ ok the accent turns amber `#F59E0B`, the "+" buttons stay enabled (logging is honest), celebrations are suppressed; at 100% a one-time sparkle.

### 5.5 Three Lock Screen Live Activities (`livestudio/LockScreens.tsx`, ~260)
Banner **361 × ≤160 pt**, radius 24, inset 16 from screen edges, placed under a lock-screen clock (9:41, date) on a wallpaper.
1. **Frosted Liquid Glass**: `backdrop-filter: blur(24px) saturate(160%)`, white 18% fill, 1px top specular highlight + inner edge gradient, refraction tint from wallpaper; left pet in `MiniLagoon` circle, center % + ml/goal + wave bar, right `+250` glass button.
2. **Deep Ocean**: navy `#04223A → #0B5563`, animated caustic glow, big ring left, text right, bubble particles.
3. **Warm Cream**: cream `#FFF8EC`, ink text, illustrated glass filling with the pet peeking over the rim, terracotta accent for coffee.
Each shows the safety line when status ≠ ok, and an "Updated 9:41" timestamp (HIG: Live Activity must stay current).

### 5.6 Three Home Screen small widgets (`livestudio/Widgets.tsx`, ~240)
Size **170 × 170**, radius 22, on a home grid (4 columns of app icons incl. the OttiSip icon, dock).
1. **Rising Wave**: full widget is water rising to %, pet swimming (MiniLagoon), `64%` top-left.
2. **Radial Ring**: 120px ring, % centre, "1.6 / 2.5 L" below.
3. **Quick-Pour**: 2×2 grid: % tile + `+250 💧`, `+200 ☕`, `+350 ⚡` tap targets (interactive widget, iOS 17 App Intents in Step 2).

### 5.7 Simulation (`lib/ottisip/sim.ts`, ~130, pure)
```ts
type SimState = { goalMl; rawMl; effectiveMl; caffeineMg; lastHourMl; species; paired; streakDays; nextSipMin };
type SimAction = { type: "drink"; drink: "water"|"coffee"|"electrolyte" } | { type: "reset" } | { type: "species"; s } | { type: "pair"; on };
simulate(state, action): SimState;   seedFromLive(live, dash?): SimState;   safetyOf(state): HydrationSafetyLevel;
```
- Drink adds raw ml, `effective += ml × factor` (factors from `SAMPLE_CATALOG`), coffee adds 150 mg; every drink counts toward `lastHourMl` (studio assumes all taps are within the hour, so 5 × +250 shows `pacing_fast` – a deliberate demo of the warning).
- Safety tiers mirror contract §10.1 exactly: `dailyCaution = max(3500, round(goal·1.5))`, `dailyHigh = max(4500, round(goal·2))`, hourly > 1000 → `pacing_fast`.
- Reset sets everything to 0 (local only).
- `pct = round(effective/goal·100)`, displayed capped at 100 (raw ml keeps counting).
- Check: `lib/ottisip/sim.test.ts` with `node:test` (Node ≥ 22 type stripping; `sim.ts` uses only relative type-only imports) covering: water ×3 → 750/30%, coffee effective 170 + 150 mg, 5×water → `pacing_fast`, reset → 0, goal 2000 caution threshold 3500.

### 5.8 Controls and favourite (`SimControls.tsx` ~170, `PickSummary.tsx` ~110, `DesignGallery.tsx` ~120)
- Buttons: `+250 ml Water`, `+200 ml Coffee`, `+350 ml Electrolyte`, `Reset 0%`; each plays `pour()` (respects a local mute toggle) and bumps `gulpKey` so the pet gulps in every surface.
- Pet chips for all 5 species (names from `SPECIES_INFO`), Pair Mate switch (mate name from `PAIR_INFO`).
- Favourite card: three selects (Island A/B/C, Lock 1/2/3, Widget 1/2/3), current pick shown with mini thumbnails, persisted in `localStorage["ottisip-studio-pick"]` (JSON, validated on read), plus **"Copy for Step 2"** button → `navigator.clipboard.writeText` of `{island, lock, widget, species, paired}` with a toast.
- Gallery: all 9 island combos (3 designs × 3 states) as static scaled thumbnails (reduced motion, no rAF), click = select. Same for 3 lock + 3 widget when that surface is active.

---

## 6. File plan (every file ≤ 450 lines)

**New**
| File | ~Lines | Owner |
|---|---|---|
| `lib/ottisip/brand.ts` | 15 | Claude |
| `lib/ottisip/swim-math.ts` | 120 | Claude |
| `lib/ottisip/useRafLoop.ts` | 50 | Claude |
| `lib/ottisip/sim.ts` | 130 | Claude |
| `lib/ottisip/sim.test.ts` | 70 | Claude |
| `lib/i18n/ottisip.en.ts` / `ottisip.vi.ts` | 160 each | Claude |
| `components/ottisip/OttiSipLogo.tsx` | 90 | Claude |
| `components/ottisip/useOttiSip.ts` | 300 | Claude |
| `components/ottisip/OttiSipApp.tsx` | 200 | Claude |
| `components/ottisip/AppHeader.tsx` | 120 | Claude |
| `components/ottisip/HomeLagoon.tsx` | 200 | Claude |
| `components/ottisip/PourDock.tsx` | 140 | Claude |
| `components/ottisip/SafetyNotice.tsx` | 70 | Claude |
| `components/ottisip/HistoryView.tsx` | 80 | Claude |
| `components/ottisip/CoveView.tsx` | 70 | Claude |
| `components/swim/useSwimEngine.ts` | 200 | Claude |
| `components/swim/SwimPet.tsx` | 200 | Claude |
| `components/swim/SwimLimbs.tsx` | 180 | Claude |
| `components/swim/SwimFx.tsx` | 120 | Claude |
| `components/swim/Lagoon.tsx` | 220 | Claude |
| `components/swim/MiniLagoon.tsx` | 90 | Claude |
| `components/livestudio/LiveStudio.tsx` | 220 | Claude |
| `components/livestudio/IPhone18Frame.tsx` | 120 | Claude |
| `components/livestudio/geometry.ts` | 50 | Claude |
| `components/livestudio/IslandShell.tsx` | 150 | Claude |
| `components/livestudio/islands/DesignA.tsx` / `DesignB.tsx` / `DesignC.tsx` | 180 each | Claude |
| `components/livestudio/LockScreens.tsx` | 260 | Claude |
| `components/livestudio/Widgets.tsx` | 240 | Claude |
| `components/livestudio/SimControls.tsx` | 170 | Claude |
| `components/livestudio/PickSummary.tsx` | 110 | Claude |
| `components/livestudio/DesignGallery.tsx` | 120 | Claude |
| `app/studio/page.tsx` | 10 | Claude |
| `app/apple-icon.tsx` | 25 | Claude |

**Modified**
| File | Change |
|---|---|
| `app/layout.tsx` | metadata + themeColor |
| `app/icon.svg` | new logo |
| `app/app/page.tsx` | render `OttiSipApp`, title |
| `app/{login,register,privacy,terms}/page.tsx` | title text |
| `components/studio/HeroCards.tsx` | export `DrinkPicker`; safety helper moved out (file retired after cleanup) |
| `components/studio/Modals.tsx` | remove eye-break/focus rows from Settings |
| `components/companion/Tank.tsx` | `export` on `HABITAT_THEME` |
| `components/shop.tsx` | preview `OttiAquarium` → `MiniLagoon` + `SwimPet` |
| `lib/i18n/en.ts`, `vi.ts` | PulseFlow → OttiSip; add `os: ottisipEn/Vi` (1 line each; new strings live in the new files because both files are already ~450–496 lines) |
| `lib/bff.ts` | 2 error strings |
| `components/legal.tsx`, `landing.tsx`, `auth/copy.ts`, `desk.tsx`, `dream/DreamHud.tsx`, `scene3d/Aquarium3D.tsx`, `lib/sample.ts` | text rebrand only (landing redesign is out of scope) |

**Round 2 commit order**: (1) logo + brand sweep, (2) swim engine + Lagoon, (3) `/app` shell, (4) `/studio`, (5) dead-code cleanup. `next build` green after each.

---

## 7. Round 3 cross-audit scenarios (for Codex / Antigravity)

1. **Apple HIG geometry & morphing** — At scale 1, measure in DevTools: pill 126×37 @ top 11; compact ≤ 250 wide with nothing inside the centre 126 px; minimal is a separate 37×37 circle; expanded 371×160 radius 44 with no text under the sensor rect. Spam the state control 10× fast: no layout jump, no content of two states visible at once, no text clipped by the rounded corners. All 3 designs × 3 states. Keyboard: Tab to island, Enter cycles, Esc collapses.
2. **5-pet smooth swim & pair mate** — For each species × each of the 6 accessories × pair on/off: Performance panel 10 s on a 4× CPU throttle → ≥ 55 fps median, no long tasks > 50 ms from the loop, zero React commits per frame (React Profiler idle). Mate follows in sync and never overlaps the leader's face; tab hidden → loop stops (CPU ~0); `prefers-reduced-motion` → static pose. Log a drink → gulp + splash once (not twice in StrictMode).
3. **BFF hydration / safety / shop integration** — Guest: +250 works, check-in / shop / shield open the auth modal with the existing copy; member: log 1,250 ml within an hour → amber `pacing_fast` banner, no loop/hearts celebration, toast shows no shells (backend `shellsEarned = 0`); undo in History updates the Lagoon level; buy a species → Lagoon switches pet; export downloads `ottisip-data.json`; delete account returns to guest. `/studio` buttons must produce **zero** network writes (Network tab filter `POST|PATCH|DELETE` empty).
4. **390 px mobile zero-overflow** — iPhone 12/13/14 (390×844) and 360×740 on `/app` (all 3 tabs) and `/studio` (all surfaces): `document.documentElement.scrollWidth === innerWidth`; PourDock and studio buttons ≥ 44 px; phone mockup scales fully visible; gallery scrolls inside its own box; safe-area insets respected in landscape.
5. **Bilingual VI/EN & rebrand completeness** — `grep -rni pulseflow frontend/src` only shows the whitelisted storage-key/type lines; toggle VI/EN on every screen, studio surface and island state: no English left in VI (except "OttiSip", "ml", "mg"), Vietnamese diacritics don't overflow compact slots (longest VI string fits 62 px or uses icon), `t.min()` used for minutes; favicon, header logo and 180px apple-icon render the otter droplet.
6. **Next.js production build** — `cd frontend && npm run build` passes with zero type errors; `/`, `/app`, `/studio`, `/login`, `/privacy` render; `/app` and `/studio` bundles contain no `three` (check `.next` build output / `grep -r "WebGLRenderer" .next/static` empty); `node --test frontend/src/lib/ottisip/sim.test.ts` passes; no file in `frontend/src` added/changed in this step exceeds 450 lines (`wc -l`).

---

## 8. Open points for the Coordinator

1. **Quests**: `focus` and `wellness` daily quests become unreachable from the UI. Plan hides them in `HistoryView`. Optional later backend change (Codex): drop them from `dailyQuests` or swap for hydration-only quests. No contract change needed for Step 1.
2. **Contract brand**: `LandingViewModel.brand.name` is typed `"PulseFlow"` (contract + `types.ts`). The UI will stop rendering it; renaming the literal is a contract change for a later round, not Step 1.
3. **3D removal**: if cleanup (§4.4) removes every `scene3d/` importer, Round 2 drops `three` from `frontend/package.json`. Landing keeps `phone.tsx`.

## 9. Acceptance (Step 1 done when)
- `/app` opens on a full-bleed water Lagoon with the active pet (+ mate) swimming, water rising on each log, safety banner intact, 3 destinations only, `/studio` one click away.
- `/studio` shows an iPhone 18 with 3 island designs × 3 states, 3 lock screens, 3 widgets, working local simulation for all 5 pets + mate, and a saved/copied favourite pick.
- OttiSip logo shows at 16 / 40 / 180 px; no visible "PulseFlow" anywhere.
- All 6 audit scenarios pass; `npm run build` green.

---
## 10. Coordinator Rulings (LOCKED)
1. Quests (�8.1): APPROVED � hide unreachable focus/wellness quests in HistoryView; keep backend contract untouched.
2. Contract brand literal (�8.2): APPROVED � keep LandingViewModel.brand.name type unchanged in Step 1; UI renders OttiSip everywhere.
3. Dead-code cleanup (�8.3): APPROVED � remove dead unreferenced .tsx/.ts modules after grep verification so /app and /studio bundle zero Three.js; leave package.json & junctioned node_modules untouched during worktree execution.

