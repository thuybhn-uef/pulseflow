"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ArrowLeft, Check, ChevronDown, Info, Loader2, LogOut, Shell, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BFF_URL, BffError, OAUTH_URL, bff } from "@/lib/bff";
import { useLanguage, type Lang } from "@/lib/i18n";
import type { AuthMeResponse, AuthMutationResponse, AuthProvider } from "@/lib/types";
import { OttiAvatar } from "./otti";
import { LangSwitch } from "./ui";

/* ---------------- Copy (VI default / EN) ---------------- */

type OAuth = "google" | "facebook";
const PNAME: Record<AuthProvider, string> = { password: "Email", google: "Google", facebook: "Facebook" };

const TEXT = {
  vi: {
    saveTitle: (n: number) => (n > 0 ? `Lưu Otti & ${n} vỏ sò của bạn` : "Lưu Otti của bạn"),
    loginTitle: "Chào mừng trở lại!",
    saveSub: "Tạo tài khoản để giữ tiến độ trên mọi thiết bị — dữ liệu khách sẽ được gộp tự động.",
    loginSub: "Đăng nhập để tiếp tục nhịp của bạn. Tiến độ khách hiện tại sẽ được gộp vào tài khoản.",
    login: "Đăng nhập",
    register: "Đăng ký",
    withP: (p: string) => `Tiếp tục với ${p}`,
    needsEnv: "Cần cấu hình .env",
    or: "hoặc dùng email",
    name: "Tên hiển thị",
    email: "Email",
    password: "Mật khẩu",
    pwHint: "Ít nhất 8 ký tự",
    nameReq: "Hãy nhập tên hiển thị.",
    emailBad: "Email chưa hợp lệ.",
    pwShort: "Mật khẩu cần ít nhất 8 ký tự.",
    pwReq: "Hãy nhập mật khẩu.",
    create: "Tạo tài khoản",
    working: "Đang xử lý…",
    errExists: "Email này đã được đăng ký. Hãy đăng nhập nhé.",
    errInvalid: "Email hoặc mật khẩu không đúng.",
    errNetwork: "Không kết nối được máy chủ PulseFlow. Kiểm tra BFF rồi thử lại.",
    errGeneric: "Có lỗi xảy ra, thử lại nhé.",
    notConfigured: (p: string) =>
      `Đăng nhập bằng ${p} chưa được bật trên máy chủ này. Email + mật khẩu dùng được ngay; ${p} sẽ hoạt động sau khoảng 3 phút khi bạn điền khóa vào backend/.env (xem docs/DEPLOY_AND_OAUTH_GUIDE.md).`,
    oauthFailed: (p: string) => `Không thể đăng nhập bằng ${p}. Thử lại hoặc dùng email + mật khẩu nhé.`,
    guestPill: "Khách · Lưu Otti",
    guest: "Khách",
    connected: "Đã liên kết",
    logout: "Đăng xuất",
    close: "Đóng",
    toastMerged: "Đã lưu Otti! Toàn bộ tiến độ khách đã gộp vào tài khoản 🎉",
    toastWelcome: (name: string) => `Chào mừng, ${name}!`,
    toastOAuth: (p: string) => `Đã đăng nhập bằng ${p} — chào mừng bạn!`,
    toastLoggedOut: "Đã đăng xuất. Bạn đang ở chế độ khách.",
    backApp: "Về ứng dụng",
    home: "Trang chủ",
  },
  en: {
    saveTitle: (n: number) => (n > 0 ? `Save Otti & your ${n} shells` : "Save your Otti"),
    loginTitle: "Welcome back!",
    saveSub: "Create an account to keep your progress on every device — guest data merges automatically.",
    loginSub: "Log in to pick up your rhythm. Your current guest progress merges into your account.",
    login: "Log in",
    register: "Sign up",
    withP: (p: string) => `Continue with ${p}`,
    needsEnv: "Needs .env keys",
    or: "or use email",
    name: "Display name",
    email: "Email",
    password: "Password",
    pwHint: "At least 8 characters",
    nameReq: "Enter a display name.",
    emailBad: "Enter a valid email.",
    pwShort: "Password needs at least 8 characters.",
    pwReq: "Enter your password.",
    create: "Create account",
    working: "Working…",
    errExists: "That email is already registered — try logging in.",
    errInvalid: "Invalid email or password.",
    errNetwork: "Can't reach the PulseFlow server. Check the BFF and try again.",
    errGeneric: "Something went wrong, please try again.",
    notConfigured: (p: string) =>
      `${p} sign-in isn't enabled on this server yet. Email + password works right now; ${p} activates in about 3 minutes once you add its keys to backend/.env (see docs/DEPLOY_AND_OAUTH_GUIDE.md).`,
    oauthFailed: (p: string) => `Couldn't sign in with ${p}. Try again or use email + password.`,
    guestPill: "Guest · Save Otti",
    guest: "Guest",
    connected: "Connected",
    logout: "Log out",
    close: "Close",
    toastMerged: "Otti saved! Your guest progress was merged into your account 🎉",
    toastWelcome: (name: string) => `Welcome, ${name}!`,
    toastOAuth: (p: string) => `Signed in with ${p} — welcome!`,
    toastLoggedOut: "Logged out. You're browsing as a guest.",
    backApp: "Back to app",
    home: "Home",
  },
} satisfies Record<Lang, unknown>;

