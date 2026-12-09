"use client";

/**
 * /studio: Apple HIG Live Activity & Dynamic Island prototype studio inside an iPhone 18 mockup.
 * Seeded read-only from GET /live-activity + GET /dashboard (sample data when offline); every control
 * changes local state only, so prototyping never writes to the real log.
 */
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useReducer, useState } from "react";
import { pour } from "@/lib/audio";
import { bff } from "@/lib/bff";
import { useLanguage } from "@/lib/i18n";
import { initialSim, seedFromLive, simulate, viewOf, type SimDrink } from "@/lib/ottisip/sim";
import { SAMPLE_LIVE } from "@/lib/sample";
import { OttiSipLogo } from "../ottisip/OttiSipLogo";
import { LangSwitch } from "../ui";
import { DesignGallery } from "./DesignGallery";
import { ISLAND, type IslandDesign, type IslandState, type Surface } from "./geometry";
import { IPhone18Frame } from "./IPhone18Frame";
import { IslandShell, type IslandDesignParts } from "./IslandShell";
import { DesignA } from "./islands/DesignA";
import { DesignB } from "./islands/DesignB";
import { DesignC } from "./islands/DesignC";
import { LockActivity, LockScreen, LOCK_WALLPAPER } from "./LockScreens";
import { DEFAULT_PICK, PICK_KEY, PickSummary, loadPick, type Pick } from "./PickSummary";
import { SimControls, label, panel } from "./SimControls";
import { HomeScreen, HomeWidget, HOME_WALLPAPER } from "./Widgets";

const DESIGNS: Record<IslandDesign, IslandDesignParts> = { A: DesignA, B: DesignB, C: DesignC };
const SURFACES: Surface[] = ["island", "lock", "widget"];
const STATES: IslandState[] = ["minimal", "compact", "expanded"];

function Segmented<T extends string>({ value, options, onChange, name, title }: { value: T; options: Array<{ id: T; label: string }>; onChange: (v: T) => void; name: (id: T) => string; title: string }) {
  return (
    <div role="group" aria-label={title} className="grid gap-1 rounded-2xl bg-[#10343B]/6 p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={`min-h-[40px] rounded-xl px-1.5 text-[12px] font-semibold leading-tight transition ${value === o.id ? "bg-white text-[#0E7490] shadow-sm" : "text-[#10343B]/70 hover:text-[#10343B]"}`}
        >
          {name(o.id)}
        </button>
      ))}
    </div>
  );
}

/** Static sensor pill when the Live Activity lives elsewhere (lock screen, widgets). */
const Pill = () => (
  <div className="absolute left-1/2 z-10 -translate-x-1/2 rounded-full bg-black" style={{ top: ISLAND.top, width: ISLAND.pill.w, height: ISLAND.pill.h }} />
);

