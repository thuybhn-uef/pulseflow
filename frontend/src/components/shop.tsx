"use client";

import { Check, Eye, Heart, Lock, PawPrint, Shell, Sparkles, Store, Waves } from "lucide-react";
import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n";
import type { AccessoryId, CompanionSpecies, CompanionViewModel, HabitatId, PairCatalogItem, ShopCatalogItem } from "@/lib/types";
import { HABITAT_INFO, HABITAT_ORDER, HabitatPreview, PAIR_INFO, SPECIES_INFO, SPECIES_ORDER, ShellWardrobe } from "./otti";
import { Lagoon } from "./swim/Lagoon";

type SubTab = "pets" | "habitats" | "accessories";
export type ShopAction = "unlock" | "equip";

/** Older BFFs send no catalog: derive one from the static price list. */
function catalog<T extends string>(order: T[], cost: (id: T) => number, sent: ShopCatalogItem<T>[] | undefined, unlocked: T[], equipped: T) {
  return sent?.length
    ? sent
    : order.map((id) => ({ id, label: id, costShells: cost(id), unlocked: unlocked.includes(id), equipped: id === equipped }));
}

/**
 * Tab 4 "Cửa hàng": unlock & switch companions, habitats and accessories with shells.
 * Guests browse and preview everything; unlock/equip goes through `onShop`/`onAccessory`, which open sign-in for them.
 */
