"use client";

/** Studio simulation panel: drinks, reset, companion picker, pair mate and pour sound. Local state only, never the BFF. */
import { Coffee, Droplet, Heart, RotateCcw, Volume2, VolumeX, Zap } from "lucide-react";
import type { OttiSipDict } from "@/lib/i18n/ottisip.en";
import type { SimAction, SimDrink, SimView } from "@/lib/ottisip/sim";
import { OttiAvatar } from "../companion/PetSvg";
import { PAIR_INFO, SPECIES_INFO, SPECIES_ORDER } from "../companion/catalog";

export const panel = "rounded-[24px] bg-white/80 p-4 shadow-[0_2px_10px_rgba(16,52,59,0.06)] ring-1 ring-[#10343B]/8 backdrop-blur";
export const label = "mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#10343B]/55";

export function SimControls({
  v,
  t,
  drinkName,
  onDrink,
  dispatch,
  sound,
  onSound,
}: {
  v: SimView;
  t: OttiSipDict["studio"];
  drinkName: Record<SimDrink, string>;
  onDrink: (d: SimDrink) => void;
  dispatch: (a: SimAction) => void;
  sound: boolean;
  onSound: (on: boolean) => void;
}) {
  const drinks: Array<{ id: SimDrink; ml: number; icon: React.ReactNode; cls: string }> = [
    { id: "water", ml: 250, icon: <Droplet size={16} fill="currentColor" />, cls: "bg-[#0E8A9D] text-white hover:bg-[#0B7485]" },
    { id: "coffee", ml: 200, icon: <Coffee size={16} />, cls: "bg-[#FDE7D3] text-[#A94B20] hover:bg-[#FBD5B5]" },
    { id: "electrolyte", ml: 350, icon: <Zap size={16} />, cls: "bg-[#DCFCE7] text-[#2E7D5B] hover:bg-[#C6F6D5]" },
  ];
  return (
    <section className={panel} aria-label={t.simulate}>
      <div className="flex items-center justify-between gap-2">
        <p className={label}>{t.simulate}</p>
        <button
          type="button"
          onClick={() => onSound(!sound)}
          aria-pressed={sound}
          aria-label={t.sound}
          className="mb-2 grid h-8 w-8 place-items-center rounded-full bg-[#10343B]/5 text-[#10343B]/70 hover:bg-[#10343B]/10"
        >
          {sound ? <Volume2 size={15} /> : <VolumeX size={15} />}
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {drinks.map((d) => (
          <button key={d.id} type="button" onClick={() => onDrink(d.id)} className={`flex min-h-[48px] flex-col items-center justify-center rounded-2xl px-2 text-[12px] font-bold transition active:scale-95 ${d.cls}`}>
            <span className="flex items-center gap-1 tabular-nums">
              {d.icon} +{d.ml} ml
            </span>
            <span className="text-[10.5px] font-semibold opacity-80">{drinkName[d.id]}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => dispatch({ type: "reset" })}
          className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl bg-[#10343B]/6 px-2 text-[12px] font-bold text-[#10343B] transition hover:bg-[#10343B]/12 active:scale-95"
        >
          <RotateCcw size={15} /> {t.reset}
        </button>
      </div>
      <p className="mt-2 text-[11px] text-[#10343B]/60">{t.simNote}</p>

      <p className={`${label} mt-4`}>{t.pet}</p>
      <div className="grid grid-cols-5 gap-1.5">
        {SPECIES_ORDER.map((s) => {
          const on = v.species === s;
          return (
            <button
              key={s}
              type="button"
              aria-pressed={on}
              onClick={() => dispatch({ type: "species", species: s })}
              className={`flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-2xl text-[11px] font-semibold transition ${on ? "bg-[#CCFBF1] text-[#0E7490] ring-2 ring-[#14B8A6]" : "bg-[#10343B]/4 text-[#10343B]/75 hover:bg-[#10343B]/8"}`}
            >
              <OttiAvatar species={s} mood="chill" accessory="none" size={34} />
              {SPECIES_INFO[s].name}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={v.paired}
        onClick={() => dispatch({ type: "pair", on: !v.paired })}
        className="mt-2 flex min-h-[48px] w-full items-center justify-between rounded-2xl bg-[#FFE4EC]/70 px-3 text-left transition hover:bg-[#FFE4EC]"
      >
        <span className="flex items-center gap-2 text-[13px] font-semibold text-[#B0305A]">
          <Heart size={15} fill={v.paired ? "currentColor" : "none"} /> {t.pair}
          <span className="font-normal text-[#B0305A]/75">{t.pairSub(PAIR_INFO[v.species].mate)}</span>
        </span>
        <span className={`relative h-6 w-10 rounded-full transition ${v.paired ? "bg-[#E11D74]" : "bg-[#10343B]/15"}`}>
          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${v.paired ? "left-[18px]" : "left-0.5"}`} />
        </span>
      </button>
    </section>
  );
}