export default function LiveStudio() {
  const { t, locale } = useLanguage();
  const s = t.os.studio;
  const [sim, dispatch] = useReducer(simulate, undefined, () => initialSim());
  const [offline, setOffline] = useState(false);
  const [surface, setSurface] = useState<Surface>("island");
  const [state, setState] = useState<IslandState>("compact");
  const [pick, setPickState] = useState<Pick>(DEFAULT_PICK);
  const [sound, setSound] = useState(true);
  const [mounted, setMounted] = useState(false);

  // Read-only seed: GET requests only. Offline → the bundled sample snapshot.
  useEffect(() => {
    setMounted(true);
    setPickState(loadPick());
    let alive = true;
    Promise.all([bff.liveActivity(), bff.dashboard().catch(() => null)])
      .then(([live, dash]) => alive && dispatch({ type: "seed", state: seedFromLive(live, dash?.companion) }))
      .catch(() => {
        if (!alive) return;
        setOffline(true);
        dispatch({ type: "seed", state: seedFromLive(SAMPLE_LIVE) });
      });
    return () => {
      alive = false;
    };
  }, []);
  const v = useMemo(() => viewOf(sim), [sim]);

  const setPick = (p: Pick) => {
    setPickState(p);
    try {
      localStorage.setItem(PICK_KEY, JSON.stringify(p));
    } catch {
      /* storage unavailable: the pick still works for this visit */
    }
  };
  const onDrink = (d: SimDrink) => {
    dispatch({ type: "drink", drink: d });
    if (sound) pour();
  };
  const props = { v, t: s, onDrink };
  const drinkName = { water: t.os.home.water, coffee: t.os.home.coffee, electrolyte: t.os.home.electrolyte };

  const screen =
    surface === "island" ? (
      <>
        <HomeScreen>
          <div className="grid grid-cols-2 gap-x-[23px] gap-y-[22px]">
            {["#FB7185", "#FBBF24", "#34D399", "#60A5FA"].map((c) => (
              <span key={c} className="h-[62px] w-[62px] rounded-[16px]" style={{ background: c }} aria-hidden />
            ))}
          </div>
        </HomeScreen>
        <IslandShell design={DESIGNS[pick.island]} state={state} onStateChange={setState} label={`${s.surfaces.island} ${pick.island}: ${s.states[state]}. ${s.holdHint}`} {...props} />
      </>
    ) : surface === "lock" ? (
      <>
        <Pill />
        <LockScreen locale={locale}>
          <LockActivity style={pick.lock} {...props} />
        </LockScreen>
      </>
    ) : (
      <>
        <Pill />
        <HomeScreen>
          <HomeWidget style={pick.widget} {...props} />
        </HomeScreen>
      </>
    );

  return (
    <div className="min-h-dvh bg-[linear-gradient(180deg,#E6FBF8_0%,#F5EFE4_60%)]">
      <header data-studio-controls className="sticky top-0 z-40 border-b border-[#10343B]/8 bg-[#E6FBF8]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between gap-2 px-3 sm:px-6">
          <Link href="/app" className="flex min-w-0 items-center gap-2 text-[#10343B]" aria-label={t.os.nav.back}>
            <ArrowLeft size={17} className="shrink-0" />
            <OttiSipLogo size={30} />
            <span className="truncate font-display text-[15px] font-bold sm:text-base">{s.title}</span>
          </Link>
          <LangSwitch />
        </div>
      </header>

      <main className="mx-auto grid max-w-[1280px] gap-5 px-3 py-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)] lg:items-start lg:gap-8 lg:py-8">
        <div className="min-w-0 lg:sticky lg:top-20">
          <p className="mb-3 text-center text-[12px] font-semibold text-[#10343B]/60">
            {s.step}
            {offline && <span className="ml-2 rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[#B45309]">{s.offline}</span>}
          </p>
          {mounted ? (
            <IPhone18Frame wallpaper={surface === "lock" ? LOCK_WALLPAPER : HOME_WALLPAPER} statusBar={!(surface === "island" && state === "expanded")}>{screen}</IPhone18Frame>
          ) : (
            <div className="mx-auto aspect-[413/872] w-full max-w-[421px] rounded-[65px] bg-[#10343B]/10" />
          )}
          {surface === "island" && <p className="mt-3 text-center text-[12px] text-[#10343B]/60">{s.holdHint}</p>}
        </div>

        <div data-studio-controls className="min-w-0 space-y-4">
          <section className={panel}>
            <p className={label}>{s.surface}</p>
            <Segmented title={s.surface} value={surface} onChange={setSurface} options={SURFACES.map((id) => ({ id, label: id }))} name={(id) => s.surfaces[id]} />
            <p className={`${label} mt-4`}>{s.design}</p>
            {surface === "island" && <Segmented title={s.design} value={pick.island} onChange={(id) => setPick({ ...pick, island: id })} options={(["A", "B", "C"] as const).map((id) => ({ id, label: id }))} name={(id) => `${id} · ${s.designs[id].name}`} />}
            {surface === "lock" && <Segmented title={s.design} value={pick.lock} onChange={(id) => setPick({ ...pick, lock: id })} options={(["glass", "ocean", "cream"] as const).map((id) => ({ id, label: id }))} name={(id) => s.locks[id].name} />}
            {surface === "widget" && <Segmented title={s.design} value={pick.widget} onChange={(id) => setPick({ ...pick, widget: id })} options={(["wave", "ring", "pour"] as const).map((id) => ({ id, label: id }))} name={(id) => s.widgets[id].name} />}
            <p className="mt-1.5 text-[11.5px] text-[#10343B]/60">
              {surface === "island" ? s.designs[pick.island].sub : surface === "lock" ? s.locks[pick.lock].sub : s.widgets[pick.widget].sub}
            </p>
            {surface === "island" && (
              <>
                <p className={`${label} mt-4`}>{s.islandState}</p>
                <Segmented title={s.islandState} value={state} onChange={setState} options={STATES.map((id) => ({ id, label: id }))} name={(id) => s.states[id]} />
              </>
            )}
          </section>
          <SimControls v={v} t={s} drinkName={drinkName} onDrink={onDrink} dispatch={dispatch} sound={sound} onSound={setSound} />
          <PickSummary pick={pick} onChange={setPick} t={s} species={v.species} paired={v.paired} />
          {mounted && (
            <DesignGallery
              surface={surface}
              v={v}
              t={s}
              designs={DESIGNS}
              island={pick.island}
              state={state}
              lock={pick.lock}
              widget={pick.widget}
              onIsland={(d, st) => {
                setPick({ ...pick, island: d });
                setState(st);
              }}
              onLock={(l) => setPick({ ...pick, lock: l })}
              onWidget={(w) => setPick({ ...pick, widget: w })}
            />
          )}
        </div>
      </main>
    </div>
  );
}
