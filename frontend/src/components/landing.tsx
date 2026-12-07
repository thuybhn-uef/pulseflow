"use client";

import { AnimatePresence, LayoutGroup, motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Coffee,
  Database,
  Droplet,
  Eye,
  Layers,
  MonitorSmartphone,
  Play,
  RotateCcw,
  Server,
  Sparkles,
  Star,
  Waves,
  Wifi,
  WifiOff,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { bff } from "@/lib/bff";
import { SAMPLE_CATALOG, SAMPLE_LIVE } from "@/lib/sample";
import type { LandingViewModel } from "@/lib/types";
import { DynamicIsland, PhoneStudio, type IslandMode, type PhoneScreen } from "./phone";
import { ACCENT, Ring, SectionTitle } from "./ui";

type Source = "loading" | "live" | "offline";

const FALLBACK_ARCH = [
  { layer: "BFF", role: "Fastify routes + presenters shape one view-model per screen" },
  { layer: "Application", role: "Use cases: log intake, undo, eye break, settings, reset day" },
  { layer: "Domain", role: "Pure TypeScript: hydration factors, 5h caffeine decay, energy score" },
  { layer: "Infrastructure", role: "SQLite repositories behind domain ports" },
];

const FALLBACK_FAQS = [
  {
    question: "Why not just count glasses of water?",
    answer:
      "Because a double espresso and a glass of electrolyte mix don't hydrate you the same way. PulseFlow weighs each drink by its hydration factor and tracks what your body actually keeps.",
  },
  {
    question: "How is the caffeine number calculated?",
    answer:
      "Every caffeinated drink decays with a 5-hour half-life. PulseFlow adds up what's still active right now and projects how much will be left at your bedtime.",
  },
  {
    question: "What is the 20-20-20 rule?",
    answer: "Every 20 minutes, look at something about 20 feet (6 m) away for 20 seconds. PulseFlow counts down the cycle and nudges you from the Dynamic Island.",
  },
  {
    question: "Is this medical advice?",
    answer: "No. PulseFlow is a wellness habit tool. Talk to a doctor about caffeine sensitivity, eye strain or hydration needs tied to a health condition.",
  },
];

export default function Landing() {
  const [data, setData] = useState<LandingViewModel | null>(null);
  const [source, setSource] = useState<Source>("loading");

  useEffect(() => {
    let alive = true;
    bff
      .landing()
      .then((d) => {
        if (!alive) return;
        setData(d);
        setSource("live");
      })
      .catch(() => alive && setSource("offline"));
    return () => {
      alive = false;
    };
  }, []);

  const live = data?.previewLiveActivity ?? SAMPLE_LIVE;
  const catalog = data?.drinkCatalog?.length ? data.drinkCatalog : SAMPLE_CATALOG;

  return (
    <main className="relative overflow-x-clip">
      <Nav source={source} />
      <Hero live={live} tagline={data?.brand.tagline} />
      <Showcase live={live} source={source} />
      <Pillars catalog={catalog} />
      <Architecture layers={data?.architectureSummary?.length ? data.architectureSummary : FALLBACK_ARCH} />
      <Pricing />
      <Reviews />
      <Faq faqs={data?.faqs?.length ? data.faqs : FALLBACK_FAQS} />
      <Footer version={data?.brand.version} />
    </main>
  );
}

/* ---------------- Nav ---------------- */

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 font-display text-lg font-semibold text-white">
      <span className="relative grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-cyan-400 via-violet-400 to-amber-400">
        <Waves size={17} className="text-slate-950" strokeWidth={2.6} />
      </span>
      PulseFlow
    </Link>
  );
}

