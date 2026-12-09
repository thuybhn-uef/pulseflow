"use client";

/** OttiSip /app shell: 3 calm destinations (Lagoon · History · Cove) + header, settings, share, toasts. */
import { BarChart3, Store, Waves } from "lucide-react";
import { useState } from "react";
import { bff } from "@/lib/bff";
import { useLanguage } from "@/lib/i18n";
import { ShareCardModal } from "../desk";
import { LoadingOrError } from "../studio/StudioHeader";
import { SettingsDrawer, Toasts } from "../studio/Modals";
import { AppHeader } from "./AppHeader";
import { CoveView } from "./CoveView";
import { HistoryView } from "./HistoryView";
import { HomeLagoon } from "./HomeLagoon";
import { useOttiSip } from "./useOttiSip";

type Section = "home" | "history" | "cove";

export default function OttiSipApp() {
  const app = useOttiSip();
  const { t } = useLanguage();
  const [section, setSection] = useState<Section>("home");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const { dash, live, isGuest, busy, run } = app;

  if (!dash || !live) {
    const e = app.loadError;
    return (
      <LoadingOrError
        error={e === null ? null : (app.errText(e) ?? (e instanceof Error && e.message ? e.message : t.studio.unknownError))}
        onRetry={app.load}
      />
    );
  }

  const tabs: Array<{ id: Section; label: string; icon: React.ReactNode }> = [
    { id: "home", label: t.os.nav.home, icon: <Waves size={18} /> },
    { id: "history", label: t.os.nav.history, icon: <BarChart3 size={18} /> },
    { id: "cove", label: t.os.nav.cove, icon: <Store size={18} /> },
  ];
  const go = (next: Section) => {
    setSection(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const tab = (item: (typeof tabs)[number], mobile: boolean) => {
    const active = section === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => go(item.id)}
        aria-current={active ? "page" : undefined}
        className={
          mobile
            ? `flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold transition ${active ? "bg-teal-soft text-teal-ink" : "text-ink-2 active:bg-sand"}`
            : `flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${active ? "bg-teal text-white shadow-sm" : "text-ink-2 hover:bg-sand hover:text-ink"}`
        }
      >
        {item.icon}
        <span>{item.label}</span>
      </button>
    );
  };
  const saveSettings = (patch: Parameters<typeof bff.updateSettings>[0]) => run(() => bff.updateSettings(patch), () => t.studio.toastSaved);

  return (
    <div className="relative min-h-dvh overflow-x-clip">
      <AppHeader account={app.account} onOpenSettings={() => setSettingsOpen(true)}>
        <nav aria-label={t.os.nav.sections} className="glass hidden gap-1 rounded-2xl p-1 lg:flex">
          {tabs.map((x) => tab(x, false))}
        </nav>
      </AppHeader>

      <main className={section === "home" ? "lg:mx-auto lg:max-w-[1200px] lg:px-10 lg:py-6" : "mx-auto max-w-[1440px] px-3 pb-24 pt-4 sm:px-6 sm:pt-6 lg:px-10 lg:pb-12"}>
        {section === "home" && (
          <HomeLagoon
            dash={dash}
            isGuest={isGuest}
            busy={busy}
            justDrankKey={app.justDrankKey}
            celebrateKey={app.celebrateKey}
            onLog={app.logDrink}
            onPet={app.petSfx}
            onCheckIn={app.checkIn}
          />
        )}
        {section === "history" && (
          <HistoryView
            dash={dash}
            isGuest={isGuest}
            busy={busy}
            onCheckIn={app.checkIn}
            onClaim={app.claimQuest}
            onUndo={(id) => run(() => bff.deleteIntake(id), () => t.studio.toastRemoved)}
            onSaveSettings={saveSettings}
            onLogNow={() => go("home")}
          />
        )}
        {section === "cove" && (
          <CoveView
            dash={dash}
            companion={app.companion}
            isGuest={isGuest}
            busy={busy}
            onShop={app.onShop}
            onAccessory={app.onAccessory}
            onBuyFreeze={app.buyFreeze}
            onShare={() => app.shareGate(() => setShareOpen(true))}
          />
        )}
      </main>

      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={dash.settings}
        busy={busy}
        onSave={saveSettings}
        onDeleteAccount={!isGuest && app.auth?.user ? app.onDeleteAccount : undefined}
        onExportData={!isGuest && app.auth?.user ? app.onExportData : undefined}
      />
      <ShareCardModal open={shareOpen} onClose={() => setShareOpen(false)} dash={dash} />
      <Toasts toasts={app.toasts} raised={section === "home"} />

      <nav
        aria-label={t.os.nav.sections}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper/95 backdrop-blur-xl lg:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="mx-auto grid max-w-md grid-cols-3 gap-1 px-2 py-1.5">{tabs.map((x) => tab(x, true))}</div>
      </nav>
    </div>
  );
}
