/** V11 posture animator: blends rig poses and drives spine, tail, flippers, paws, head, eyes. */
import { lerp } from "./materials";
import { POSES, SMOOTH_KEYS, type PoseName, type PoseVec, type Rig, type SmoothKey } from "./pets";

/* ---------------- V11 posture animator (the "alive" layer) ---------------- */

export type Drive = Record<SmoothKey, number> & { pose: PoseName; eye: number; mood: string; barrel: number };
export const DRIVE0: Omit<Drive, "pose" | "eye" | "mood"> = { kick: 0, gait: 0, lookYaw: 0, lookPitch: 0, lookRoll: 0, groom: 0, tap: 0, holdL: 0, holdR: 0, wave: 0, hi: 0, cup: 0, barrel: 0 };

/** Blends the posture toward `d.pose` and animates spine S-wave, 2-segment tail, flippers, paws, head, eyes. */
export function poseRig(R: Rig, d: Drive, t: number, dt: number, poseRate = 3.4) {
  const p = R.pose;
  const tgt = POSES[d.pose];
  const kp = 1 - Math.exp(-dt * poseRate);
  (Object.keys(tgt) as Array<keyof PoseVec>).forEach((key) => (p[key] = lerp(p[key], tgt[key], kp)));
  const s = R.sm;
  const kd = 1 - Math.exp(-dt * 7);
  for (const key of SMOOTH_KEYS) s[key] = lerp(s[key], d[key], kd);

  const horiz = Math.abs(Math.sin(p.P));
  const w = 3 + s.kick * 5.5;
  const A = (0.035 + 0.14 * s.kick) * horiz;
  const gs = Math.sin(t * 9.5) * s.gait;
  R.roll.rotation.z = p.flip + d.barrel + 0.08 * gs;
  R.posture.rotation.x = p.P;
  // living S-wave along the spine (dorsoventral, like a real otter) + a hint of lateral sway
  R.chest.rotation.x = A * Math.sin(t * w);
  R.hips.rotation.x = -0.8 * A * Math.sin(t * w - 1.1);
  R.chest.rotation.y = 0.05 * s.kick * horiz * Math.sin(t * w * 0.5);
  const br = 1 + 0.022 * Math.sin(t * 2.2);
  R.chest.scale.set(br, 1, br);
  // neck soaks up the wave; head is stabilised so the gaze stays level whatever the spine does
  R.neck.rotation.x = p.neck - 0.7 * R.chest.rotation.x;
  R.head.rotation.x = p.look + s.lookPitch - p.P - R.chest.rotation.x - R.neck.rotation.x;
  R.head.rotation.y = s.lookYaw;
  R.head.rotation.z = s.lookRoll;
  // 2-segment tail streams behind with a phase lag
  const tw = 1.7 * A + 0.05;
  R.tailBase.rotation.x = p.tailX + tw * Math.sin(t * w - 2);
  R.tailTip.rotation.x = 0.25 * p.tailX + 1.4 * tw * Math.sin(t * w - 2.9);
  R.tailBase.rotation.z = p.tailY + 0.1 * (1 - horiz) * Math.sin(t * 1.3);
  R.tailTip.rotation.z = 0.8 * p.tailY;
  // webbed hind flippers: alternating kick in water, diagonal gait on land
  const kA = 0.6 * s.kick * horiz, ks = Math.sin(t * w * 1.25);
  R.backLeftFoot.rotation.x = p.feet + kA * ks - 0.5 * gs;
  R.backRightFoot.rotation.x = p.feet - kA * ks + 0.5 * gs;
  // front paws: tuck/paddle, shell tapping, grooming, holding hands, joy flail
  const pad = 0.2 * s.kick * horiz * Math.sin(t * w + 1);
  let lx = p.paws + 0.5 * gs + pad + s.tap * 0.35 * Math.max(0, Math.sin(t * 8));
  let rx = p.paws - 0.5 * gs - pad + s.tap * 0.35 * Math.max(0, Math.sin(t * 8 + Math.PI));
  let lz = p.pawsIn, rz = -p.pawsIn;
  const rub = 0.18 * Math.sin(t * 13);
  lx = lerp(lx, -2.55, s.groom);
  rx = lerp(rx, -2.55, s.groom);
  lz = lerp(lz, 0.8 + rub, s.groom);
  rz = lerp(rz, -0.8 - rub, s.groom);
  lx = lerp(lx, -1, s.cup);
  rx = lerp(rx, -1, s.cup);
  lz = lerp(lz, 0.9, s.cup);
  rz = lerp(rz, -0.9, s.cup);
  lx = lerp(lx, -0.9, s.holdL);
  lz = lerp(lz, -1.25, s.holdL);
  rx = lerp(rx, -0.9, s.holdR);
  rz = lerp(rz, 1.25, s.holdR);
  const flail = 0.45 * Math.sin(t * 22);
  lx = lerp(lx, 0, s.wave);
  rx = lerp(rx, 0, s.wave);
  lz = lerp(lz, -2.2 - flail, s.wave);
  rz = lerp(rz, 2.2 + flail, s.wave);
  rx = lerp(rx, 0, s.hi);
  rz = lerp(rz, 2.5 + 0.4 * Math.sin(t * 16), s.hi);
  R.frontLeftPaw.rotation.set(lx, 0, lz);
  R.frontRightPaw.rotation.set(rx, 0, rz);
  R.shellProp.visible = p.shell > 0.03;
  R.shellProp.scale.setScalar(Math.max(0.001, p.shell));
  R.shellProp.rotation.x = 0.15 * s.tap * Math.max(0, Math.sin(t * 8));
  R.cup.visible = s.cup > 0.05;
  R.cup.rotation.x = -0.9 * s.cup;
  // blink (mate offset so the pair never blinks in lockstep), ears, gills, accessories
  const tb = t + (R.isMate ? 1.7 : 0);
  const blink = tb % 3.7 < 0.13 || tb % 11.3 < 0.1;
  const open = d.mood === "resting" ? 0.3 : d.mood === "thirsty" ? Math.min(d.eye, 0.65) : d.eye;
  R.eyes.scale.y = lerp(R.eyes.scale.y, blink ? 0.08 : open, 1 - Math.exp(-dt * 24));
  R.ears.rotation.z = 0.18 * Math.pow(Math.max(0, Math.sin(tb * 2.7)), 12);
  R.gills.forEach((g, i) => (g.rotation.x = 0.25 * Math.sin(t * 2.2 + i * 0.7)));
  if (R.pearls) R.pearls.rotation.y = t * 0.6;
  R.signatureHat.rotation.z = 0.035 * Math.sin(t * 1.7);
}
