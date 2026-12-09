# PulseFlow V14.1 — Focus Sanctuary: Live 3D Aquarium in Tab 2 ("Tập trung")

**Status:** LOCKED by Coordinator after Round 1 Planning (Claude Code)  
**Scope:** `frontend/` only (zero backend/API/`API_CONTRACT.md` changes).

## 1. Root Cause & Verified Pre-existing Bug
- Tab 2 (`PulseFlowStudio.tsx:465-490`) rendered a 2×2 grid of flat cards (`FocusDeskCard`, `TopTasksCard`, `SoundscapeMixer`, `EyeBreakCard`) with **no `OttiAquarium`**, even though `ottiMood` already switches to `"focusing"` when `timer.running`.
- **Pre-existing P1 WebGL bug:** When `dreamOpen === true`, `DreamWorld` mounts as a `fixed` overlay while Tab 1 `OttiHero`'s `Aquarium3D` stayed mounted underneath (its `IntersectionObserver` still reported visible), running **2 simultaneous WebGL contexts**.

## 2. Locked Architecture

### 2.1 Desktop (`lg >= 1024px`)
- Grid `lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:items-start lg:gap-6` (matching Tab 1 visual rhythm):
  - **Left column:**
    1. `FocusStage` (`glass` card, sage ring + subtle glow when `timer.active`):
       - Live `OttiAquarium` (`height = isLg ? 480 : 260`, fixed height so ResizeObserver never rebuilds WebGL on Start/Stop; `actions={!timer.active}` so behavior pills hide during deep focus; `soundEnabled={dash.settings.soundEnabled}`; `onExpand={onOpenDream}`).
       - `StageBar` directly underneath (never overlaid on top of the aquarium's existing speech bubble / 3D badge / Dream button):
         - When `timer.active`: crisp `font-display text-3xl tabular-nums` clock + active task title (or `"Đang tập trung cùng {name}"`, truncated), Pause/Resume button, Finish Early button (disabled `< 60s`), shared `useSoundscape` quick mute/preset pill (tap label cycles preset like `DreamHud`), `+250ml` quick pour (`onPour`), and prominent **"Toàn màn hình 3D"** button (`onOpenDream`).
         - When idle: calm prompt (`stageIdle(name)`) + prominent **"Toàn màn hình 3D"** button.
         - Never auto-hijacks fullscreen when clicking Start.
    2. `TopTasksCard` wrapped in a clean collapsible `<details>` (open by default when idle, auto-collapsed when `timer.active`, summary `"Top 3 · {done}/{total}"` — user can always reopen).
  - **Right column:**
    1. `FocusDeskCard` (timer presets / Start / Pause / Reset / Finish Early)
    2. `SoundscapeMixer` with `compact={timer.active}` (in compact mode, Master Volume + Play/Mute + Presets stay visible; the 4 individual channel sliders collapse inside `<details>` `"Tùy chỉnh kênh"`).
    3. `EyeBreakCard` (unchanged; `resting` mood continues to take priority over `focusing`).

### 2.2 Mobile (`390px`, `< lg`)
- Single-column stage-first order: **`FocusStage` (260px aquarium + StageBar)** at the top, followed by `FocusDeskCard`, `SoundscapeMixer`, `TopTasksCard`, `EyeBreakCard`.
- All grid children use `min-w-0`, StageBar uses `flex-wrap gap-2`, compact icon buttons with `aria-label` + `hidden sm:inline` labels so `scrollWidth <= 390`.
- When `timer.active` transitions `false → true` on `< lg`, smoothly scroll `#focus-stage` (`scroll-mt-20`) into view so the aquarium & timer sit right at the top of the viewport.

### 2.3 Strictly 1 WebGL Canvas Max (`TankRest`)
- Export `TankRest({ height })` from `FocusStage.tsx` (static teal gradient placeholder matching `height`, `aria-hidden`).
- Whenever `dreamOpen === true`, BOTH `OttiHero` (via `live3d={!dreamOpen}`) AND `FocusStage` (via `!dreamOpen`) render `<TankRest height={...} />` instead of `OttiAquarium`.
- Closing `DreamWorld` cleanly remounts the inline aquarium at the exact same height with zero layout shift and zero audio interruption.

## 3. Locked File Plan (`≤ 450` lines per modified/new file)
1. `frontend/src/components/studio/FocusStage.tsx` **(new, ~170 lines)** — `FocusStage` + exported `TankRest`.
2. `frontend/src/components/studio/FocusTab.tsx` **(new, ~140 lines)** — Tab 2 Focus Sanctuary grid, collapsible Top 3 Tasks, mobile start scroll-into-view.
3. `frontend/src/components/studio/PulseFlowStudio.tsx` *(shrinks from 642 → ≤ 630 lines)* — replace inline `section === "focus"` JSX with `<FocusTab ... />`, pass `live3d={!dreamOpen}` to `OttiHero`.
4. `frontend/src/components/studio/HeroCards.tsx` *(~338 lines)* — accept `live3d?: boolean` (default `true`), render `TankRest` when `false`.
5. `frontend/src/components/studio/SoundscapeMixer.tsx` *(~125 lines)* — accept `compact?: boolean`, tuck 4 channel sliders inside `<details>` when `compact`.
6. `frontend/src/lib/i18n/en.ts` & `vi.ts` — add typed `desk` keys: `stageIdle(name)`, `stageWith(name)`, `fullscreen3d`, `tasksSummary(done, total)`, `customizeChannels`, `quickPour`.

*Untouched:* `OttiAquarium.tsx`, `desk.tsx`, `DreamHud.tsx`, `backend/`, `API_CONTRACT.md`.

## 4. Round 3 Audit Scenarios
1. Strictly ≤ 1 `<canvas>` in DOM across Tab 2 idle, Tab 2 + Dream open/close, Tab 1 + Dream open/close, and rapid tab switches.
2. Start / Pause / Resume / Finish Early (`< 60s` locked, `>= 60s` fires `completeFocus` once + chime + toast + BreakNudge) / Reset sync between `StageBar`, `FocusDeskCard`, tab title, and Otti `focusing` mood.
3. Dream World open/close transition while timer & soundscape are running (shared timer, shared `useSoundscape`, zero audio glitch/overlap, zero layout shift).
4. Mobile 390px layout (VI & EN): zero horizontal overflow (`scrollWidth <= 390`), 260px tank on top, smooth scroll-into-view on Start, `aria-label` on all buttons.
5. Bilingual VI ↔ EN live switching mid-session with zero hardcoded strings and dynamic pet species name.
6. Eye break triggered during focus (`resting` overrides `focusing`, returns to `focusing` afterward).
7. WebGL disabled fallback (2D `TankScene` + working `StageBar`).
