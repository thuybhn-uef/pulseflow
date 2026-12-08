"use client";

/** 6-box email OTP input (paste / arrow keys / backspace). */
import { useRef } from "react";

/* ---------------- 6-box OTP input ---------------- */

export const OTP_LEN = 6;
export const emptyOtp = () => Array<string>(OTP_LEN).fill("");

export function OtpInput({ value, onChange, invalid, label }: { value: string[]; onChange: (v: string[]) => void; invalid?: boolean; label: (i: number) => string }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const focus = (i: number) => refs.current[Math.max(0, Math.min(OTP_LEN - 1, i))]?.focus();
  // Writes `digits` starting at box `start` (handles typing, paste and SMS/email autofill alike).
  const fill = (start: number, digits: string) => {
    const next = [...value];
    [...digits].slice(0, OTP_LEN - start).forEach((d, k) => (next[start + k] = d));
    onChange(next);
    focus(start + digits.length);
  };

  return (
    <div className="grid grid-cols-6 gap-2" onPaste={(e) => {
      const digits = e.clipboardData.getData("text").replace(/\D/g, "");
      if (!digits) return;
      e.preventDefault();
      fill(digits.length >= OTP_LEN ? 0 : Math.max(0, refs.current.indexOf(document.activeElement as HTMLInputElement)), digits);
    }}>
      {value.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={d}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          autoFocus={i === 0}
          maxLength={OTP_LEN}
          aria-label={label(i + 1)}
          aria-invalid={invalid}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            let digits = e.target.value.replace(/\D/g, "");
            // Typing over a filled box (caret not selected) yields 2 chars: keep only the new one.
            if (d && digits.length === 2) digits = digits.replace(d, "") || d;
            if (digits.length > 1) return fill(digits.length >= OTP_LEN ? 0 : i, digits);
            const next = [...value];
            next[i] = digits;
            onChange(next);
            if (digits) focus(i + 1);
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !d && i > 0) {
              e.preventDefault();
              const next = [...value];
              next[i - 1] = "";
              onChange(next);
              focus(i - 1);
            } else if (e.key === "ArrowLeft") focus(i - 1);
            else if (e.key === "ArrowRight") focus(i + 1);
          }}
          className={`h-12 w-full rounded-xl bg-sand text-center font-display text-lg font-bold text-ink outline-none ring-1 transition focus:bg-sand ${
            invalid ? "ring-coral/30" : d ? "ring-teal/30 focus:ring-teal/30" : "ring-line focus:ring-teal/30"
          }`}
        />
      ))}
    </div>
  );
}
