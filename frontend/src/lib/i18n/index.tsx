"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { DrinkType } from "../types";
import { en, type Dict } from "./en";
import { vi } from "./vi";

export type Lang = "vi" | "en";
// Storage key keeps the pre-rebrand name on purpose: renaming it would reset every saved language choice.
const STORAGE_KEY = "pulseflow-lang";

const DICTS: Record<Lang, Dict> = { en, vi };

interface LanguageCtx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: Dict;
  /** Translate an English string that came from the BFF; unknown strings pass through. */
  tr: (s: string) => string;
  /** Display name of a drink, keyed by its type so it follows the UI language. */
  drink: (type: DrinkType, fallback: string) => string;
  /** Locale tag for Intl formatting. */
  locale: string;
}

const Ctx = createContext<LanguageCtx | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("vi");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "en" || saved === "vi") setLangState(saved);
    } catch {
      /* storage unavailable */
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {
      /* storage unavailable */
    }
  }, []);

  const value = useMemo<LanguageCtx>(() => {
    const t = DICTS[lang];
    return {
      lang,
      setLang,
      t,
      // The BFF still says "PulseFlow" (contract literal); rebrand on display. Dict keys use the new name.
      tr: (s) => {
        const b = s.replace(/PulseFlow/g, "OttiSip");
        return t.srv[s] ?? t.srv[b] ?? b;
      },
      drink: (type, fallback) => t.drinks[type] ?? fallback,
      locale: lang === "vi" ? "vi-VN" : "en-US",
    };
  }, [lang, setLang]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLanguage() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useLanguage must be used inside <LanguageProvider>");
  return ctx;
}