export function useAuthText() {
  return TEXT[useLanguage().lang];
}

/** Human text for `?oauth_error=<provider>_<reason>`. */
function oauthErrorText(code: string, a: (typeof TEXT)["vi"]) {
  const p: OAuth = code.startsWith("facebook") ? "facebook" : "google";
  return code.endsWith("not_configured") ? a.notConfigured(PNAME[p]) : a.oauthFailed(PNAME[p]);
}

/* ---------------- Brand marks ---------------- */

function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function FacebookF() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="#1877F2" />
      <path fill="#fff" d="M15.1 12.6l.4-2.7h-2.6V8.2c0-.7.4-1.5 1.5-1.5h1.2V4.4s-1.1-.2-2.1-.2c-2.2 0-3.6 1.3-3.6 3.7v2.1H7.5v2.7h2.4V19h3V12.6h2.2z" />
    </svg>
  );
}

/* ---------------- AuthCard ---------------- */

type Mode = "login" | "register";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface AuthCardProps {
  initialMode?: Mode;
  providers?: AuthMeResponse["providers"];
  /** Guest shells to show in the "save Otti" header. */
  shells?: number;
  /** Raw `?oauth_error=` value, if the BFF bounced back here. */
  oauthError?: string | null;
  onSuccess: (res: AuthMutationResponse) => void;
}

