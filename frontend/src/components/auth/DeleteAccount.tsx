"use client";

/** Danger zone (App Store 5.1.1(v)): two-step inline confirm before erasing the member account. */
import { AlertTriangle, Loader2, Trash2 } from "lucide-react";
import { useState } from "react";
import { useAuthText } from "./copy";

export function DeleteAccount({ onDelete }: { onDelete: () => Promise<unknown> }) {
  const a = useAuthText();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!confirming)
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="flex h-9 w-full items-center justify-center gap-2 rounded-xl text-xs font-semibold text-coral-ink transition hover:bg-coral-soft"
      >
        <Trash2 size={14} /> {a.deleteAccount}
      </button>
    );

  return (
    <div role="alertdialog" aria-label={a.deleteTitle} className="rounded-2xl bg-coral-soft p-3 ring-1 ring-coral/30">
      <p className="flex items-center gap-1.5 text-sm font-semibold text-coral-ink">
        <AlertTriangle size={15} className="shrink-0" /> {a.deleteTitle}
      </p>
      <p className="mt-1.5 text-xs leading-relaxed text-ink-2">{a.deleteWarn}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => setConfirming(false)}
          className="h-9 min-w-0 flex-1 rounded-xl bg-card px-3 text-xs font-semibold text-ink ring-1 ring-line transition hover:bg-sand disabled:opacity-60"
        >
          {a.cancel}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await onDelete();
            } finally {
              setBusy(false);
              setConfirming(false);
            }
          }}
          className="flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl bg-coral px-3 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
        >
          {busy && <Loader2 size={14} className="animate-spin" />} {a.deleteConfirm}
        </button>
      </div>
    </div>
  );
}
