"use client";

/** AuthCard: email-first login/register, OTP verify + resend countdown, 2-step forgot/reset, enabled OAuth buttons. */
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ArrowLeft, CheckCircle2, Eye, EyeOff, Info, KeyRound, Loader2, Mail, RotateCw, Shell, X, Zap } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { BFF_URL, BffError, OAUTH_URL, bff } from "@/lib/bff";
import type { AuthMeResponse, AuthMutationResponse } from "@/lib/types";
import { OttiAvatar } from "../otti";
import { EMAIL_RE, PNAME, oauthErrorText, useAuthText, type EntryMode, type Mode, type OAuth } from "./copy";
import { OTP_LEN, OtpInput, emptyOtp } from "./OtpVerify";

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


export interface AuthCardProps {
  initialMode?: EntryMode;
  providers?: AuthMeResponse["providers"];
  /** Guest shells to show in the "save Otti" header. */
  shells?: number;
  /** Raw `?oauth_error=` value, if the BFF bounced back here. */
  oauthError?: string | null;
  /** Why sign-in was asked for (a guest tapped a member-only perk). */
  note?: string | null;
  onSuccess: (res: AuthMutationResponse) => void;
}

export function AuthCard({ initialMode = "register", providers, shells = 0, oauthError, note, onSuccess }: AuthCardProps) {
  const a = useAuthText();
  const pwId = useId();
  const [mode, setMode] = useState<Mode>(initialMode);
  /** forgot: "email" = step A (ask for a code), "code" = step B (code + new password). */
  const [step, setStep] = useState<"email" | "code">("email");
  /** Where the verify screen's back link returns to. */
  const [backTo, setBackTo] = useState<EntryMode>("register");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState<string[]>(emptyOtp);
  const [showPw, setShowPw] = useState(false);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ tone: "ok" | "info"; text: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(oauthError ?? null);
  useEffect(() => setNotice(oauthError ?? null), [oauthError]);
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const isReg = mode === "register";
  const isEntry = mode === "login" || mode === "register";
  const codeStep = mode === "verify" || (mode === "forgot" && step === "code");
  const needEmail = isEntry || (mode === "forgot" && step === "email");
  const newPw = isReg || (mode === "forgot" && step === "code");
  const code = otp.join("");
  const fieldErr = {
    name: isReg && !name.trim() ? a.nameReq : null,
    email: needEmail && !EMAIL_RE.test(email.trim()) ? a.emailBad : null,
    password: newPw ? (password.length < 8 ? a.pwShort : null) : mode === "login" && !password ? a.pwReq : null,
    code: codeStep && !/^\d{6}$/.test(code) ? a.codeReq : null,
  };
  const invalid = Object.values(fieldErr).some(Boolean);

  const errText = (err: unknown) => {
    const code = err instanceof BffError ? err.code : "";
    const status = err instanceof BffError ? err.status : undefined;
    if (code === "RATE_LIMITED" || status === 429) return a.errRate;
    if (code === "NETWORK_ERROR") return a.errNetwork;
    if (codeStep && (code === "VALIDATION_ERROR" || status === 400)) return a.errCode;
    if (code === "CONFLICT" || status === 409) return a.errExists;
    if (code === "UNAUTHORIZED" || status === 401) return a.errInvalid;
    return a.errGeneric;
  };

  const go = (m: Mode, keepFlash = false) => {
    setMode(m);
    setError(null);
    setNotice(null);
    setTouched(false);
    if (!keepFlash) setFlash(null);
  };

  /** Lands on a code-entry screen with a fresh OTP and the server's cooldown. */
  const codeSent = (res: { cooldownSec: number; devPreviewCode?: string }) => {
    setOtp(emptyOtp());
    setCooldown(res.cooldownSec || 60);
    setDevCode(res.devPreviewCode ?? null);
  };

  const resend = async (forMode: Mode = mode, to: string = email, okText: string = a.resent) => {
    if (resending) return;
    setResending(true);
    setError(null);
    try {
      const res = forMode === "forgot" ? await bff.forgotPassword({ email: to }) : await bff.resendVerification({ email: to });
      codeSent(res);
      setFlash({ tone: okText === a.resent ? "ok" : "info", text: okText });
    } catch (err) {
      // A code is still in flight (e.g. just registered) — keep the timer honest instead of failing loudly.
      if (err instanceof BffError && (err.code === "RATE_LIMITED" || err.status === 429)) setCooldown((c) => Math.max(c, 60));
      else setError(errText(err));
    } finally {
      setResending(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (invalid || busy) return;
    setBusy(true);
    setError(null);
    const em = email.trim().toLowerCase();
    try {
      if (mode === "register") {
        const res = await bff.register({ name: name.trim(), email: em, password });
        setEmail(res.email);
        setBackTo("register");
        codeSent(res);
        go("verify");
      } else if (mode === "login") {
        try {
          onSuccess(await bff.login({ email: em, password }));
        } catch (err) {
          if (!(err instanceof BffError && (err.code === "EMAIL_NOT_VERIFIED" || err.status === 403))) throw err;
          setEmail(em);
          setBackTo("login");
          setDevCode(null);
          setOtp(emptyOtp());
          go("verify");
          setFlash({ tone: "info", text: a.notVerified });
          void resend("verify", em, a.notVerified);
        }
      } else if (mode === "verify") {
        onSuccess(await bff.verifyEmail({ email, code }));
      } else if (step === "email") {
        const res = await bff.forgotPassword({ email: em });
        setEmail(em);
        setPassword("");
        codeSent(res);
        setStep("code");
        go("forgot");
      } else {
        await bff.resetPassword({ email, code, newPassword: password });
        setPassword("");
        setShowPw(false);
        setStep("email");
        go("login");
        setFlash({ tone: "ok", text: a.resetDone });
      }
    } catch (err) {
      setError(errText(err));
    } finally {
      setBusy(false);
    }
  };

  const enabledOAuth = (["google", "facebook"] as OAuth[]).filter((p) => providers?.[p]?.enabled === true);
  const oauthBtn = (p: OAuth) => {
    const rawUrl = providers?.[p]?.loginUrl;
    const href = rawUrl ? (rawUrl.startsWith("http") ? rawUrl : `${BFF_URL}${rawUrl.startsWith("/") ? "" : "/"}${rawUrl}`) : OAUTH_URL[p];
    return (
      <a
        key={p}
        href={href}
        className="flex h-11 items-center justify-center gap-2 rounded-xl bg-sand px-3 text-sm font-semibold text-ink ring-1 ring-line transition hover:bg-sand-2 hover:ring-line active:scale-[0.98]"
      >
        {p === "google" ? <GoogleG /> : <FacebookF />}
        <span>{PNAME[p]}</span>
      </a>
    );
  };

  const input = (key: "name" | "email", label: string, props: React.InputHTMLAttributes<HTMLInputElement>, value: string, set: (v: string) => void) => {
    const err = touched ? fieldErr[key] : null;
    return (
      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-ink-2">{label}</span>
        <input
          {...props}
          value={value}
          onChange={(e) => set(e.target.value)}
          aria-invalid={!!err}
          className={`h-11 w-full rounded-xl bg-sand px-3.5 text-sm text-ink placeholder:text-muted outline-none ring-1 transition focus:bg-sand ${
            err ? "ring-coral/30" : "ring-line focus:ring-teal/30"
          }`}
        />
        {err && <span className="mt-1 block text-[11px] text-coral-ink">{err}</span>}
      </label>
    );
  };

  const pwErr = touched ? fieldErr.password : null;
  const codeErr = touched ? fieldErr.code : null;
  const pwMissing = Math.max(0, 8 - password.length);

  const head =
    mode === "verify"
      ? { title: a.verifyTitle, sub: null, badge: <Mail size={13} /> }
      : mode === "forgot"
        ? { title: step === "email" ? a.forgotTitle : a.resetTitle, sub: step === "email" ? a.forgotSub : null, badge: <KeyRound size={13} /> }
        : { title: isReg ? a.saveTitle(shells) : a.loginTitle, sub: isReg ? a.saveSub : a.loginSub, badge: null };

  const submitLabel = { login: a.login, register: a.create, verify: a.verifyBtn, forgot: step === "email" ? a.sendReset : a.resetBtn }[mode];

  return (
    <div className="glass w-full max-w-[420px] rounded-3xl p-6 sm:p-8">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`${mode}-${step}`}
          initial={{ opacity: 0, x: 14 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -14 }}
          transition={{ duration: 0.18 }}
        >
          {/* Centered clean Otti header */}
          <div className="flex flex-col items-center text-center">
            <div className="relative mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-teal-soft ring-1 ring-line">
              <OttiAvatar mood="hydrated" accessory="none" size={44} />
              {head.badge && (
                <span className="absolute -bottom-1.5 -right-1.5 grid h-6 w-6 place-items-center rounded-full bg-teal text-white ring-2 ring-card">
                  {head.badge}
                </span>
              )}
            </div>
            <h2 className="font-display text-xl font-bold tracking-tight text-ink">{head.title}</h2>
            <p className="mt-1 max-w-[32ch] text-xs leading-relaxed text-ink-2">
              {head.sub ?? (
                <>
                  {a.sentTo} <strong className="break-all font-semibold text-ink">{email}</strong>
                </>
              )}
            </p>
          </div>

          {note && isEntry && (
            <p className="mt-4 flex items-start gap-2 rounded-xl bg-honey-soft px-3 py-2.5 text-xs font-medium leading-snug text-honey-ink ring-1 ring-honey/30">
              <Shell size={14} className="mt-px shrink-0" />
              <span className="min-w-0 flex-1">{note}</span>
            </p>
          )}

          <form onSubmit={submit} noValidate className="mt-6 grid gap-3.5">
            {flash && (
              <p
                role="status"
                className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs ring-1 ${
                  flash.tone === "ok" ? "bg-sage-soft text-sage-ink ring-sage/30" : "bg-teal-soft text-teal-ink ring-teal/30"
                }`}
              >
                {flash.tone === "ok" ? <CheckCircle2 size={14} className="shrink-0 text-sage-ink" /> : <Info size={14} className="shrink-0 text-teal-ink" />}
                <span className="flex-1">{flash.text}</span>
              </p>
            )}

            {isReg && input("name", a.name, { autoComplete: "name", maxLength: 80, placeholder: a.namePh, autoFocus: true }, name, setName)}
            {needEmail && input("email", a.email, { type: "email", autoComplete: "email", placeholder: a.emailPh, autoFocus: !isReg }, email, setEmail)}

            {codeStep && (
              <div>
                <span className="mb-1.5 block text-xs font-medium text-ink-2">{a.codeLabel}</span>
                <OtpInput value={otp} onChange={setOtp} invalid={!!codeErr} label={a.digit} />
                {codeErr && <span className="mt-1 block text-[11px] text-coral-ink">{codeErr}</span>}
                {devCode && (
                  <button
                    type="button"
                    onClick={() => setOtp(devCode.slice(0, OTP_LEN).split(""))}
                    className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-full bg-terra-soft px-3 py-1.5 text-[11px] font-medium text-terra-ink ring-1 ring-terra/30 transition hover:bg-terra-soft"
                  >
                    <Zap size={12} className="shrink-0 text-terra-ink" />
                    {a.devPill} <strong className="font-display tracking-widest text-ink">{devCode}</strong>
                    <span className="text-terra-ink">· {a.devFill}</span>
                  </button>
                )}
              </div>
            )}

            {(isEntry || newPw) && (
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor={pwId} className="text-xs font-medium text-ink-2">
                    {mode === "forgot" ? a.newPassword : a.password}
                  </label>
                  {mode === "login" && (
                    <button
                      type="button"
                      onClick={() => {
                        setStep("email");
                        go("forgot");
                      }}
                      className="text-[11px] font-medium text-ink-2 transition hover:text-teal-ink"
                    >
                      {a.forgotLink}
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    id={pwId}
                    type={showPw ? "text" : "password"}
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    maxLength={128}
                    placeholder={mode === "login" ? a.pwPhLogin : a.pwHint}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-invalid={!!pwErr}
                    className={`h-11 w-full rounded-xl bg-sand pl-3.5 pr-11 text-sm text-ink placeholder:text-muted outline-none ring-1 transition focus:bg-sand ${
                      pwErr ? "ring-coral/30" : "ring-line focus:ring-teal/30"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? a.hidePw : a.showPw}
                    className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-ink-2 transition hover:bg-sand-2 hover:text-ink"
                  >
                    {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {pwErr ? (
                  <span className="mt-1 block text-[11px] text-coral-ink">{pwErr}</span>
                ) : newPw && password.length > 0 ? (
                  <span className={`mt-1.5 flex items-center gap-1.5 text-[11px] ${pwMissing === 0 ? "text-sage-ink" : "text-ink-2"}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${pwMissing === 0 ? "bg-sage" : "bg-terra"}`} />
                    {pwMissing === 0 ? a.pwReady : a.pwNeed(pwMissing)}
                  </span>
                ) : null}
              </div>
            )}

            {error && (
              <p role="alert" className="flex items-center gap-2 rounded-xl bg-coral-soft px-3 py-2.5 text-xs text-coral-ink ring-1 ring-coral/30">
                <AlertTriangle size={14} className="shrink-0 text-coral-ink" /> {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="mt-1 flex h-11 items-center justify-center gap-2 rounded-xl bg-teal text-sm font-bold text-white transition hover:brightness-110 active:scale-[0.99] disabled:opacity-70"
            >
              {busy ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> {a.working}
                </>
              ) : (
                submitLabel
              )}
            </button>

            {codeStep && (
              <button
                type="button"
                disabled={cooldown > 0 || resending}
                onClick={() => void resend()}
                className="flex items-center justify-center gap-1.5 text-xs font-medium text-teal-ink transition hover:text-teal-ink disabled:cursor-default disabled:text-muted"
              >
                {resending ? <Loader2 size={13} className="animate-spin" /> : <RotateCw size={13} />}
                {cooldown > 0 ? a.resendIn(cooldown) : mode === "verify" ? a.resend : a.resendReset}
              </button>
            )}
          </form>

          {/* Social OAuth: only providers the server has actually enabled */}
          {isEntry && enabledOAuth.length > 0 && (
            <>
              <div className="my-5 flex items-center gap-3 text-[11px] font-medium text-muted">
                <span className="h-px flex-1 bg-sand-2" />
                <span>{a.orSocial}</span>
                <span className="h-px flex-1 bg-sand-2" />
              </div>
              <div className={`grid gap-3 ${enabledOAuth.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>{enabledOAuth.map(oauthBtn)}</div>
            </>
          )}

          <AnimatePresence>
            {notice && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="mt-3 flex gap-2 rounded-xl bg-teal-soft p-3 text-xs leading-relaxed text-teal-ink ring-1 ring-teal/30">
                  <Info size={15} className="mt-0.5 shrink-0 text-teal-ink" />
                  <span className="flex-1">{oauthErrorText(notice, a)}</span>
                  <button type="button" onClick={() => setNotice(null)} aria-label={a.close} className="shrink-0 text-teal-ink hover:text-ink">
                    <X size={14} />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Subtle guest-progress reassurance + clean bottom mode switch */}
          {shells > 0 && mode !== "forgot" && (
            <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-ink-2">
              <Shell size={12} className="shrink-0 text-terra-ink" />
              <span>{a.keepNote}</span>
            </p>
          )}

          <p className="mt-5 border-t border-line pt-4 text-center text-xs text-ink-2">
            {isEntry ? (
              <>
                {isReg ? a.hasAccount : a.noAccount}{" "}
                <button
                  type="button"
                  onClick={() => go(isReg ? "login" : "register")}
                  className="font-semibold text-teal-ink transition hover:text-teal-ink hover:underline"
                >
                  {isReg ? a.switchToLogin : a.switchToReg}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  const target = mode === "verify" ? backTo : step === "code" ? "forgot" : "login";
                  setStep("email");
                  go(target);
                }}
                className="inline-flex items-center gap-1.5 font-semibold text-teal-ink transition hover:text-teal-ink"
              >
                <ArrowLeft size={13} /> {mode === "verify" || step === "code" ? a.backEdit : a.backLogin}
              </button>
            )}
          </p>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