export function CoveShop({
  companion,
  busy,
  guest,
  onShop,
  onAccessory,
}: {
  companion: CompanionViewModel;
  busy: boolean;
  guest: boolean;
  onShop: (category: "species" | "habitat" | "pair", action: ShopAction, id: string) => void;
  onAccessory: (action: ShopAction, id: AccessoryId) => void;
}) {
  const { lang } = useLanguage();
  const vi = lang === "vi";
  const k = vi ? "vi" : "en";
  const [tab, setTab] = useState<SubTab>("pets");
  const species = companion.species ?? "sea_otter";
  const habitat = companion.activeHabitat ?? "sunlit_cove";
  const [preview, setPreview] = useState<{ species: CompanionSpecies; habitat: HabitatId }>({ species, habitat });
  useEffect(() => setPreview({ species, habitat }), [species, habitat]);

  const pets = catalog(SPECIES_ORDER, (id) => SPECIES_INFO[id].cost, companion.speciesCatalog, companion.unlockedSpecies ?? ["sea_otter"], species);
  const homes = catalog(HABITAT_ORDER, (id) => HABITAT_INFO[id].cost, companion.habitatCatalog, companion.unlockedHabitats ?? ["sunlit_cove"], habitat);
  const previewing = preview.species !== species || preview.habitat !== habitat;
  // V11 pair mates: anyone (guests too) can watch the pair before buying
  const pairedList = companion.pairedSpecies ?? [];
  const unlockedList = companion.unlockedSpecies ?? ["sea_otter"];
  const pairOf = (id: CompanionSpecies): PairCatalogItem =>
    companion.pairCatalog?.find((x) => x.species === id) ?? {
      species: id,
      mateName: PAIR_INFO[id].mate,
      label: `${PAIR_INFO[id].mate} · Mate`,
      costShells: PAIR_INFO[id].cost,
      speciesUnlocked: unlockedList.includes(id),
      paired: pairedList.includes(id),
    };
  const [pairPreview, setPairPreview] = useState(false);
  const pair = pairOf(preview.species);
  const pairedTank = pair.paired || pairPreview;
  const petName = SPECIES_INFO[preview.species].name;

  const action = (item: ShopCatalogItem, onClick: () => void, unlockClick: () => void) => {
    const afford = companion.shells >= item.costShells;
    if (item.equipped)
      return (
        <span className="flex w-full items-center justify-center gap-1 rounded-xl bg-teal px-2 py-1.5 text-[11px] font-bold text-white">
          <Check size={12} /> {vi ? "Đang dùng" : "In use"}
        </span>
      );
    if (item.unlocked)
      return (
        <button
          type="button"
          disabled={busy}
          onClick={onClick}
          className="flex w-full items-center justify-center gap-1 rounded-xl bg-sand-2 px-2 py-1.5 text-[11px] font-bold text-ink transition hover:bg-line disabled:opacity-50"
        >
          {guest && <Lock size={10} />} {vi ? "Chọn" : "Use"}
        </button>
      );
    return (
      <button
        type="button"
        disabled={busy || (!afford && !guest)}
        onClick={unlockClick}
        title={afford ? undefined : vi ? "Chưa đủ vỏ sò" : "Not enough shells yet"}
        className="flex w-full items-center justify-center gap-1 rounded-xl bg-honey-soft px-2 py-1.5 text-[11px] font-bold text-honey-ink ring-1 ring-honey/30 transition hover:bg-honey/20 disabled:opacity-45"
      >
        {afford && !guest ? <Shell size={11} /> : <Lock size={11} />} {vi ? "Mở khóa" : "Unlock"} · {item.costShells}
      </button>
    );
  };

  const tabs: Array<{ id: SubTab; label: string; icon: React.ReactNode }> = [
    { id: "pets", label: vi ? "Thú cưng" : "Pets", icon: <PawPrint size={14} /> },
    { id: "habitats", label: vi ? "Hồ nước" : "Habitats", icon: <Waves size={14} /> },
    { id: "accessories", label: vi ? "Phụ kiện" : "Accessories", icon: <Sparkles size={14} /> },
  ];

  const card = (selected: boolean) =>
    `flex min-w-0 flex-col gap-2 rounded-2xl border p-2 text-center transition ${selected ? "border-teal/50 bg-teal-soft" : "border-line bg-sand"}`;
  const peek = (
    <span className="absolute right-1 top-1 flex items-center gap-0.5 rounded-full bg-white/90 px-1.5 py-0.5 text-[9.5px] font-bold text-teal-ink ring-1 ring-teal/20">
      <Eye size={10} /> {vi ? "Xem thử" : "Try"}
    </span>
  );

  return (
    <div className="glass min-w-0 rounded-[26px] p-4 sm:p-5">
      {guest && (
        <p className="mb-3 flex items-start gap-2 rounded-2xl bg-terra-soft px-3 py-2.5 text-xs font-medium leading-snug text-terra-ink ring-1 ring-terra/25">
          <Lock size={14} className="mt-px shrink-0" />
          {vi
            ? "Chế độ Khách: cứ xem thử thoải mái! Đăng nhập miễn phí để mở khóa thú cưng, hồ nước & phụ kiện (vỏ sò được giữ nguyên)."
            : "Guest mode: preview anything! Sign in free to unlock pets, habitats & accessories (your shells are kept)."}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 font-display text-lg font-semibold text-ink">
            <Store size={18} className="text-terra" /> {vi ? "Cửa hàng Vịnh" : "Cove Shop"}
          </p>
          <p className="text-xs text-ink-2">{vi ? "Dùng vỏ sò để rước bạn mới & đổi hồ nước" : "Spend shells on new friends & new homes"}</p>
        </div>
        <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-honey-soft px-3 py-1 text-sm font-semibold tabular-nums text-honey-ink">
          <Shell size={15} /> {companion.shells}
        </span>
      </div>

      {/* live try-on tank */}
      <div className="mt-3">
        <Lagoon
          mood="chill"
          accessory={companion.equippedAccessory}
          species={preview.species}
          habitat={preview.habitat}
          pct={70}
          className="h-[210px] rounded-3xl"
          paired={pairedTank}
          speech={
            pairedTank
              ? vi
                ? `${petName} & ${pair.mateName} thành đôi rồi nè! 💞`
                : `${petName} & ${pair.mateName}, together at last! 💞`
              : vi
                ? `Mình là ${petName} ở ${HABITAT_INFO[preview.habitat].name.vi}!`
                : `I'm ${petName} at ${HABITAT_INFO[preview.habitat].name.en}!`
          }
        />
        <div className="mt-1.5 flex min-h-6 items-center justify-between gap-2 text-[11px] text-ink-2">
          <span className="min-w-0 truncate">
            {previewing ? (vi ? "Đang xem thử: " : "Previewing: ") : vi ? "Đang dùng: " : "Equipped: "}
            <b className="text-ink">
              {SPECIES_INFO[preview.species].name} · {HABITAT_INFO[preview.habitat].name[k]}
            </b>
          </span>
          <span className="flex shrink-0 items-center gap-2">
            {!pair.paired && (
              <button
                type="button"
                onClick={() => setPairPreview((v) => !v)}
                aria-pressed={pairPreview}
                className={`flex items-center gap-1 rounded-full px-2 py-0.5 font-bold ring-1 transition ${pairPreview ? "bg-[#FFE4EC] text-[#B0305A] ring-[#F5B3C6]" : "bg-sand text-ink ring-line hover:bg-sand-2"}`}
              >
                <Heart size={11} fill={pairPreview ? "currentColor" : "none"} /> {pairPreview ? (vi ? "Tắt xem đôi" : "Solo view") : vi ? "Xem thử thành đôi" : "Preview pair"}
              </button>
            )}
            {(previewing || pairPreview) && (
              <button
                type="button"
                onClick={() => {
                  setPreview({ species, habitat });
                  setPairPreview(false);
                }}
                className="font-semibold text-teal-ink underline-offset-2 hover:underline"
              >
                {vi ? "Bỏ xem thử" : "Reset"}
              </button>
            )}
          </span>
        </div>
      </div>

      {/* sub-tabs */}
      <div className="mt-3 grid grid-cols-3 gap-1 rounded-2xl bg-sand p-1 ring-1 ring-line" role="tablist">
        {tabs.map((x) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={tab === x.id}
            onClick={() => setTab(x.id)}
            className={`flex min-w-0 items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-xs font-bold transition ${
              tab === x.id ? "bg-card text-teal-ink shadow-sm ring-1 ring-line" : "text-ink-2 hover:text-ink"
            }`}
          >
            {x.icon}
            <span className="truncate">{x.label}</span>
          </button>
        ))}
      </div>

      {tab === "pets" && (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl bg-gradient-to-r from-[#FFF0F4] to-[#FFF7E8] p-3 ring-1 ring-[#F5C7D4]">
          <div className="relative flex shrink-0 items-end">
            <img src={`/pets/${preview.species}-swim.webp`} alt="" aria-hidden className="h-12 w-16 object-contain" />
            <img src={`/pets/${preview.species}-swim.webp`} alt="" aria-hidden className="-ml-4 h-10 w-14 object-contain opacity-95" />
            <Heart size={14} className="absolute -top-1 left-1/2 -translate-x-1/2 text-[#E0457B]" fill="currentColor" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1 font-display text-sm font-semibold text-ink">
              {vi ? "Thành đôi (Mua bạn đôi)" : "Make a pair (adopt a mate)"}
            </p>
            <p className="text-[11.5px] leading-snug text-ink-2">
              {vi ? (
                <>
                  Rước <b className="text-ink">{pair.mateName}</b> · Thành đôi cùng {petName} · {pair.costShells} 🐚
                </>
              ) : (
                <>
                  Adopt <b className="text-ink">{pair.mateName}</b> · a mate for {petName} · {pair.costShells} 🐚
                </>
              )}
            </p>
            <p className="mt-0.5 text-[10.5px] leading-tight text-ink-2">
              {vi ? "Cùng bơi lượn, nằm ngửa nắm tay, ngồi bờ cát & nhảy cầu gỗ." : "Glide together, float holding paws, sit on the sand & take turns on the dock."}
            </p>
          </div>
          {pair.paired ? (
            preview.species === species ? (
              <span className="flex shrink-0 items-center gap-1 rounded-xl bg-[#E0457B] px-3 py-1.5 text-[11px] font-bold text-white">
                <Heart size={12} fill="currentColor" /> {vi ? "Đã thành đôi" : "Paired"}
              </span>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => onShop("pair", "equip", preview.species)}
                className="flex shrink-0 items-center gap-1 rounded-xl bg-[#E0457B] px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#C93A6C] disabled:opacity-50"
              >
                {guest && <Lock size={11} />} <Heart size={12} fill="currentColor" /> {vi ? "Xem cặp đôi" : "Show pair"}
              </button>
            )
          ) : !pair.speciesUnlocked ? (
            <span className="flex shrink-0 items-center gap-1 rounded-xl bg-sand-2 px-3 py-1.5 text-[11px] font-bold text-ink-2">
              <Lock size={11} /> {vi ? `Mở khóa ${petName} trước` : `Unlock ${petName} first`}
            </span>
          ) : (
            <button
              type="button"
              disabled={busy || (!guest && companion.shells < pair.costShells)}
              onClick={() => onShop("pair", "unlock", preview.species)}
              title={!guest && companion.shells < pair.costShells ? (vi ? "Chưa đủ vỏ sò" : "Not enough shells yet") : undefined}
              className="flex shrink-0 items-center gap-1 rounded-xl bg-[#E0457B] px-3 py-1.5 text-[11px] font-bold text-white shadow-sm transition hover:bg-[#C93A6C] disabled:opacity-45"
            >
              {guest || companion.shells < pair.costShells ? <Lock size={11} /> : <Heart size={12} fill="currentColor" />} {vi ? `Rước ${pair.mateName}` : `Adopt ${pair.mateName}`} · {pair.costShells}
            </button>
          )}
        </div>
      )}

      {tab === "pets" && (
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {pets.map((p) => {
            const info = SPECIES_INFO[p.id];
            return (
              <div key={p.id} className={card(preview.species === p.id)}>
                <button
                  type="button"
                  onClick={() => setPreview((v) => ({ ...v, species: p.id }))}
                  aria-label={`${vi ? "Xem thử" : "Preview"} ${info.name}`}
                  className="relative grid h-24 place-items-center rounded-xl bg-gradient-to-b from-[#EEF7F8] to-[#BFE5EA] p-1.5"
                >
                  <img src={`/pets/${p.id}-swim.webp`} alt={info.name} className="h-20 w-full object-contain drop-shadow-sm" />
                  {!p.equipped && peek}
                </button>
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-semibold text-ink">{info.name}</p>
                  <p className="truncate text-[11px] font-medium text-teal-ink">{info.kind[k]}</p>
                  <p className="mt-0.5 line-clamp-2 min-h-[2.4em] text-[10.5px] leading-tight text-ink-2">{info.tagline[k]}</p>
                </div>
                {action(p, () => onShop("species", "equip", p.id), () => onShop("species", "unlock", p.id))}
                {p.unlocked &&
                  (pairOf(p.id).paired ? (
                    <span className="flex items-center justify-center gap-1 text-[10.5px] font-bold text-[#C93A6C]">
                      <Heart size={10} fill="currentColor" /> {vi ? `Đôi cùng ${pairOf(p.id).mateName}` : `Paired with ${pairOf(p.id).mateName}`}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setPreview((v) => ({ ...v, species: p.id }));
                        setPairPreview(true);
                      }}
                      className="flex items-center justify-center gap-1 text-[10.5px] font-bold text-ink-2 transition hover:text-[#C93A6C]"
                    >
                      <Heart size={10} /> {vi ? "+ Bạn đôi" : "+ Mate"}
                    </button>
                  ))}
              </div>
            );
          })}
        </div>
      )}

      {tab === "habitats" && (
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {homes.map((h) => {
            const info = HABITAT_INFO[h.id];
            return (
              <div key={h.id} className={card(preview.habitat === h.id)}>
                <button
                  type="button"
                  onClick={() => setPreview((v) => ({ ...v, habitat: h.id }))}
                  aria-label={`${vi ? "Xem thử" : "Preview"} ${info.name[k]}`}
                  className="relative block w-full"
                >
                  <HabitatPreview habitat={h.id} height={96} />
                  {!h.equipped && peek}
                </button>
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-semibold text-ink">{info.name[k]}</p>
                  <p className="mt-0.5 line-clamp-2 min-h-[2.4em] text-[10.5px] leading-tight text-ink-2">{info.tagline[k]}</p>
                </div>
                {action(h, () => onShop("habitat", "equip", h.id), () => onShop("habitat", "unlock", h.id))}
              </div>
            );
          })}
        </div>
      )}

      {tab === "accessories" && (
        <div className="mt-3">
          <ShellWardrobe companion={companion} busy={busy} guest={guest} banner={false} onAction={onAccessory} />
        </div>
      )}
    </div>
  );
}
