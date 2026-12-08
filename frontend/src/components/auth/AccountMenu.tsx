"use client";

/** Header account pill: avatar, shells, sign-in modal trigger, logout. */
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, Loader2, LogOut, Shell } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { AuthMeResponse, AuthMutationResponse } from "@/lib/types";
import { PNAME, useAuthText } from "./copy";
import { AuthModal } from "./AuthModal";
import { DeleteAccount } from "./DeleteAccount";

/* ---------------- AccountMenu ---------------- */

const AVATAR_COLORS = ["#0E8A9D", "#2E7D5B", "#D96B38", "#C98A1A", "#D1495B", "#0B7485"];

function Avatar({ name, url, size = 28 }: { name: string; url: string | null; size?: number }) {
  if (url)
    return <img src={url} alt="" width={size} height={size} referrerPolicy="no-referrer" className="rounded-full object-cover ring-1 ring-line" style={{ width: size, height: size }} />;
  const initials = name.trim().split(/\s+/).slice(-2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "?";
  const color = AVATAR_COLORS[[...name].reduce((s, c) => s + c.charCodeAt(0), 0) % AVATAR_COLORS.length];
  return (
    <span className="grid shrink-0 place-items-center rounded-full text-[11px] font-bold text-white" style={{ width: size, height: size, background: color }}>
      {initials}
    </span>
  );
}

export function AccountMenu({
  auth,
  shells,
  onAuthed,
  onLogout,
  onDeleteAccount,
  modalOpen,
  onModalOpenChange,
  note,
}: {
  auth: AuthMeResponse | null;
  shells?: number;
  onAuthed: (res: AuthMutationResponse) => void;
  onLogout: () => Promise<void> | void;
  /** Resolves true once the account is gone (menu closes); false keeps it open to retry. */
  onDeleteAccount?: () => Promise<boolean>;
  /** Lift the sign-in modal so guest-gated buttons elsewhere open this same modal. */
  modalOpen?: boolean;
  onModalOpenChange?: (open: boolean) => void;
  note?: string | null;
}) {
  const a = useAuthText();
  const [localModal, setLocalModal] = useState(false);
  const modal = modalOpen ?? localModal;
  const setModal = onModalOpenChange ?? setLocalModal;
  const [menu, setMenu] = useState(false);
  const [busy, setBusy] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const user = auth?.user ?? null;

  useEffect(() => {
    if (!menu) return;
    const onDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenu(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(false);
    };
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [menu]);

  if (!user)
    return (
      <>
        <button
          type="button"
          onClick={() => setModal(true)}
          aria-label={a.guestPill}
          className="flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-terra-soft px-2.5 text-xs font-semibold text-terra-ink ring-1 ring-terra/30 transition hover:bg-terra-soft"
        >
          <Shell size={14} className="shrink-0 text-terra-ink" />
          <span className="hidden sm:inline">{a.guestPill}</span>
        </button>
        <AuthModal
          open={modal}
          onClose={() => setModal(false)}
          initialMode="register"
          providers={auth?.providers}
          shells={shells}
          note={note}
          onSuccess={(res) => {
            setModal(false);
            onAuthed(res);
          }}
        />
      </>
    );

  return (
    <div ref={menuRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setMenu((m) => !m)}
        aria-expanded={menu}
        className="flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-sand pl-1 pr-2 text-xs font-semibold text-ink ring-1 ring-line transition hover:bg-sand-2"
      >
        <Avatar name={user.name} url={user.avatarUrl} />
        <span className="hidden max-w-[8rem] truncate sm:inline">{user.name}</span>
        <ChevronDown size={14} className="shrink-0 text-ink-2" />
      </button>
      <AnimatePresence>
        {menu && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            className="absolute right-0 top-full z-[65] mt-2 w-64 rounded-2xl bg-card p-4 shadow-2xl ring-1 ring-line"
          >
            <div className="flex items-center gap-3">
              <Avatar name={user.name} url={user.avatarUrl} size={40} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
                <p className="truncate text-xs text-ink-2">{user.email}</p>
              </div>
            </div>
            <p className="mt-3 text-[10px] font-semibold uppercase tracking-wider text-muted">{a.connected}</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {user.providers.map((p) => (
                <span key={p} className="inline-flex items-center gap-1 rounded-full bg-sage-soft px-2 py-0.5 text-[11px] font-medium text-sage-ink">
                  <Check size={11} /> {PNAME[p] ?? p}
                </span>
              ))}
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onLogout();
                } finally {
                  setBusy(false);
                  setMenu(false);
                }
              }}
              className="mt-4 flex h-9 w-full items-center justify-center gap-2 rounded-xl bg-sand text-xs font-semibold text-ink ring-1 ring-line transition hover:bg-coral-soft hover:text-coral-ink disabled:opacity-60"
            >
              {busy ? <Loader2 size={14} className="animate-spin" /> : <LogOut size={14} />} {a.logout}
            </button>
            {onDeleteAccount && (
              <div className="mt-2 border-t border-line pt-2">
                <DeleteAccount onDelete={async () => (await onDeleteAccount()) && setMenu(false)} />
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
