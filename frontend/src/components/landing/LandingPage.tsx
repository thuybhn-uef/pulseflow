"use client";

/**
 * Step 3 Animated Showcase Landing Page for OttiSip (`/`).
 * Combines live swimming Lagoon hero, real hydration math + safety, iPhone 18 Live Activity showcase,
 * 5 studio-illustrated companions, and smooth FAQ.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { bff } from "@/lib/bff";
import { useLanguage } from "@/lib/i18n";
import { LANDING_COPY } from "@/lib/i18n/landing";
import { SAMPLE_CATALOG } from "@/lib/sample";
import type { AuthMeResponse, DrinkCatalogItem } from "@/lib/types";
import { AccountMenu } from "../auth";
import { OttiSipLogo } from "../ottisip/OttiSipLogo";
import { LangSwitch } from "../ui";
import { CrewGallery, FaqAndClosing } from "./CrewAndFaq";
import { HeroStage } from "./HeroStage";
import { HydrationMath } from "./HydrationMath";
import { IslandShowcase } from "./IslandShowcase";

export default function LandingPage() {
  const { lang } = useLanguage();
  const nav = LANDING_COPY[lang].nav;
  const [catalog, setCatalog] = useState<DrinkCatalogItem[]>(SAMPLE_CATALOG);
  const [auth, setAuth] = useState<AuthMeResponse | null>(null);
  const refreshAuth = () => bff.authMe().then(setAuth, () => {});

  useEffect(() => {
    let alive = true;
    bff
      .landing()
      .then((d) => {
        if (alive && d.drinkCatalog?.length) setCatalog(d.drinkCatalog);
      })
      .catch(() => {});
    bff.authMe().then((me) => alive && setAuth(me), () => {});
    return () => {
      alive = false;
    };
  }, []);

  return (
    <main className="relative overflow-x-clip bg-paper text-ink">
      <header className="fixed inset-x-0 top-0 z-50 px-3 sm:px-5">
        <div className="mx-auto mt-3 flex max-w-6xl items-center justify-between gap-2 rounded-2xl border border-black/5 bg-paper/90 px-3 py-2 shadow-sm backdrop-blur-md sm:px-5 sm:py-2.5">
          <Link href="/" className="flex shrink-0 items-center gap-2 font-display text-base font-bold text-ink sm:text-lg">
            <OttiSipLogo size={34} />
            <span>
              Otti<span className="text-teal-ink">Sip</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-ink-2 md:flex">
            <a href="#preview" className="transition hover:text-ink">{nav.preview}</a>
            <a href="#math" className="transition hover:text-ink">{nav.math}</a>
            <a href="#island" className="transition hover:text-ink">{nav.island}</a>
            <a href="#crew" className="transition hover:text-ink">{nav.crew}</a>
            <a href="#faq" className="transition hover:text-ink">{nav.faq}</a>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <AccountMenu
              auth={auth}
              onAuthed={refreshAuth}
              onLogout={async () => {
                await bff.logout().catch(() => {});
                await refreshAuth();
              }}
            />
            <LangSwitch />
            <Link
              href="/app"
              className="whitespace-nowrap rounded-xl bg-teal px-3 py-2 text-xs font-semibold text-white transition hover:bg-teal-deep sm:px-4 sm:text-sm"
            >
              {nav.openApp}
            </Link>
          </div>
        </div>
      </header>

      <HeroStage />
      <HydrationMath catalog={catalog} />
      <IslandShowcase />
      <CrewGallery />
      <FaqAndClosing />
    </main>
  );
}