function SourceChip({ source }: { source: Source }) {
  if (source === "loading") return <span className="text-xs text-slate-500">Connecting…</span>;
  const liveOk = source === "live";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${
        liveOk ? "bg-emerald-400/10 text-emerald-300" : "bg-amber-400/10 text-amber-300"
      }`}
      title={liveOk ? "Data from GET /bff/v1/landing" : "BFF unreachable — showing a static offline sample"}
    >
      {liveOk ? <Wifi size={12} /> : <WifiOff size={12} />}
      {liveOk ? "Live BFF data" : "Offline sample"}
    </span>
  );
}

function Nav({ source }: { source: Source }) {
  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <div className="mx-auto mt-3 flex max-w-6xl items-center justify-between rounded-2xl bg-[#070b14]/75 px-4 py-2.5 glass sm:px-5">
        <Logo />
        <nav className="hidden items-center gap-6 text-sm text-slate-300 md:flex">
          <a href="#live" className="hover:text-white">Live Activity</a>
          <a href="#pillars" className="hover:text-white">Three pillars</a>
          <a href="#architecture" className="hover:text-white">Architecture</a>
          <a href="#pricing" className="hover:text-white">Pricing</a>
          <a href="#faq" className="hover:text-white">FAQ</a>
        </nav>
        <div className="flex items-center gap-3">
          <SourceChip source={source} />
          <Link href="/app" className="rounded-xl bg-white px-3.5 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-200">
            Open app
          </Link>
        </div>
      </div>
    </header>
  );
}

/* ---------------- Hero ---------------- */

function Orb({ color, size, x, y, depth }: { color: string; size: number; x: string; y: string; depth: number; }) {
  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute rounded-full blur-3xl"
      style={{ width: size, height: size, left: x, top: y, background: color, opacity: 0.35 }}
      animate={{ scale: [1, 1.15, 1] }}
      transition={{ duration: 4 + depth, repeat: Infinity, ease: "easeInOut" }}
    />
  );
}

function Hero({ live, tagline }: { live: typeof SAMPLE_LIVE; tagline?: string }) {
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 50, damping: 20 });
  const sy = useSpring(my, { stiffness: 50, damping: 20 });
  const near = { x: useTransform(sx, (v) => v * 40), y: useTransform(sy, (v) => v * 40) };
  const far = { x: useTransform(sx, (v) => v * -25), y: useTransform(sy, (v) => v * -25) };
  const glowX = useTransform(sx, (v) => `${50 + v * 30}%`);
  const glowY = useTransform(sy, (v) => `${40 + v * 30}%`);
  const glow = useTransform([glowX, glowY], ([gx, gy]) => `radial-gradient(600px circle at ${gx} ${gy}, rgb(34 211 238 / 0.12), transparent 60%)`);
  const [mode, setMode] = useState<IslandMode>("compact");

  // Auto-cycle the hero island until the visitor touches it.
  const [auto, setAuto] = useState(true);
  useEffect(() => {
    if (!auto) return;
    const order: IslandMode[] = ["minimal", "compact", "expanded", "compact"];
    let i = 1;
    const t = setInterval(() => setMode(order[i++ % order.length]), 2600);
    return () => clearInterval(t);
  }, [auto]);

  return (
    <section
      className="relative flex min-h-[100dvh] items-center pt-28 pb-20"
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        mx.set((e.clientX - r.left) / r.width - 0.5);
        my.set((e.clientY - r.top) / r.height - 0.5);
      }}
    >
      <div className="grain pointer-events-none absolute inset-0" />
      <motion.div className="pointer-events-none absolute inset-0" style={{ background: glow }} />
      <motion.div className="pointer-events-none absolute inset-0" style={near}>
        <Orb color={ACCENT.hydra} size={420} x="8%" y="12%" depth={1} />
        <Orb color={ACCENT.caff} size={260} x="72%" y="58%" depth={2} />
      </motion.div>
      <motion.div className="pointer-events-none absolute inset-0" style={far}>
        <Orb color={ACCENT.eye} size={360} x="60%" y="4%" depth={3} />
      </motion.div>

      <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-300"
          >
            <Sparkles size={13} className="text-amber-300" /> {tagline ?? "Your workday, in rhythm."}
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08 }}
            className="mt-5 font-display text-5xl font-semibold leading-[1.04] tracking-tight text-white sm:text-6xl lg:text-7xl"
          >
            Third coffee at 4pm?
            <br />
            <span className="text-gradient">Your 11pm self noticed.</span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.16 }}
            className="mt-6 max-w-xl text-lg leading-relaxed text-slate-400"
          >
            PulseFlow tracks the water you actually absorb, the caffeine still in your system, and the screen breaks your eyes keep
            asking for, then folds all three into one Energy Rhythm Score on your Dynamic Island.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.24 }}
            className="mt-9 flex flex-wrap gap-3"
          >
            <Link
              href="/app"
              className="group inline-flex items-center gap-2 rounded-2xl bg-cyan-300 px-6 py-3.5 font-semibold text-slate-950 shadow-[0_0_40px_-8px_rgb(34_211_238/0.8)] transition hover:bg-cyan-200"
            >
              Open PulseFlow <ArrowRight size={18} className="transition group-hover:translate-x-1" />
            </Link>
            <a href="#live" className="inline-flex items-center gap-2 rounded-2xl border border-white/15 px-6 py-3.5 font-semibold text-white transition hover:bg-white/5">
              <Play size={16} /> Try the Live Activity
            </a>
          </motion.div>
          <div className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-400">
            <span className="flex items-center gap-2"><Droplet size={15} className="text-cyan-300" /> 7 drinks, 7 hydration factors</span>
            <span className="flex items-center gap-2"><Coffee size={15} className="text-amber-300" /> 5-hour caffeine half-life</span>
            <span className="flex items-center gap-2"><Eye size={15} className="text-violet-300" /> 20-20-20 eye breaks</span>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2, duration: 0.6 }}
          className="glass relative rounded-[36px] p-6"
          onPointerDown={() => setAuto(false)}
        >
          <div className="relative h-[260px] overflow-hidden rounded-[28px] bg-gradient-to-b from-[#0d1b2a] to-[#070b14] pt-4">
            <LayoutGroup id="hero-island">
              <DynamicIsland live={live} mode={mode} onModeChange={(m) => { setAuto(false); setMode(m); }} />
            </LayoutGroup>
            <p className="absolute inset-x-0 bottom-4 text-center text-xs text-slate-500">Tap the island to expand it</p>
          </div>
          <div className="mt-5 flex justify-center gap-2">
            {(["minimal", "compact", "expanded"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => { setAuto(false); setMode(m); }}
                className={`rounded-full px-3 py-1 text-xs capitalize transition ${mode === m ? "bg-white text-slate-950" : "bg-white/5 text-slate-400 hover:text-white"}`}
              >
                {m}
              </button>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}

/* ---------------- Live Activity Showcase ---------------- */

function Showcase({ live, source }: { live: typeof SAMPLE_LIVE; source: Source }) {
  const [screen, setScreen] = useState<PhoneScreen>("app");
  const [mode, setMode] = useState<IslandMode>("expanded");
  const copy: Record<PhoneScreen, { t: string; d: string }> = {
    app: { t: "Dynamic Island", d: "Minimal shows a single hydration ring. Compact adds your percentage and the next eye break. Expanded gives you the whole rhythm and a one-tap +250ml." },
    lock: { t: "Lock Screen, frosted", d: "Glance at your phone between meetings: water absorbed, caffeine still active, minutes until your eyes get a break. No unlock needed." },
    home: { t: "Square widget", d: "A liquid fill that rises as you drink. The +250ml button logs water straight from the home screen." },
  };
  return (
    <section id="live" className="relative mx-auto max-w-6xl scroll-mt-24 px-5 py-28">
      <SectionTitle
        eyebrow="Live Activity Studio"
        title="Your rhythm, one glance away"
        sub="Switch screens and island sizes below. Everything here is rendered from the same view-model the BFF sends to the app."
      />
      <div className="mt-16 grid items-center gap-14 lg:grid-cols-[1fr_auto]">
        <div className="order-2 space-y-4 lg:order-1">
          {(Object.keys(copy) as PhoneScreen[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setScreen(k)}
              className={`block w-full rounded-3xl p-6 text-left transition ${screen === k ? "glass ring-1 ring-cyan-300/40" : "hover:bg-white/[0.03]"}`}
            >
              <h3 className="font-display text-xl font-semibold text-white">{copy[k].t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{copy[k].d}</p>
            </button>
          ))}
          <p className="px-6 text-xs text-slate-500">
            Source: <code className="text-slate-400">GET /bff/v1/landing → previewLiveActivity</code>
            {source === "offline" && " (BFF offline, static sample shown)"}
          </p>
        </div>
        <div className="order-1 lg:order-2">
          <PhoneStudio live={live} screen={screen} onScreenChange={setScreen} mode={mode} onModeChange={setMode} />
        </div>
      </div>
    </section>
  );
}

/* ---------------- 3 Pillars Bento ---------------- */

function Pillars({ catalog }: { catalog: typeof SAMPLE_CATALOG }) {
  return (
    <section id="pillars" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-28">
      <SectionTitle eyebrow="Three pillars, one score" title="Water, caffeine, eyes. Measured properly." />
      <div className="mt-16 grid gap-5 md:grid-cols-6">
        <HydrationCard catalog={catalog} />
        <CaffeineCard />
        <EyeBreakCard />
        <ScoreCard />
      </div>
    </section>
  );
}

function BentoCard({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.5 }}
      className={`glass relative overflow-hidden rounded-[28px] p-7 ${className}`}
    >
      {children}
    </motion.div>
  );
}

function HydrationCard({ catalog }: { catalog: typeof SAMPLE_CATALOG }) {
  return (
    <BentoCard className="md:col-span-3">
      <Droplet className="text-cyan-300" />
      <h3 className="mt-4 font-display text-2xl font-semibold text-white">Not every cup counts the same</h3>
      <p className="mt-2 text-sm text-slate-400">Each drink carries a hydration factor. PulseFlow logs the volume and what your body actually keeps.</p>
      <div className="mt-6 space-y-2.5">
        {catalog.map((d, i) => (
          <div key={d.type} className="flex items-center gap-3 text-sm">
            <span className="w-36 shrink-0 truncate text-slate-300">{d.label}</span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/5">
              <motion.div
                className="h-full rounded-full"
                style={{ background: d.accentColor }}
                initial={{ width: 0 }}
                whileInView={{ width: `${(d.hydrationFactor / 1.15) * 100}%` }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.06, duration: 0.7 }}
              />
            </div>
            <span className="w-12 text-right font-mono text-xs tabular-nums text-slate-300">×{d.hydrationFactor.toFixed(2)}</span>
          </div>
        ))}
      </div>
    </BentoCard>
  );
}

// Illustrative only: 200mg at 2pm decaying with a 5h half-life, values rounded.
const DEMO_CURVE = [200, 151, 115, 87, 66, 50, 38];

function CaffeineCard() {
  const w = 320;
  const h = 150;
  const pts = DEMO_CURVE.map((mg, i) => [(i / 6) * w, h - (mg / 200) * (h - 16) - 4] as const);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  return (
    <BentoCard className="md:col-span-3">
      <Coffee className="text-amber-300" />
      <h3 className="mt-4 font-display text-2xl font-semibold text-white">Half of that latte is still awake at 7pm</h3>
      <p className="mt-2 text-sm text-slate-400">Caffeine fades with a ~5-hour half-life. PulseFlow shows what's active now, what's left at bedtime, and your last safe cup.</p>
      <svg viewBox={`0 0 ${w} ${h + 20}`} className="mt-6 w-full" role="img" aria-label="Illustrative caffeine decay curve from 200mg to 38mg over 12 hours">
        <defs>
          <linearGradient id="cf" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#F59E0B" stopOpacity="0.35" />
            <stop offset="1" stopColor="#F59E0B" stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1="0" x2={w} y1={h - (50 / 200) * (h - 16) - 4} y2={h - (50 / 200) * (h - 16) - 4} stroke="#A78BFA" strokeDasharray="4 4" strokeOpacity="0.6" />
        <text x={4} y={h - (50 / 200) * (h - 16) + 12} fontSize="10" fill="#C4B5FD">sleep-safe ≤ 50mg</text>
        <motion.path d={`${d} L${w} ${h} L0 ${h}Z`} fill="url(#cf)" initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} />
        <motion.path
          d={d}
          fill="none"
          stroke="#F59E0B"
          strokeWidth="3"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 1.4, ease: "easeOut" }}
        />
        {["2pm", "4pm", "6pm", "8pm", "10pm", "12am", "2am"].map((l, i) => (
          <text key={l} x={(i / 6) * w} y={h + 16} fontSize="10" fill="#64748b" textAnchor={i === 0 ? "start" : i === 6 ? "end" : "middle"}>
            {l}
          </text>
        ))}
      </svg>
      <p className="mt-1 text-[11px] text-slate-500">Illustration: one 200mg coffee at 2pm.</p>
    </BentoCard>
  );
}

function EyeBreakCard() {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (left === null || left <= 0) return;
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  const running = left !== null && left > 0;
  return (
    <BentoCard className="md:col-span-2">
      <Eye className="text-violet-300" />
      <h3 className="mt-4 font-display text-2xl font-semibold text-white">20 · 20 · 20</h3>
      <p className="mt-2 text-sm text-slate-400">Every 20 minutes, look 20 feet away for 20 seconds. Try one now.</p>
      <div className="mt-6 flex items-center gap-5">
        <Ring value={left === null ? 1 : left / 20} size={96} stroke={7} color={ACCENT.eye}>
          <span className="font-display text-2xl font-semibold tabular-nums text-white">{left === null ? "20" : left}</span>
        </Ring>
        <button
          type="button"
          onClick={() => setLeft(20)}
          disabled={running}
          className="inline-flex items-center gap-2 rounded-xl bg-violet-400/15 px-4 py-2.5 text-sm font-semibold text-violet-200 transition hover:bg-violet-400/25 disabled:opacity-60"
        >
          {left === 0 ? <><RotateCcw size={15} /> Again</> : running ? "Look far away…" : <><Play size={15} /> Start 20s</>}
        </button>
      </div>
      <AnimatePresence>
        {left === 0 && (
          <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 text-sm text-emerald-300">
            Nice. Your eyes just got their break.
          </motion.p>
        )}
      </AnimatePresence>
    </BentoCard>
  );
}

function ScoreCard() {
  const parts = [
    { l: "Hydration", pts: 50, c: ACCENT.hydra, d: "absorbed water vs. your daily goal" },
    { l: "Eye breaks", pts: 25, c: ACCENT.eye, d: "completed breaks out of 8 a day" },
    { l: "Caffeine balance", pts: 25, c: ACCENT.caff, d: "active load and bedtime projection" },
  ];
  return (
    <BentoCard className="md:col-span-4">
      <Sparkles className="text-cyan-300" />
      <h3 className="mt-4 font-display text-2xl font-semibold text-white">One Energy Rhythm Score, 0–100</h3>
      <p className="mt-2 text-sm text-slate-400">Peak Flow at 80+, Steady Rhythm at 55+, Recharge Soon at 30+. Below that, Low Battery.</p>
      <div className="mt-6 flex h-4 overflow-hidden rounded-full">
        {parts.map((p, i) => (
          <motion.div
            key={p.l}
            style={{ background: p.c }}
            initial={{ width: 0 }}
            whileInView={{ width: `${p.pts}%` }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 + i * 0.15, duration: 0.6 }}
          />
        ))}
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        {parts.map((p) => (
          <div key={p.l}>
            <p className="flex items-center gap-2 text-sm font-semibold text-white">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.c }} /> {p.l} · {p.pts} pts
            </p>
            <p className="mt-1 text-xs text-slate-400">{p.d}</p>
          </div>
        ))}
      </div>
    </BentoCard>
  );
}

/* ---------------- Architecture ---------------- */

const LAYER_STYLE: Record<string, { icon: React.ReactNode; color: string }> = {
  bff: { icon: <Server size={18} />, color: ACCENT.hydra },
  application: { icon: <Layers size={18} />, color: ACCENT.eye },
  domain: { icon: <Sparkles size={18} />, color: ACCENT.caff },
  infrastructure: { icon: <Database size={18} />, color: "#34D399" },
};

function layerStyle(name: string) {
  const key = Object.keys(LAYER_STYLE).find((k) => name.toLowerCase().includes(k));
  return key ? LAYER_STYLE[key] : { icon: <Layers size={18} />, color: "#94a3b8" };
}

function Architecture({ layers }: { layers: Array<{ layer: string; role: string }> }) {
  return (
    <section id="architecture" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-28">
      <SectionTitle
        eyebrow="Under the hood"
        title="Layered core, one BFF door"
        sub="The browser never does the math. Every screen asks the BFF for a ready-made view-model, and every write returns fresh dashboard and Live Activity snapshots in one round-trip."
      />
      <div className="mx-auto mt-16 max-w-3xl">
        <div className="grid grid-cols-2 gap-4">
          {[
            { t: "Next.js web", s: "/  and  /app  ·  :3000", icon: <MonitorSmartphone size={18} />, dim: false },
            { t: "Native iOS (next)", s: "Dynamic Island & widgets", icon: <MonitorSmartphone size={18} />, dim: true },
          ].map((c) => (
            <div key={c.t} className={`glass rounded-2xl p-4 ${c.dim ? "opacity-50" : ""}`}>
              <p className="flex items-center gap-2 font-semibold text-white">{c.icon} {c.t}</p>
              <p className="mt-1 text-xs text-slate-400">{c.s}</p>
            </div>
          ))}
        </div>
        <Connector label="/bff/v1/*" />
        {layers.map((l, i) => {
          const st = layerStyle(l.layer);
          return (
            <div key={l.layer}>
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="glass flex items-center gap-4 rounded-2xl p-4"
                style={{ boxShadow: `inset 3px 0 0 ${st.color}` }}
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ background: `${st.color}22`, color: st.color }}>
                  {st.icon}
                </span>
                <div>
                  <p className="font-semibold text-white">{l.layer}</p>
                  <p className="text-sm text-slate-400">{l.role}</p>
                </div>
              </motion.div>
              {i < layers.length - 1 && <Connector />}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Connector({ label }: { label?: string }) {
  return (
    <div className="relative mx-auto flex h-10 w-px justify-center bg-gradient-to-b from-cyan-300/60 to-violet-300/40">
      <motion.span
        className="absolute h-2 w-2 -translate-x-[0.5px] rounded-full bg-cyan-300 shadow-[0_0_10px_#22d3ee]"
        animate={{ top: ["0%", "100%"] }}
        transition={{ duration: 1.4, repeat: Infinity, ease: "easeIn" }}
      />
      {label && <span className="absolute left-4 top-1/2 -translate-y-1/2 whitespace-nowrap font-mono text-[11px] text-cyan-300">{label}</span>}
    </div>
  );
}

/* ---------------- Pricing & Reviews (demo-labelled) ---------------- */

function DemoBadge({ children }: { children: React.ReactNode }) {
  return (
    <p className="mx-auto mt-5 w-fit rounded-full border border-amber-300/30 bg-amber-300/10 px-3 py-1 text-xs font-medium text-amber-200">{children}</p>
  );
}

function Pricing() {
  const tiers = [
    { n: "Free", p: "$0", d: "Everything you need to find your rhythm.", f: ["All 7 drinks + hydration factors", "Caffeine half-life tracker", "20-20-20 eye-break timer", "7-day streak"], hi: false },
    { n: "Pro", p: "$3.99", d: "For people who live on their lock screen.", f: ["Everything in Free", "Dynamic Island & Lock Screen Live Activity", "Home Screen widget quick-log", "Custom goals & bedtime cutoff"], hi: true },
    { n: "Team", p: "$2.49", d: "Per seat, for studios and dev teams.", f: ["Everything in Pro", "Shared break reminders", "Anonymous team rhythm trends", "Priority support"], hi: false },
  ];
  return (
    <section id="pricing" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-28">
      <SectionTitle eyebrow="Pricing" title="Simple plans, no surprises" />
      <DemoBadge>Demo preview: illustrative pricing, not on sale yet</DemoBadge>
      <div className="mt-12 grid gap-5 md:grid-cols-3">
        {tiers.map((t) => (
          <div key={t.n} className={`glass relative rounded-[28px] p-7 ${t.hi ? "ring-1 ring-cyan-300/50" : ""}`}>
            {t.hi && <span className="absolute -top-3 left-7 rounded-full bg-cyan-300 px-2.5 py-0.5 text-[11px] font-bold text-slate-950">Most picked</span>}
            <p className="font-display text-lg font-semibold text-white">{t.n}</p>
            <p className="mt-3 font-display text-4xl font-semibold text-white">
              {t.p}
              <span className="text-sm font-normal text-slate-400">/mo</span>
            </p>
            <p className="mt-2 text-sm text-slate-400">{t.d}</p>
            <ul className="mt-6 space-y-2.5 text-sm text-slate-300">
              {t.f.map((f) => (
                <li key={f} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-cyan-300" /> {f}</li>
              ))}
            </ul>
            <Link href="/app" className={`mt-7 block rounded-xl py-2.5 text-center text-sm font-semibold transition ${t.hi ? "bg-cyan-300 text-slate-950 hover:bg-cyan-200" : "bg-white/5 text-white hover:bg-white/10"}`}>
              Try the demo
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}

function Reviews() {
  const reviews = [
    { q: "I stopped ordering the 5pm cold brew once I saw the bedtime number. Sleeping noticeably better.", who: "Backend developer", tag: "Persona A" },
    { q: "The compact island is the only reminder I don't swipe away. My eyes feel less fried by Friday.", who: "Product designer", tag: "Persona B" },
    { q: "Matcha counting as 0.88 of a glass finally explained why I was always behind on water.", who: "QA engineer", tag: "Persona C" },
  ];
  return (
    <section className="mx-auto max-w-6xl px-5 pb-28">
      <SectionTitle eyebrow="What it feels like" title="Small nudges, calmer evenings" />
      <DemoBadge>Demo preview: sample personas written by the team, not real customer reviews</DemoBadge>
      <div className="mt-12 grid gap-5 md:grid-cols-3">
        {reviews.map((r) => (
          <figure key={r.tag} className="glass rounded-[28px] p-7">
            <div className="flex gap-0.5 text-amber-300">{Array.from({ length: 5 }, (_, i) => <Star key={i} size={14} fill="currentColor" />)}</div>
            <blockquote className="mt-4 text-slate-200">&ldquo;{r.q}&rdquo;</blockquote>
            <figcaption className="mt-5 text-sm text-slate-400">
              {r.who} · <span className="text-slate-500">{r.tag}</span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

/* ---------------- FAQ ---------------- */

function Faq({ faqs }: { faqs: Array<{ question: string; answer: string }> }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="faq" className="mx-auto max-w-3xl scroll-mt-24 px-5 py-28">
      <SectionTitle eyebrow="FAQ" title="Questions worth asking" />
      <div className="mt-12 space-y-3">
        {faqs.map((f, i) => {
          const isOpen = open === i;
          return (
            <div key={f.question} className="glass overflow-hidden rounded-2xl">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? null : i)}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-medium text-white"
              >
                {f.question}
                <motion.span animate={{ rotate: isOpen ? 180 : 0 }}><ChevronDown size={18} className="text-slate-400" /></motion.span>
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
                    <p className="px-5 pb-5 text-sm leading-relaxed text-slate-400">{f.answer}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Footer({ version }: { version?: string }) {
  return (
    <footer className="border-t border-white/5">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-10 text-sm text-slate-500 sm:flex-row">
        <Logo />
        <p>PulseFlow is a wellness habit tool, not medical advice.{version ? ` · ${version}` : ""}</p>
        <Link href="/app" className="text-cyan-300 hover:text-cyan-200">Open the app →</Link>
      </div>
    </footer>
  );
}
