"use client";

/** Shop scene cards (HabitatPreview) and the Shell Wardrobe accessory picker. */
import { motion } from "framer-motion";
import { Check, Lock, Shell } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import type { AccessoryId, CompanionSpecies, CompanionViewModel, HabitatId } from "@/lib/types";
import { ACCESSORY_ORDER } from "./catalog";
import { OttiSvg } from "./PetSvg";
import { TankScene } from "./Tank";

/** Static-size scene card for the shop: the habitat with an optional pet bobbing at its surface. */
export function HabitatPreview({ habitat, height = 92, species }: { habitat: HabitatId; height?: number; species?: CompanionSpecies }) {
  const size = Math.round(height * 0.62);
  return (
    <div className="relative w-full overflow-hidden rounded-2xl" style={{ height }} aria-hidden>
      <TankScene habitat={habitat} level={52}>
        {species && (
          <div className="absolute left-1/2 -translate-x-1/2" style={{ bottom: `calc(52% - ${size * 0.5}px)` }}>
            <div className="otti-float">
              <OttiSvg mood="chill" species={species} size={size} />
            </div>
          </div>
        )}
      </TankScene>
    </div>
  );
}

/* ---------------- Shell Wardrobe ---------------- */



export function ShellWardrobe({
  companion,
  busy,
  guest = false,
  banner = true,
  onAction,
}: {
  companion: CompanionViewModel;
  busy: boolean;
  /** Guests can browse; Unlock/Equip still calls onAction, which opens sign-in. */
  guest?: boolean;
  /** Hide the guest banner when the Cove Shop already shows one. */
  banner?: boolean;
  onAction: (action: "unlock" | "equip", id: AccessoryId) => void;
}) {
  const { t, lang } = useLanguage();
  const items = companion.accessories.length
    ? companion.accessories
    : ACCESSORY_ORDER.map((a) => ({
        id: a.id,
        label: a.id,
        costShells: a.cost,
        unlocked: companion.unlockedAccessories.includes(a.id),
        equipped: companion.equippedAccessory === a.id,
      }));
  const xpPct = (companion.xp / Math.max(1, companion.nextLevelXp)) * 100;
  return (
    <div className="glass rounded-[26px] p-5">
      {guest && banner && (
        <p className="mb-3 flex items-start gap-2 rounded-2xl bg-terra-soft px-3 py-2.5 text-xs font-medium leading-snug text-terra-ink ring-1 ring-terra/25">
          <Lock size={14} className="mt-px shrink-0" />
          {lang === "vi"
            ? "Chế độ Khách: Đăng nhập miễn phí để mua & đeo phụ kiện (giữ nguyên vỏ sò)"
            : "Guest mode: sign in free to unlock & wear accessories (your shells are kept)"}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-display text-lg font-semibold text-ink">{t.otti.wardrobe}</p>
          <p className="text-xs text-ink-2">{t.otti.wardrobeSub}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 rounded-full bg-honey-soft px-3 py-1 text-sm font-semibold tabular-nums text-honey-ink">
            <Shell size={15} /> {companion.shells} <span className="text-xs font-normal text-honey-ink">{t.otti.shells}</span>
          </span>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-3 text-xs">
        <span className="font-semibold text-teal-ink">{t.otti.level(companion.level)}</span>
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-sand">
          <motion.div className="h-full rounded-full bg-honey" initial={false} animate={{ width: `${xpPct}%` }} />
        </div>
        <span className="tabular-nums text-ink-2">
          {companion.xp}/{companion.nextLevelXp} XP
        </span>
      </div>
      <div className="mt-4 flex gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-6 sm:overflow-visible">
        {items.map((a) => {
          const name = t.otti.accessories[a.id] ?? a.label;
          const afford = companion.shells >= a.costShells;
          return (
            <div
              key={a.id}
              className={`flex w-28 shrink-0 flex-col items-center rounded-2xl border p-2.5 text-center sm:w-auto ${
                a.equipped ? "border-teal/30 bg-teal-soft" : "border-line bg-sand"
              }`}
            >
              <div className="grid h-16 w-16 place-items-center rounded-full bg-gradient-to-b from-[#EEF7F8] to-[#BFE5EA]">
                <OttiSvg mood="chill" accessory={a.id} species={companion.species} size={62} crop />
              </div>
              <p className="mt-1.5 line-clamp-1 text-[12px] font-medium text-ink">{name}</p>
              {a.equipped ? (
                <span className="mt-1.5 flex items-center gap-1 rounded-lg bg-teal px-2 py-1 text-[11px] font-bold text-white">
                  <Check size={12} /> {t.otti.equipped}
                </span>
              ) : a.unlocked ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onAction("equip", a.id)}
                  className="mt-1.5 flex items-center gap-1 rounded-lg bg-sand-2 px-2.5 py-1 text-[11px] font-semibold text-ink transition hover:bg-line disabled:opacity-50"
                >
                  {guest && <Lock size={10} />} {t.otti.equip}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy || (!afford && !guest)}
                  onClick={() => onAction("unlock", a.id)}
                  title={afford ? undefined : t.otti.notEnough}
                  className="mt-1.5 flex items-center gap-1 rounded-lg bg-honey-soft px-2 py-1 text-[11px] font-semibold text-honey-ink ring-1 ring-honey/30 transition hover:bg-honey/20 disabled:opacity-40"
                >
                  {afford && !guest ? <Shell size={11} /> : <Lock size={11} />} {a.costShells}
                </button>
              )}
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-[11px] text-muted">{t.otti.earnHint}</p>
    </div>
  );
}
