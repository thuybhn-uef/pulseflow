"use client";

/** Cove: shop (pets, habitats, accessories, mates), streak shields and the share card. */
import { Share2 } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import type { AccessoryId, CompanionViewModel, DashboardViewModel } from "@/lib/types";
import { StreakShieldCard } from "../progression";
import { CoveShop, type ShopAction } from "../shop";
import { GuestLock } from "../studio/StudioHeader";

export function CoveView({
  dash,
  companion,
  isGuest,
  busy,
  onShop,
  onAccessory,
  onBuyFreeze,
  onShare,
}: {
  dash: DashboardViewModel;
  companion: CompanionViewModel;
  isGuest: boolean;
  busy: boolean;
  onShop: (category: "species" | "habitat" | "pair", action: ShopAction, id: string) => void;
  onAccessory: (action: ShopAction, id: AccessoryId) => void;
  onBuyFreeze: () => void;
  onShare: () => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="space-y-4 lg:grid lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-start lg:gap-6 lg:space-y-0">
      <div className="min-w-0">
        <CoveShop companion={companion} busy={busy} guest={isGuest} onShop={onShop} onAccessory={onAccessory} />
      </div>
      <div className="min-w-0 space-y-4">
        {dash.progression && <StreakShieldCard p={dash.progression} shells={companion.shells} isGuest={isGuest} busy={busy} onBuy={onBuyFreeze} />}
        <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-[24px] p-4">
          <div className="min-w-0">
            <p className="font-display text-sm font-semibold text-ink">{t.os.cove.shareTitle}</p>
            <p className="text-xs text-ink-2">{t.os.cove.shareSub}</p>
          </div>
          <button
            type="button"
            onClick={onShare}
            className="relative inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-terra px-3.5 text-xs font-bold text-white transition hover:bg-terra-deep"
          >
            {isGuest && <GuestLock />}
            <Share2 size={14} /> {t.desk.share}
          </button>
        </div>
      </div>
    </div>
  );
}
