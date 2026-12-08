"use client";

/** Portal AuthModal + full-page /login & /register body. */
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { bff } from "@/lib/bff";
import type { AuthMeResponse } from "@/lib/types";
import { LangSwitch } from "../ui";
import { useAuthText, type EntryMode } from "./copy";
import { AuthCard, type AuthCardProps } from "./AuthForm";

/* ---------------- AuthModal ---------------- */

export function AuthModal({ open, onClose, ...card }: AuthCardProps & { open: boolean; onClose: () => void }) {
  const a = useAuthText();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-ink/30 p-4 backdrop-blur-[2px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            className="relative w-full max-w-[420px]"
            initial={{ y: 24, scale: 0.97 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: 12, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={onClose}
              aria-label={a.close}
              className="absolute right-4 top-4 z-10 grid h-8 w-8 place-items-center rounded-lg text-ink-2 transition hover:bg-sand-2 hover:text-ink"
            >
              <X size={16} />
            </button>
            <AuthCard {...card} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/* ---------------- /login & /register page body ---------------- */

export function AuthPage({ mode }: { mode: EntryMode }) {
  const a = useAuthText();
  const router = useRouter();
  const [auth, setAuth] = useState<AuthMeResponse | null>(null);
  const [oauthError, setOauthError] = useState<string | null>(null);

  useEffect(() => {
    // Read the query here (not useSearchParams) so static prerendering needs no Suspense boundary.
    setOauthError(new URLSearchParams(window.location.search).get("oauth_error"));
    bff.authMe().then(setAuth, () => {});
  }, []);

  return (
    <main className="relative grid min-h-dvh place-items-center px-4 py-10">
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full bg-teal-soft blur-3xl" />
        <div className="absolute -right-40 bottom-0 h-[460px] w-[460px] rounded-full bg-terra-soft blur-3xl" />
      </div>
      <div className="flex w-full max-w-[420px] flex-col gap-4">
        <div className="flex items-center justify-between text-sm">
          <Link href="/app" className="flex items-center gap-1.5 text-ink-2 hover:text-ink">
            <ArrowLeft size={15} /> {a.backApp}
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/" className="text-ink-2 hover:text-ink">
              {a.home}
            </Link>
            <LangSwitch />
          </div>
        </div>
        <AuthCard
          initialMode={mode}
          providers={auth?.providers}
          oauthError={oauthError}
          onSuccess={(res) => router.push(res.mergedFromGuest ? "/app?merged=1" : "/app")}
        />
      </div>
    </main>
  );
}
