"use client";

/**
 * Step 3 Feature Section 2: Interactive Apple HIG iPhone 18 showcase.
 * Reuses the real Live Studio components (Design A Otti Glass + Frosted Liquid Glass + Rising Wave Widget).
 */
import { ArrowRight, Droplet, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { pour as playPour } from "@/lib/audio";
import { useLanguage } from "@/lib/i18n";
import { LANDING_COPY } from "@/lib/i18n/landing";
import { initialSim, simulate, viewOf } from "@/lib/ottisip/sim";
import { IPhone18Frame } from "../livestudio/IPhone18Frame";
import { IslandShell } from "../livestudio/IslandShell";
import { DesignA } from "../livestudio/islands/DesignA";
import { LOCK_WALLPAPER, LockActivity, LockScreen } from "../livestudio/LockScreens";
import { HOME_WALLPAPER, HomeScreen, HomeWidget } from "../livestudio/Widgets";
import type { IslandState } from "../livestudio/geometry";

type TabId = "island" | "lock" | "widget";

export function IslandShowcase() {
  const { t, lang, locale } = useLanguage();
  const c = LANDING_COPY[lang].island;
  const st = t.os.studio;

  const [tab, setTab] = useState<TabId>("island");
  const [islandState, setIslandState] = useState<IslandState>("expanded");
  const [sim, setSim] = useState(() => {
    let s = initialSim(2200);
    s = simulate(s, { type: "drink", drink: "water" });
    s = simulate(s, { type: "drink", drink: "water" });
    s = simulate(s, { type: "drink", drink: "electrolyte" });
    return s;
  });

  const v = viewOf(sim);
  const onDrink = (d: "water" | "coffee" | "electrolyte") => {
    setSim((cur) => simulate(cur, { type: "drink", drink: d }));
    playPour();
  };
  const onReset = () => setSim((cur) => simulate(cur, { type: "reset" }));

  return (
    <section id="island" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16 sm:px-6 sm:py-24">
      <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-ink">{c.eyebrow}</p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">{c.h2}</h2>
          <p className="mt-3 text-base leading-relaxed text-ink-2">{c.lead}</p>

          <div className="mt-7 space-y-3" data-studio-controls>
            {c.tabs.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`block w-full rounded-3xl p-5 text-left transition ${
                    active ? "bg-white shadow-md ring-2 ring-teal/35" : "bg-white/55 hover:bg-white/85"
                  }`}
                >
                  <h3 className="font-display text-lg font-bold text-ink">{item.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-2">{item.body}</p>
                </button>
              );
            })}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3" data-studio-controls>
            <button
              type="button"
              onClick={() => onDrink("water")}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-teal px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-deep active:scale-95"
            >
              <Droplet size={15} className="fill-current" />
              {c.pourDemo} ({v.shownPct}%)
            </button>
            <button
              type="button"
              onClick={onReset}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-line bg-white px-4 text-sm font-semibold text-ink-2 transition hover:bg-sand"
            >
              <RotateCcw size={14} />
              {c.resetDemo}
            </button>
            <Link
              href="/studio"
              className="inline-flex min-h-[44px] items-center gap-1.5 px-2 text-sm font-semibold text-teal-ink transition hover:underline"
            >
              {c.openStudio}
              <ArrowRight size={15} />
            </Link>
          </div>
        </div>

        <div className="mx-auto w-full max-w-[340px]">
          <IPhone18Frame wallpaper={tab === "widget" ? HOME_WALLPAPER : LOCK_WALLPAPER} dark>
            {tab === "island" && (
              <>
                <IslandShell
                  design={DesignA}
                  state={islandState}
                  onStateChange={setIslandState}
                  label={st.holdHint}
                  v={v}
                  t={st}
                  onDrink={onDrink}
                />
                <div className="absolute inset-x-0 bottom-[130px] px-7 text-center text-white/85">
                  <p className="text-xs font-semibold uppercase tracking-widest text-white/65">{st.designs.A.name}</p>
                  <p className="mt-1.5 text-sm leading-relaxed">{st.holdHint}</p>
                </div>
              </>
            )}

            {tab === "lock" && (
              <LockScreen locale={locale}>
                <LockActivity style="glass" v={v} t={st} onDrink={onDrink} />
              </LockScreen>
            )}

            {tab === "widget" && (
              <HomeScreen>
                <HomeWidget style="wave" v={v} t={st} onDrink={onDrink} />
              </HomeScreen>
            )}
          </IPhone18Frame>
        </div>
      </div>
    </section>
  );
}
