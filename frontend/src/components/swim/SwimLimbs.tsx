/**
 * Per-species limbs for the horizontal swim rig (pet faces +x, torso centred on 0,0, rx 32 × ry 17).
 * `back` = far-side limbs drawn behind the torso, `front` = near-side limbs + tail drawn over it.
 * All motion is CSS (.swim-paddle / .swim-flipper / .swim-tail / .swim-kick) so the rAF engine stays cheap.
 */
import type { CompanionSpecies } from "@/lib/types";
import { LOOKS } from "../companion/PetParts";

export type SwimPose = "swim" | "float";
type Look = (typeof LOOKS)[CompanionSpecies];

/** A paddling limb: an invisible stalk stretches the box up to the shoulder so it rotates around the joint. */
function Paddle({ x, y, rx, ry, fill, alt, kind = "swim-paddle", tilt = 0 }: { x: number; y: number; rx: number; ry: number; fill: string; alt?: boolean; kind?: string; tilt?: number }) {
  return (
    <g className={`${kind}${alt ? " swim-alt" : ""}`}>
      <rect x={x - 1} y={y - ry - 4} width="2" height={ry + 4} opacity={0} />
      <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={fill} transform={tilt ? `rotate(${tilt} ${x} ${y})` : undefined} />
    </g>
  );
}

function Toes({ x, y, c }: { x: number; y: number; c: string }) {
  return (
    <g fill={c}>
      <circle cx={x - 2.6} cy={y + 4.6} r="1.3" />
      <circle cx={x} cy={y + 5.4} r="1.3" />
      <circle cx={x + 2.6} cy={y + 4.6} r="1.3" />
    </g>
  );
}

function Tail({ species, L, pose }: { species: CompanionSpecies; L: Look; pose: SwimPose }) {
  const y = pose === "float" ? -4 : 1;
  switch (species) {
    case "sea_otter":
      return <ellipse className="swim-tail" cx="-44" cy={y} rx="15" ry="5.2" fill={L.dark} />;
    case "axolotl":
      return (
        <g className="swim-tail">
          <path d={`M-26 ${y - 7} Q-56 ${y - 6} -68 ${y + 1} Q-56 ${y + 8} -26 ${y + 8}Z`} fill={L.dark} />
          <path d={`M-30 ${y - 7} Q-54 ${y - 16} -66 ${y} Q-52 ${y - 8} -30 ${y - 4}Z`} fill="#FCD9E2" opacity="0.85" />
        </g>
      );
    case "seal":
      return (
        <g className="swim-tail">
          <ellipse cx="-40" cy={y - 4} rx="11" ry="4.6" fill={L.dark} transform={`rotate(-24 -40 ${y - 4})`} />
          <ellipse cx="-40" cy={y + 5} rx="11" ry="4.6" fill={L.dark} transform={`rotate(24 -40 ${y + 5})`} />
        </g>
      );
    case "penguin":
      return (
        <g className="swim-tail">
          <path d={`M-30 ${y - 4} L-44 ${y} L-30 ${y + 5}Z`} fill={L.dark} />
          <ellipse cx="-30" cy={y + 9} rx="6.5" ry="3" fill="#F7931E" />
          <ellipse cx="-34" cy={y + 6} rx="6.5" ry="3" fill="#F59E0B" />
        </g>
      );
    default:
      return <ellipse cx="-31" cy={y - 2} rx="3.5" ry="3" fill={L.dark} />; // capybara stub
  }
}

export function SwimLimbs({ species, layer, pose }: { species: CompanionSpecies; layer: "back" | "front"; pose: SwimPose }) {
  const L = LOOKS[species] ?? LOOKS.sea_otter;
  const back = layer === "back";
  const shade = back ? 0.72 : 1;

  if (pose === "float") {
    // Belly-up: feet poke out of the water at the rear, paws rest on the chest (drawn by SwimPet with the shell).
    if (back) return null;
    return (
      <g>
        <Tail species={species} L={L} pose="float" />
        {species === "penguin" ? (
          <>
            <ellipse className="swim-kick" cx="-24" cy="-16" rx="5" ry="3" fill="#F7931E" />
            <ellipse className="swim-kick swim-alt" cx="-16" cy="-18" rx="5" ry="3" fill="#F59E0B" />
          </>
        ) : (
          <>
            <ellipse className="swim-kick" cx="-24" cy="-15" rx={L.flipper ? 7 : 5} ry={L.flipper ? 3.4 : 4.4} fill={L.dark} />
            <ellipse className="swim-kick swim-alt" cx="-15" cy="-17" rx={L.flipper ? 7 : 5} ry={L.flipper ? 3.4 : 4.4} fill={L.dark} />
          </>
        )}
      </g>
    );
  }

  const g = (children: React.ReactNode) => <g opacity={shade}>{children}</g>;
  switch (species) {
    case "penguin":
      return back
        ? g(<Paddle kind="swim-flipper" alt x={4} y={10} rx={5.5} ry={15} fill={L.dark} />)
        : (
          <>
            <Tail species={species} L={L} pose="swim" />
            <Paddle kind="swim-flipper" x={8} y={12} rx={6} ry={16} fill={L.dark} tilt={-8} />
          </>
        );
    case "seal":
      return back
        ? g(<Paddle alt x={12} y={13} rx={5} ry={10} fill={L.dark} tilt={20} />)
        : (
          <>
            <Tail species={species} L={L} pose="swim" />
            <Paddle x={16} y={14} rx={5.5} ry={11} fill={L.dark} tilt={20} />
          </>
        );
    case "axolotl":
      return back
        ? g(
            <>
              <Paddle alt x={12} y={14} rx={3} ry={6} fill={L.dark} />
              <Paddle x={-16} y={13} rx={3} ry={6} fill={L.dark} />
            </>,
          )
        : (
          <>
            <Tail species={species} L={L} pose="swim" />
            <Paddle x={18} y={15} rx={3.2} ry={6.5} fill={L.dark} />
            <Toes x={18} y={15} c={L.dark} />
            <Paddle alt x={-10} y={15} rx={3.2} ry={6.5} fill={L.dark} />
            <Toes x={-10} y={15} c={L.dark} />
          </>
        );
    case "capybara":
      return back
        ? g(
            <>
              <Paddle alt x={12} y={13} rx={4.2} ry={7.5} fill={L.dark} />
              <Paddle x={-20} y={12} rx={4.6} ry={7.5} fill={L.dark} />
            </>,
          )
        : (
          <>
            <Tail species={species} L={L} pose="swim" />
            <Paddle x={18} y={14} rx={4.4} ry={8} fill={L.dark} />
            <Paddle alt x={-14} y={14} rx={4.8} ry={8} fill={L.dark} />
          </>
        );
    default:
      // sea otter: small front paws, big webbed hind feet + rudder tail
      return back
        ? g(
            <>
              <Paddle alt x={14} y={13} rx={4.2} ry={5.5} fill={L.dark} />
              <Paddle x={-18} y={12} rx={5.6} ry={7.5} fill={L.dark} />
            </>,
          )
        : (
          <>
            <Tail species={species} L={L} pose="swim" />
            <Paddle x={18} y={14} rx={4.5} ry={6} fill={L.dark} />
            <Paddle alt x={-12} y={14} rx={6} ry={8} fill={L.dark} />
          </>
        );
  }
}
