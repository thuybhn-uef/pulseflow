/** Shared gates for the /app shell: guest lock badge and the loading / can't-reach screen. */
import { AlertTriangle, Loader2, Lock, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useLanguage } from "@/lib/i18n";

/** Tiny lock badge on member-only buttons for guests. */
export function GuestLock() {
  return (
    <span className="absolute -right-1.5 -top-1.5 grid h-4 w-4 place-items-center rounded-full bg-ink text-white ring-2 ring-paper" aria-hidden>
      <Lock size={9} strokeWidth={3} />
    </span>
  );
}

export function LoadingOrError({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  const { t } = useLanguage();
  if (!error)
    return (
      <div className="grid min-h-dvh place-items-center">
        <div className="flex flex-col items-center gap-3 text-ink-2">
          <Loader2 className="animate-spin text-teal-ink" size={28} />
          <p className="text-sm">{t.studio.syncing}</p>
        </div>
      </div>
    );
  return (
    <div className="grid min-h-dvh place-items-center px-5">
      <div className="glass max-w-md rounded-3xl p-8 text-center">
        <AlertTriangle className="mx-auto text-terra-ink" size={32} />
        <h1 className="mt-4 font-display text-xl font-semibold text-ink">{t.studio.cantReach}</h1>
        <p className="mt-2 text-sm text-ink-2">{t.studio.serverHint}</p>
        <p className="mt-3 text-xs text-muted">{error}</p>
        <div className="mt-6 flex justify-center gap-3">
          <button type="button" onClick={onRetry} className="inline-flex items-center gap-2 rounded-xl bg-teal px-4 py-2 text-sm font-semibold text-white">
            <RefreshCw size={15} /> {t.studio.retry}
          </button>
          <Link href="/" className="rounded-xl bg-sand px-4 py-2 text-sm text-ink">{t.studio.backHome}</Link>
        </div>
      </div>
    </div>
  );
}
