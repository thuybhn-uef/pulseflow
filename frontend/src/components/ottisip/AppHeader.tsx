"use client";

/** Sticky /app header: OttiSip logo, Island Studio link (1 click to /studio), language, settings, account. */
import { Settings, Smartphone } from "lucide-react";
import Link from "next/link";
import type { ComponentProps } from "react";
import { useLanguage } from "@/lib/i18n";
import { AccountMenu } from "../auth";
import { LangSwitch } from "../ui";
import { OttiSipLogo } from "./OttiSipLogo";

export function AppHeader({ account, onOpenSettings, children }: { account: ComponentProps<typeof AccountMenu>; onOpenSettings: () => void; children?: React.ReactNode }) {
  const { t } = useLanguage();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-6 lg:px-10">
        <Link href="/app" className="flex min-w-0 shrink items-center" aria-label="OttiSip">
          <OttiSipLogo size={34} wordmark wordmarkClassName="hidden min-[400px]:inline" />
        </Link>
        {children}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Link
            href="/studio"
            aria-label={t.os.nav.studioAria}
            title={t.os.nav.studio}
            className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#10343B] px-2.5 text-xs font-bold text-white transition hover:bg-[#0B5563]"
          >
            <Smartphone size={15} />
            <span className="hidden sm:inline">{t.os.nav.studio}</span>
          </Link>
          <AccountMenu {...account} />
          <LangSwitch />
          <button
            type="button"
            onClick={onOpenSettings}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-sand text-ink-2 transition hover:bg-sand-2 hover:text-ink"
            aria-label={t.studio.openSettings}
          >
            <Settings size={18} />
          </button>
        </div>
      </div>
    </header>
  );
}