export function AuthCard({ initialMode = "register", providers, shells = 0, oauthError, onSuccess }: AuthCardProps) {
  const a = useAuthText();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(oauthError ?? null);
  useEffect(() => setNotice(oauthError ?? null), [oauthError]);

  const isReg = mode === "register";
  const fieldErr = {
    name: isReg && !name.trim() ? a.nameReq : null,
    email: !EMAIL_RE.test(email.trim()) ? a.emailBad : null,
    password: isReg ? (password.length < 8 ? a.pwShort : null) : !password ? a.pwReq : null,
  };
  const invalid = Object.values(fieldErr).some(Boolean);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (invalid || busy) return;
    setBusy(true);
    setError(null);
    try {
      const em = email.trim().toLowerCase();
      const res = isReg ? await bff.register({ name: name.trim(), email: em, password }) : await bff.login({ email: em, password });
      onSuccess(res);
    } catch (err) {
      const code = err instanceof BffError ? err.code : "";
      const status = err instanceof BffError ? err.status : undefined;
      setError(
        code === "CONFLICT" || status === 409
          ? a.errExists
          : code === "UNAUTHORIZED" || status === 401
            ? a.errInvalid
            : code === "NETWORK_ERROR"
              ? a.errNetwork
              : a.errGeneric,
      );
    } finally {
      setBusy(false);
    }
  };

  const switchMode = (m: Mode) => {
    setMode(m);
    setError(null);
    setTouched(false);
  };

  const oauthBtn = (p: OAuth) => {
    const cfg = providers?.[p];
    const disabled = cfg?.enabled === false;
    const rawUrl = cfg?.loginUrl;
    const href = rawUrl ? (rawUrl.startsWith("http") ? rawUrl : `${BFF_URL}${rawUrl.startsWith("/") ? "" : "/"}${rawUrl}`) : OAUTH_URL[p];
    return (
      <a
        key={p}
        href={href}
        onClick={(e) => {
          if (!disabled) return;
          e.preventDefault();
          setNotice(`${p}_not_configured`);
        }}
        className="relative flex h-11 items-center justify-center gap-2.5 rounded-xl bg-white text-sm font-semibold text-slate-800 shadow-sm ring-1 ring-black/5 transition hover:bg-slate-50 active:scale-[0.99]"
      >
        {p === "google" ? <GoogleG /> : <FacebookF />}
        {a.withP(PNAME[p])}
        {disabled && (
          <span className="absolute -top-2 right-2 rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-700 ring-1 ring-amber-300">
            {a.needsEnv}
          </span>
        )}
      </a>
    );
  };

  const input = (key: "name" | "email" | "password", label: string, props: React.InputHTMLAttributes<HTMLInputElement>, value: string, set: (v: string) => void) => {
    const err = touched ? fieldErr[key] : null;
    return (
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-300">{label}</span>
        <input
          {...props}
          value={value}
          onChange={(e) => set(e.target.value)}
          aria-invalid={!!err}
          className={`h-11 w-full rounded-xl bg-white/5 px-3.5 text-sm text-white placeholder:text-slate-500 outline-none ring-1 transition focus:bg-white/[0.07] ${
            err ? "ring-rose-400/70" : "ring-white/10 focus:ring-cyan-300/60"
          }`}
        />
        {err && <span className="mt-1 block text-[11px] text-rose-300">{err}</span>}
      </label>
    );
  };

  return (
    <div className="glass w-full max-w-md rounded-3xl p-6 sm:p-7">
      <div className="flex items-center gap-3">
        <div className="shrink-0 rounded-2xl bg-cyan-300/10 p-1.5 ring-1 ring-cyan-300/20">
          <OttiAvatar mood="hydrated" accessory="none" size={44} />
        </div>
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold leading-tight text-white">{isReg ? a.saveTitle(shells) : a.loginTitle}</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-400">{isReg ? a.saveSub : a.loginSub}</p>
        </div>
      </div>

      <div role="tablist" className="mt-5 grid grid-cols-2 rounded-xl bg-white/5 p-1 ring-1 ring-white/10">
        {(["login", "register"] as Mode[]).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => switchMode(m)}
            className={`relative rounded-lg py-2 text-sm font-semibold transition ${mode === m ? "text-slate-950" : "text-slate-400 hover:text-white"}`}
          >
            {mode === m && <motion.span layoutId="auth-tab" className="absolute inset-0 rounded-lg bg-cyan-300" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
            <span className="relative">{m === "login" ? a.login : a.register}</span>
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-2.5">{(["google", "facebook"] as OAuth[]).map(oauthBtn)}</div>

      <AnimatePresence>
        {notice && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-3 flex gap-2 rounded-xl bg-amber-400/10 p-3 text-xs leading-relaxed text-amber-100 ring-1 ring-amber-300/25">
              <Info size={15} className="mt-0.5 shrink-0 text-amber-300" />
              <span className="flex-1">{oauthErrorText(notice, a)}</span>
              <button type="button" onClick={() => setNotice(null)} aria-label={a.close} className="shrink-0 text-amber-200/70 hover:text-white">
                <X size={14} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-wider text-slate-500">
        <span className="h-px flex-1 bg-white/10" />
        {a.or}
        <span className="h-px flex-1 bg-white/10" />
      </div>

      <form onSubmit={submit} noValidate className="grid gap-3">
        {isReg && input("name", a.name, { autoComplete: "name", maxLength: 80, autoFocus: true }, name, setName)}
        {input("email", a.email, { type: "email", autoComplete: "email", placeholder: "otti@pulseflow.app", autoFocus: !isReg }, email, setEmail)}
        {input(
          "password",
          a.password,
          { type: "password", autoComplete: isReg ? "new-password" : "current-password", maxLength: 128, placeholder: isReg ? a.pwHint : undefined },
          password,
          setPassword,
        )}
        {error && (
          <p role="alert" className="flex items-center gap-2 rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-200 ring-1 ring-rose-400/25">
            <AlertTriangle size={14} className="shrink-0 text-rose-300" /> {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="mt-1 flex h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-300 to-violet-300 text-sm font-bold text-slate-950 transition hover:brightness-110 disabled:opacity-70"
        >
          {busy ? (
            <>
              <Loader2 size={16} className="animate-spin" /> {a.working}
            </>
          ) : isReg ? (
            a.create
          ) : (
            a.login
          )}
        </button>
      </form>
    </div>
  );
}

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
          className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-[#03060d]/70 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            className="relative w-full max-w-md"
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
              className="absolute right-3 top-3 z-10 grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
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

/* ---------------- AccountMenu ---------------- */

const AVATAR_COLORS = ["#22D3EE", "#A78BFA", "#F59E0B", "#34D399", "#F472B6", "#60A5FA"];

function Avatar({ name, url, size = 28 }: { name: string; url: string | null; size?: number }) {
  if (url)
    return <img src={url} alt="" width={size} height={size} referrerPolicy="no-referrer" className="rounded-full object-cover ring-1 ring-white/20" style={{ width: size, height: size }} />;
  const initials = name.trim().split(/\s+/).slice(-2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "?";
  const color = AVATAR_COLORS[[...name].reduce((s, c) => s + c.charCodeAt(0), 0) % AVATAR_COLORS.length];
  return (
    <span className="grid shrink-0 place-items-center rounded-full text-[11px] font-bold text-slate-950" style={{ width: size, height: size, background: color }}>
      {initials}
    </span>
  );
}

export function AccountMenu({
  auth,
  shells,
  onAuthed,
  onLogout,
}: {
  auth: AuthMeResponse | null;
  shells?: number;
  onAuthed: (res: AuthMutationResponse) => void;
  onLogout: () => Promise<void> | void;
}) {
  const a = useAuthText();
  const [modal, setModal] = useState(false);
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
          className="flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-amber-300/10 px-2.5 text-xs font-semibold text-amber-200 shadow-[0_0_18px_-4px_rgba(252,211,77,0.55)] ring-1 ring-amber-300/30 transition hover:bg-amber-300/20"
        >
          <Shell size={14} className="shrink-0 text-amber-300" />
          <span className="hidden sm:inline">{a.guestPill}</span>
        </button>
        <AuthModal
          open={modal}
          onClose={() => setModal(false)}
          initialMode="register"
          providers={auth?.providers}
          shells={shells}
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
        className="flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-white/5 pl-1 pr-2 text-xs font-semibold text-white ring-1 ring-white/10 transition hover:bg-white/10"
      >
        <Avatar name={user.name} url={user.avatarUrl} />
        <span className="hidden max-w-[8rem] truncate sm:inline">{user.name}</span>
        <ChevronDown size={14} className="shrink-0 text-slate-400" />
      </button>
      <AnimatePresence>
        {menu && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            className="absolute right-0 top-full z-[65] mt-2 w-64 rounded-2xl bg-[#0b1220]/95 p-4 shadow-2xl ring-1 ring-white/10 backdrop-blur-xl"
          >
            <div className="flex items-center gap-3">
              <Avatar name={user.name} url={user.avatarUrl} size={40} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">{user.name}</p>
                <p className="truncate text-xs text-slate-400">{user.email}</p>
              </div>
            </div>
            <p className="mt-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">{a.connected}</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {user.providers.map((p) => (
                <span key={p} className="inline-flex items-center gap-1 rounded-full bg-emerald-400/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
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
              className="mt-4 flex h-9 w-full items-center justify-center gap-2 rounded-xl bg-white/5 text-xs font-semibold text-slate-200 ring-1 ring-white/10 transition hover:bg-rose-500/15 hover:text-rose-200 disabled:opacity-60"
            >
              {busy ? <Loader2 size={14} className="animate-spin" /> : <LogOut size={14} />} {a.logout}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------------- /login & /register page body ---------------- */

export function AuthPage({ mode }: { mode: Mode }) {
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
        <div className="absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="absolute -right-40 bottom-0 h-[460px] w-[460px] rounded-full bg-amber-500/10 blur-3xl" />
      </div>
      <div className="flex w-full max-w-md flex-col gap-4">
        <div className="flex items-center justify-between text-sm">
          <Link href="/app" className="flex items-center gap-1.5 text-slate-400 hover:text-white">
            <ArrowLeft size={15} /> {a.backApp}
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/" className="text-slate-400 hover:text-white">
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
