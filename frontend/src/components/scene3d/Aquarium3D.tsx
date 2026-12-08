"use client";

/**
 * PulseFlow V9–V11 — real WebGL clay-toy aquarium (Three.js).
 * V11: articulated pets (horizontal swim, belly-up float, upright sit) driven by a shared autonomous
 * behaviour state machine, plus a sand bank + wooden jumping dock in the tank and a companion mate.
 * One renderer per mount, client-only (useEffect). Rig / habitat are rebuilt in-place when
 * props change, everything is disposed on unmount, and `onFail` lets the caller fall back to 2D.
 */
import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { AccessoryId, CompanionSpecies, HabitatId } from "@/lib/types";
import { createPetLife, type PetCommand, type PetFx, type PetWorld } from "./behaviors";
import { THEMES, createHabitatProps, habitatSky, type Habitat } from "./habitats";
import { PET_SCALE, TANK_D, TANK_W, clamp, disposeTree, emit, gloss, heartGeometry, lerp, pool, smooth, waterFor, waveAt } from "./materials";
import { createPetRig, type Rig } from "./pets";

export type Aquarium3DAction = "pet" | "glide" | "backstroke" | "shore" | "dock";
export type Aquarium3DProps = {
  species: CompanionSpecies;
  habitat: HabitatId;
  accessory: AccessoryId;
  mood: string;
  waterPct: number;
  /** New `key` = play `kind` once. */
  action: { kind: Aquarium3DAction; key: number } | null;
  drinking: boolean;
  /** V11: a same-species mate swims alongside. */
  paired?: boolean;
  onPet?: () => void;
  onFail: () => void;
};


/* ---------------- component ---------------- */

const ACTION_CMD: Record<Aquarium3DAction, PetCommand> = { pet: "pet", glide: "glide_arc", backstroke: "backstroke_float", shore: "shore_sit", dock: "dock_jump" };

