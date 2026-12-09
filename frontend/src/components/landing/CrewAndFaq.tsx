"use client";

/**
 * Step 3 Bottom Sections: 5 studio-illustrated companions gallery + expandable FAQ + closing CTA + footer.
 * Zero fake testimonials or fabricated ratings (per copywriting/SKILL.md).
 */
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, ChevronDown, Heart, Smartphone } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useLanguage } from "@/lib/i18n";
import { LANDING_COPY } from "@/lib/i18n/landing";
import { LegalLinks } from "../ui";
import { OttiSipLogo } from "../ottisip/OttiSipLogo";

export function CrewGallery() {
  const { lang } = useLanguage();
  const c = LANDING_COPY[lang].crew;

  return (
    <section id="crew" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16 sm:px-6 sm:py-24">
      <div className="max-w-2xl">
        <h2 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">{c.h2}</h2>
        <p className="mt-3 text-base leading-relaxed text-ink-2">{c.lead}</p>
      </div>

      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {c.items.map((pet, i) => (
          <motion.article
            key={pet.species}
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-40px" }}
            transition={{ delay: i * 0.05 }}
            className="flex flex-col rounded-[26px] border border-black/5 bg-white/85 p-4 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
          >
            <div className="relative grid h-32 place-items-center overflow-hidden rounded-2xl bg-gradient-to-b from-[#E6F8FA] to-[#B7ECEF] p-2">
              <img
                src={`/pets/${pet.species}-swim.webp`}
                alt={`${pet.name} (${pet.title})`}
                className="h-24 w-auto object-contain drop-shadow-sm"
                loading="lazy"
              />
              <span className="absolute right-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold text-teal-ink">
                {pet.cost}
              </span>
            </div>
            <div className="mt-3.5 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-lg font-bold text-ink">{pet.name}</h3>
                <span className="text-[11px] font-medium text-muted">{pet.title}</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-ink-2">{pet.note}</p>
            </div>
            <p className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-rose-700">
              <Heart size={12} className="fill-rose-400 text-rose-500" />
              {c.mateLabel(pet.mate)}
            </p>
          </motion.article>
        ))}
      </div>
    </section>
  );
}

export function FaqAndClosing() {
  const { lang } = useLanguage();
  const faq = LANDING_COPY[lang].faq;
  const closing = LANDING_COPY[lang].closing;
  const footer = LANDING_COPY[lang].footer;
  const [open, setOpen] = useState<number | null>(0);

  return (
    <>
      <section id="faq" className="mx-auto max-w-3xl scroll-mt-24 px-4 py-14 sm:px-6 sm:py-20">
        <h2 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">{faq.h2}</h2>
        <div className="mt-8 space-y-3">
          {faq.items.map((item, idx) => {
            const isOpen = open === idx;
            return (
              <div key={item.q} className="overflow-hidden rounded-2xl border border-black/5 bg-white/85 shadow-sm">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-display text-base font-semibold text-ink transition hover:bg-sand/40"
                >
                  <span>{item.q}</span>
                  <ChevronDown size={18} className={`shrink-0 text-ink-2 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.22 }}
                      className="overflow-hidden"
                    >
                      <p className="px-5 pb-5 text-sm leading-relaxed text-ink-2">{item.a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-16">
        <div className="relative overflow-hidden rounded-[34px] bg-gradient-to-br from-[#0B5563] via-[#0E7490] to-[#14B8A6] px-6 py-12 text-center text-white shadow-[0_32px_70px_-28px_rgba(11,85,99,0.55)] sm:px-12 sm:py-16">
          <div className="mx-auto flex justify-center">
            <OttiSipLogo size={64} />
          </div>
          <h2 className="mx-auto mt-5 max-w-2xl font-display text-3xl font-bold tracking-tight sm:text-4xl">{closing.h2}</h2>
          <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-white/85">{closing.body}</p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/app"
              className="group inline-flex min-h-[50px] items-center gap-2 rounded-2xl bg-white px-6 py-3 text-base font-bold text-[#0B5563] shadow-lg transition hover:bg-[#F0FDFA] active:scale-[0.98]"
            >
              {closing.ctaPrimary}
              <ArrowRight size={18} className="transition group-hover:translate-x-1" />
            </Link>
            <Link
              href="/studio"
              className="inline-flex min-h-[50px] items-center gap-2 rounded-2xl bg-white/15 px-5 py-3 text-sm font-semibold text-white ring-1 ring-white/30 backdrop-blur transition hover:bg-white/25"
            >
              <Smartphone size={16} />
              {closing.ctaSecondary}
            </Link>
          </div>
          <p className="mt-4 text-xs font-medium text-white/75">{closing.note}</p>
        </div>
      </section>

      <footer className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 border-t border-black/5 px-4 py-8 text-xs text-muted sm:flex-row sm:px-6">
        <p>{footer.rights}</p>
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/studio" className="font-medium text-ink-2 hover:text-ink">
            {footer.studio}
          </Link>
          <LegalLinks />
        </div>
      </footer>
    </>
  );
}
