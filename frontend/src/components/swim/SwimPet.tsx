/**
 * Studio-illustrated swimming companion (Waterllama / Ghibli pastel cel-shaded sprites):
 * uses crisp transparent Retina WebP artwork (/pets/{species}-swim.webp + sea_otter-float.webp)
 * with organic squash-and-stretch propulsion, bobbing, gulp bounce, bubbles & optional accessories.
 * Local SVG space: pet faces +x, centred on (0, 0).
 */
import type { Ref } from "react";
import type { AccessoryId, CompanionSpecies } from "@/lib/types";
import type { OttiDisplayMood } from "../companion/catalog";

export type PetPose = "swim" | "float" | "glide" | "gulp";

const SPRITE_META: Record<CompanionSpecies, { w: number; h: number }> = {
  sea_otter: { w: 122, h: 80 },
  axolotl: { w: 126, h: 68 },
  seal: { w: 118, h: 88 },
  penguin: { w: 112, h: 94 },
  capybara: { w: 118, h: 94 },
};

export function petSpriteUrl(species: CompanionSpecies, floating = false): string {
  if (species === "sea_otter" && floating) return "/pets/sea_otter-float.webp";
  return `/pets/${species}-swim.webp`;
}

/** Optional shop accessories overlaid cleanly on top of the studio artwork. */
function ShopAccessory({ id, floating }: { id: AccessoryId; floating: boolean }) {
  if (id === "none") return null;
  if (id === "boba_float") {
    return (
      <g opacity={0.94}>
        <ellipse cx="-2" cy={floating ? 14 : 10} rx="52" ry="15" fill="none" stroke="#F4A5AE" strokeWidth="7" />
        <ellipse cx="-2" cy={floating ? 12 : 8} rx="50" ry="12" fill="none" stroke="#FFF4F6" strokeWidth="1.5" opacity="0.6" />
      </g>
    );
  }
  const hx = floating ? 30 : 28;
  const hy = floating ? -16 : -14;
  if (id === "sunglasses") {
    return (
      <g transform={`translate(${hx} ${hy})`}>
        <rect x="-15" y="-5" width="12" height="8" rx="3" fill="#1F2421" stroke="#EAB308" strokeWidth="1.2" />
        <rect x="3" y="-5" width="12" height="8" rx="3" fill="#1F2421" stroke="#EAB308" strokeWidth="1.2" />
        <line x1="-3" y1="-1" x2="3" y2="-1" stroke="#EAB308" strokeWidth="1.5" />
      </g>
    );
  }
  if (id === "headphones") {
    return (
      <g transform={`translate(${hx} ${hy - 4})`}>
        <path d="M-19 4 A19 19 0 0 1 19 4" fill="none" stroke="#0E8A9D" strokeWidth="3.5" strokeLinecap="round" />
        <rect x="-23" y="1" width="7" height="12" rx="3.5" fill="#14B8A6" stroke="#0B5563" strokeWidth="1" />
        <rect x="16" y="1" width="7" height="12" rx="3.5" fill="#14B8A6" stroke="#0B5563" strokeWidth="1" />
      </g>
    );
  }
  if (id === "bucket_hat") {
    return (
      <g transform={`translate(${hx} ${hy - 18})`}>
        <ellipse cx="0" cy="7" rx="22" ry="5.5" fill="#FDE68A" stroke="#92400E" strokeWidth="1.2" />
        <path d="M-14 6 Q-12 -10 0 -10 Q12 -10 14 6 Z" fill="#FCD34D" stroke="#92400E" strokeWidth="1.2" />
        <path d="M-13 3 Q0 6 13 3" fill="none" stroke="#0E8A9D" strokeWidth="2.5" />
      </g>
    );
  }
  if (id === "leaf_crown") {
    return (
      <g transform={`translate(${hx} ${hy - 16})`}>
        <path d="M-16 4 Q0 -4 16 4" fill="none" stroke="#2E7D5B" strokeWidth="2" />
        {[-12, -4, 4, 12].map((lx, i) => (
          <ellipse key={lx} cx={lx} cy={i % 2 ? -2 : 0} rx="5.5" ry="3" fill="#4ADE80" stroke="#166534" strokeWidth="0.9" transform={`rotate(${lx * 2} ${lx} 0)`} />
        ))}
      </g>
    );
  }
  return null;
}

export function SwimPet({
  species,
  accessory = "none",
  mood = "chill",
  pose = "swim",
  mate = false,
  joy = false,
  paddle = 0.9,
  headRef,
  bubbles = true,
}: {
  species: CompanionSpecies;
  accessory?: AccessoryId;
  mood?: OttiDisplayMood;
  pose?: PetPose;
  mate?: boolean;
  joy?: boolean;
  paddle?: number;
  headRef?: Ref<SVGGElement>;
  bubbles?: boolean;
}) {
  const floating = pose === "float";
  const hasFloatArt = species === "sea_otter";
  const meta = SPRITE_META[species] ?? SPRITE_META.sea_otter;
  const href = petSpriteUrl(species, floating);
  const style = { ["--paddle" as string]: `${paddle}s` } as React.CSSProperties;
  const motionCls = floating
    ? "swim-bob"
    : pose === "gulp"
      ? "swim-gulp"
      : pose === "glide"
        ? "swim-glide-soft"
        : "swim-propel";

  return (
    <g style={style} className={motionCls}>
      {/* Keep headRef mounted for swim-engine compatibility */}
      <g ref={headRef} />
      {accessory === "boba_float" && !mate && <ShopAccessory id="boba_float" floating={floating} />}
      <g transform={floating && !hasFloatArt ? "rotate(-8)" : undefined}>
        <image
          href={href}
          x={-meta.w / 2}
          y={-meta.h / 2}
          width={meta.w}
          height={meta.h}
          preserveAspectRatio="xMidYMid meet"
        />
        {joy && (
          <g aria-hidden>
            <path d="M46 -34 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 Z" fill="#FDE68A" stroke="#D97706" strokeWidth="0.7" />
            <path d="M-44 -26 l1.4 3.5 3.5 1.4 -3.5 1.4 -1.4 3.5 -1.4 -3.5 -3.5 -1.4 3.5 -1.4 Z" fill="#FDE68A" />
          </g>
        )}
        {mate && (
          <g transform="translate(36 -28)" aria-hidden>
            {[0, 72, 144, 216, 288].map((a) => (
              <ellipse key={a} cy="-4.5" rx="3.2" ry="5" fill="#F9A8C4" stroke="#9D174D" strokeWidth="0.6" transform={`rotate(${a})`} />
            ))}
            <circle r="2.6" fill="#FDE68A" />
          </g>
        )}
        {!mate && accessory !== "boba_float" && <ShopAccessory id={accessory} floating={floating} />}
      </g>
      {bubbles && !floating &&
        [0, 0.85, 1.7].map((d) => (
          <circle
            key={d}
            className="swim-bubble"
            cx={meta.w * 0.44}
            cy={-6}
            r={2 + d * 0.9}
            fill="#fff"
            fillOpacity="0.4"
            stroke="#fff"
            strokeOpacity="0.85"
            strokeWidth="0.8"
            style={{ animationDelay: `${-d}s` }}
          />
        ))}
    </g>
  );
}