export default function Aquarium3D(props: Aquarium3DProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const live = useRef(props);
  useEffect(() => {
    live.current = props;
  });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      live.current.onFail();
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);
    const canvas = renderer.domElement;
    canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:pan-y;cursor:grab;";
    host.appendChild(canvas);
    const onLost = (e: Event) => {
      e.preventDefault();
      live.current.onFail();
    };
    canvas.addEventListener("webglcontextlost", onLost);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 60);
    const target = new THREE.Vector3(0, 1.85, 0);

    const hemi = new THREE.HemisphereLight("#FFF4E0", "#9CC8C4", 1.15);
    const key = new THREE.DirectionalLight("#FFF1DA", 2.4);
    key.position.set(3.5, 8, 5.5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 22 });
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 4;
    const fillL = new THREE.DirectionalLight("#BFE3FF", 0.55);
    fillL.position.set(-5, 3, 4);
    const rim = new THREE.DirectionalLight("#FFFFFF", 0.9);
    rim.position.set(-1, 4, -6);
    scene.add(hemi, key, fillL, rim);

    // water: animated translucent surface + tinted volume
    const surfGeo = new THREE.PlaneGeometry(TANK_W, TANK_D, 28, 20);
    surfGeo.rotateX(-Math.PI / 2);
    const surfPos = surfGeo.attributes.position as THREE.BufferAttribute;
    const surfMat = new THREE.MeshPhysicalMaterial({ color: "#56C3CF", transparent: true, opacity: 0.58, roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, specularIntensity: 1, depthWrite: false, side: THREE.DoubleSide });
    const surface = new THREE.Mesh(surfGeo, surfMat);
    surface.renderOrder = 2;
    const volGeo = new THREE.BoxGeometry(TANK_W, 1, TANK_D);
    volGeo.translate(0, 0.5, 0);
    const volMat = new THREE.MeshStandardMaterial({ color: "#2E9FB0", transparent: true, opacity: 0.22, roughness: 0.3, depthWrite: false });
    const volume = new THREE.Mesh(volGeo, volMat);
    volume.renderOrder = 1;
    scene.add(surface, volume);

    // particle pools
    const unit = new THREE.SphereGeometry(1, 14, 10);
    const bubbles = pool(scene, 40, unit, () => new THREE.MeshPhysicalMaterial({ color: "#FFFFFF", transparent: true, opacity: 0.5, roughness: 0.05, clearcoat: 1, emissive: "#000000", depthWrite: false }), 3);
    const drops = pool(scene, 44, unit, () => new THREE.MeshPhysicalMaterial({ color: "#9EDBE4", transparent: true, opacity: 0.85, roughness: 0.08, clearcoat: 1 }), 3);
    const heartGeo = heartGeometry();
    const hearts = pool(scene, 14, heartGeo, () => gloss("#FF5C8A", { transparent: true, roughness: 0.2 }), 4);

    let habitat: Habitat | null = null;
    const setHabitat = (id: HabitatId) => {
      if (habitat) {
        scene.remove(habitat.group);
        disposeTree(habitat.group);
      }
      habitat = createHabitatProps(id);
      scene.add(habitat.group);
      const th = THEMES[id] ?? THEMES.sunlit_cove;
      surfMat.color.set(th.water);
      volMat.color.set(th.deep);
      hemi.color.set(th.hemi[0]);
      hemi.groundColor.set(th.hemi[1]);
      hemi.intensity = th.hemi[2];
      key.color.set(th.key[0]);
      key.intensity = th.key[1];
      bubbles.forEach((b) => {
        const m = b.m.material as THREE.MeshPhysicalMaterial;
        m.emissive.set(th.glow ? "#5BF5C8" : "#000000");
        m.emissiveIntensity = th.glow ? 0.9 : 0;
      });
    };

    // pets: the active companion + (when paired) its honey-tinted mate
    let rigs: Rig[] = [];
    let born: number[] = [];
    const syncRigs = (p: Aquarium3DProps, t: number) => {
      const n = p.paired ? 2 : 1;
      const spec = (i: number) => ({ a: i ? ("none" as AccessoryId) : p.accessory, mate: i > 0 });
      const next: Rig[] = [];
      for (let i = 0; i < Math.max(n, rigs.length); i++) {
        const R = rigs[i];
        if (i >= n) {
          if (R) {
            scene.remove(R.root);
            disposeTree(R.root);
          }
          continue;
        }
        const sp = spec(i);
        if (R && R.species === p.species && R.accessory === sp.a) {
          next.push(R);
          continue;
        }
        const nr = createPetRig(p.species, sp.a, sp.mate);
        if (R) {
          nr.root.position.copy(R.root.position);
          nr.root.rotation.copy(R.root.rotation);
          Object.assign(nr.pose, R.pose);
          scene.remove(R.root);
          disposeTree(R.root);
        }
        scene.add(nr.root);
        born[i] = t;
        next.push(nr);
      }
      rigs = next;
      born = born.slice(0, n);
    };
    const life = createPetLife();

    // camera orbit state
    const BASE_EL = 0.22;
    const MAX_AZ = (28 * Math.PI) / 180, MAX_EL = (12 * Math.PI) / 180;
    let az = 0, el = 0, vAz = 0, vEl = 0;
    let drag: { id: number; x: number; y: number; az0: number; el0: number; moved: boolean } | null = null;
    let radius = 9;
    const onDown = (e: PointerEvent) => {
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, az0: az, el0: el, moved: false };
      canvas.style.cursor = "grabbing";
    };
    const onMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > 6) {
        drag.moved = true;
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {}
      }
      if (!drag.moved) return;
      const nAz = clamp(drag.az0 - dx * 0.0065, -MAX_AZ, MAX_AZ);
      const nEl = clamp(drag.el0 + dy * 0.004, -MAX_EL, MAX_EL);
      vAz = (nAz - az) * 60;
      vEl = (nEl - el) * 60;
      az = nAz;
      el = nEl;
    };
    const onUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.moved) live.current.onPet?.();
      drag = null;
      canvas.style.cursor = "grab";
    };
    const onCancel = () => {
      drag = null;
      canvas.style.cursor = "grab";
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onCancel);

    const resize = () => {
      const w = host.clientWidth, h = host.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // keep the whole tank width in frame on narrow phones, never closer than a cozy diorama
      radius = clamp(3.6 / (Math.tan((camera.fov * Math.PI) / 360) * camera.aspect), 7.6, 12);
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();

    let visible = true;
    const io = new IntersectionObserver(([en]) => (visible = en.isIntersecting));
    io.observe(host);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const t0 = performance.now() / 1000;
    let last = t0;
    let tNow = 0;
    let waterY = waterFor(live.current.waterPct);
    let lastActKey = live.current.action?.key ?? -1;
    let lastDrinking = live.current.drinking;
    let nextAmbient = 0;
    let ripple = { x: 0, z: 0, t: -10, a: 0 };
    const tmp = new THREE.Vector3();
    const tmpV = new THREE.Vector3();

    setHabitat(live.current.habitat);
    syncRigs(live.current, 0);

    const splashAt = (x: number, z: number, n: number, power: number) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
        emit(drops, tmp.set(x, waterY + 0.05, z), tmpV.set(Math.cos(a) * (0.8 + Math.random()) * power, (2.4 + Math.random() * 1.6) * power, Math.sin(a) * 0.6 * power), 0.04 + Math.random() * 0.035, 1.2);
      }
      ripple = { x, z, t: tNow, a: 0.12 * power };
    };
    const fx: PetFx = {
      splash: splashAt,
      bubble: (p) => emit(bubbles, p, tmpV.set(0, 0.8, 0), 0.03 + Math.random() * 0.035, 3),
      bubbles: (p, n) => {
        for (let i = 0; i < n; i++) emit(bubbles, tmp.set(p.x + (Math.random() - 0.5) * 0.6, p.y - 0.2 + (Math.random() - 0.5) * 0.4, p.z + (Math.random() - 0.5) * 0.4), tmpV.set(0, 0.9 + Math.random() * 0.5, 0), 0.04 + Math.random() * 0.06, 4);
      },
      hearts: (p, n) => {
        for (let i = 0; i < n; i++) {
          const o = i - (n - 1) / 2;
          emit(hearts, tmp.copy(p).add(tmpV.set(o * 0.18, 0.3, 0.2)), tmpV.set(o * 0.35, 1.3 + (i % 2) * 0.5, 0.3), 0.18 + (i % 3) * 0.05, 1.4);
        }
      },
    };
    const world: PetWorld = {
      t: 0,
      waterY,
      floorY: 0.55,
      surf: (x, z) => waterY + 0.04 + waveAt(x, z, tNow) * 0.8,
      swim: { cx: 0.6, cz: 0.25, ax: 1.7, bz: 0.62 },
      shore: null,
      cam: camera.position,
      night: false,
      dry: false,
      dryY: 0.1,
      scale: PET_SCALE,
      pace: 1,
    };

    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const now = performance.now() / 1000;
      const dt = Math.min(0.05, now - last);
      last = now;
      const t = now - t0;
      tNow = t;
      const p = live.current;
      if (!habitat || p.habitat !== habitat.id) setHabitat(p.habitat);
      if (rigs.length !== (p.paired ? 2 : 1) || rigs[0].species !== p.species || rigs[0].accessory !== p.accessory) syncRigs(p, t);
      if (p.action && p.action.key !== lastActKey) {
        lastActKey = p.action.key;
        life.command(ACTION_CMD[p.action.kind]);
      }
      if (p.drinking && !lastDrinking) life.command("drink");
      lastDrinking = p.drinking;
      if (!visible) return;

      // water level eases toward hydration
      waterY = lerp(waterY, waterFor(p.waterPct), 1 - Math.exp(-dt * 1.6));
      const rAge = t - ripple.t;
      const rAmp = ripple.a * Math.exp(-rAge * 1.4);
      for (let i = 0; i < surfPos.count; i++) {
        const x = surfPos.getX(i), z = surfPos.getZ(i);
        let y = waveAt(x, z, t);
        if (rAmp > 0.002) {
          const dd = Math.hypot(x - ripple.x, z - ripple.z);
          y += rAmp * Math.sin(dd * 6 - rAge * 9) * Math.exp(-dd * 0.7) * (dd < rAge * 2.2 ? 1 : 0);
        }
        surfPos.setY(i, y);
      }
      surfPos.needsUpdate = true;
      surfGeo.computeVertexNormals();
      surface.position.y = waterY;
      volume.scale.y = Math.max(0.01, waterY - 0.02);

      // ---- autonomous otter life (glide, float, shore, dock jump, dive, pair play) ----
      world.t = t;
      world.waterY = waterY;
      world.shore = habitat!.shore;
      world.night = p.habitat === "aurora_lagoon";
      world.dry = p.waterPct < 20;
      world.pace = p.mood === "zoomies" ? 1.4 : p.mood === "resting" ? 0.55 : 1;
      life.update(rigs, world, fx, p.mood, dt);
      rigs.forEach((R, i) => {
        const b = clamp((t - (born[i] ?? 0)) / 0.55, 0, 1);
        const pop = b < 1 ? 1 + 2.2 * Math.pow(b - 1, 3) + 1.2 * Math.pow(b - 1, 2) : 1;
        R.root.scale.setScalar(PET_SCALE * Math.max(0.3, pop));
      });
      if (p.mood === "overcaffeinated") rigs[0].root.position.x += 0.012 * Math.sin(t * 47);

      // ---- particles ----
      if (waterY > 0.5 && t > nextAmbient) {
        nextAmbient = t + 0.45 + Math.random() * 0.5;
        emit(bubbles, tmp.set((Math.random() - 0.5) * (TANK_W - 1), 0.1, (Math.random() - 0.5) * (TANK_D - 1)), tmpV.set(0, 0.6, 0), 0.035 + Math.random() * 0.05, 6);
      }
      for (const b of bubbles) {
        if (!b.m.visible) continue;
        b.age += dt;
        b.m.position.y += (b.v.y + b.size * 3) * dt;
        b.m.position.x += Math.sin(t * 3.2 + b.seed) * 0.25 * dt;
        if (b.m.position.y > waterY + waveAt(b.m.position.x, b.m.position.z, t) || b.age > b.life) b.m.visible = false;
      }
      for (const q of drops) {
        if (!q.m.visible) continue;
        q.age += dt;
        q.v.y -= 9 * dt;
        q.m.position.addScaledVector(q.v, dt);
        if ((q.v.y < 0 && q.m.position.y < waterY) || q.age > q.life) q.m.visible = false;
      }
      for (const h of hearts) {
        if (!h.m.visible) continue;
        h.age += dt;
        h.v.multiplyScalar(1 - dt * 1.2);
        h.m.position.addScaledVector(h.v, dt);
        h.m.rotation.y = Math.sin(t * 4 + h.seed) * 0.6;
        const f = h.age / h.life;
        h.m.scale.setScalar(h.size * (0.6 + 0.6 * smooth(f * 4)));
        (h.m.material as THREE.MeshPhysicalMaterial).opacity = 1 - smooth((f - 0.6) / 0.4);
        if (f >= 1) h.m.visible = false;
      }

      habitat!.update(t, waterY);

      // ---- camera: drag orbit + spring-back inertia + gentle idle sway ----
      if (!drag) {
        vAz += (-30 * az - 6.5 * vAz) * dt;
        vEl += (-30 * el - 6.5 * vEl) * dt;
        az = clamp(az + vAz * dt, -MAX_AZ, MAX_AZ);
        el = clamp(el + vEl * dt, -MAX_EL, MAX_EL);
      }
      const sway = reduced ? 0 : 0.07 * Math.sin(t * 0.28);
      const A = az + sway, E = BASE_EL + el;
      camera.position.set(target.x + radius * Math.cos(E) * Math.sin(A), target.y + radius * Math.sin(E), target.z + radius * Math.cos(E) * Math.cos(A));
      camera.lookAt(target);

      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onCancel);
      disposeTree(scene);
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, []);

  return <div ref={hostRef} className="absolute inset-0" style={{ background: habitatSky(props.habitat) }} aria-hidden />;
}
