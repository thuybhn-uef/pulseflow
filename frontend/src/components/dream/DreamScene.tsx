"use client";

/** Dream World 360° WebGL canvas + camera follow. */
import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { AccessoryId, CompanionSpecies, HabitatId } from "@/lib/types";
import { createHabitatProps, fish, habitatTheme, swimmer, type Habitat } from "../scene3d/habitats";
import { clamp, clay, disposeTree as disposeObject3D, emit, gloss, heartGeometry, lerp, pool, waveAt } from "../scene3d/materials";
import { createPetRig, type Rig } from "../scene3d/pets";
import { createPetLife, type PetCommand, type PetFx, type PetLife, type PetWorld } from "../scene3d/behaviors";
import type { Aquarium3DAction } from "../scene3d/Aquarium3D";
import { PALETTES, PET_SCALE_DREAM, dreamWater, type DreamTime } from "./palettes";
import { buildFireflies, buildSky } from "./sky";
import { buildIsland } from "./island";

export type DreamAction = Aquarium3DAction;
const DREAM_CMD: Record<DreamAction, PetCommand> = { pet: "pet", glide: "glide_arc", backstroke: "backstroke_float", shore: "shore_sit", dock: "dock_jump" };

/* ---------------- 3D canvas ---------------- */

type SceneProps = {
  species: CompanionSpecies;
  habitat: HabitatId;
  accessory: AccessoryId;
  buddies: CompanionSpecies[];
  mood: string;
  waterPct: number;
  time: DreamTime;
  action: { kind: DreamAction; key: number } | null;
  drinkKey: number;
  paired: boolean;
  onPet: () => void;
  onFail: () => void;
};

export function DreamScene(props: SceneProps) {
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
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);
    const canvas = renderer.domElement;
    canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:none;cursor:grab;";
    host.appendChild(canvas);
    const onLost = (e: Event) => {
      e.preventDefault();
      live.current.onFail();
    };
    canvas.addEventListener("webglcontextlost", onLost);

    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2(PALETTES[live.current.time].fog, PALETTES[live.current.time].fogDensity);
    scene.fog = fog;
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 140);
    const target = new THREE.Vector3(0, 1.7, 0);

    const pal0 = PALETTES[live.current.time];
    const hemi = new THREE.HemisphereLight(pal0.hemi[0], pal0.hemi[1], pal0.hemi[2]);
    const sun = new THREE.DirectionalLight(pal0.sun[0], pal0.sun[1]);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 50 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.02;
    const fill = new THREE.DirectionalLight("#BFE3FF", 0.4);
    fill.position.set(-6, 4, 6);
    scene.add(hemi, sun, sun.target, fill);

    // seabed + open lagoon (50×36 animated wave mesh)
    const seabedMat = clay(habitatTheme(live.current.habitat).sand, 0.92);
    const seabed = new THREE.Mesh(new THREE.PlaneGeometry(260, 190), seabedMat);
    seabed.rotation.x = -Math.PI / 2;
    seabed.receiveShadow = true;
    scene.add(seabed);
    const waterGeo = new THREE.PlaneGeometry(240, 170, 50, 36);
    waterGeo.rotateX(-Math.PI / 2);
    const waterPos = waterGeo.attributes.position as THREE.BufferAttribute;
    const waterMat = new THREE.MeshPhysicalMaterial({ color: pal0.water, transparent: true, opacity: 0.72, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.08, depthWrite: false, side: THREE.DoubleSide });
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.renderOrder = 2;
    scene.add(water);

    const skyParts = buildSky();
    scene.add(skyParts.sky);
    skyParts.disc.position.set(...pal0.discPos);
    const flies = buildFireflies(scene);

    // particles
    const unit = new THREE.SphereGeometry(1, 14, 10);
    const bubbles = pool(scene, 30, unit, () => new THREE.MeshPhysicalMaterial({ color: "#FFFFFF", transparent: true, opacity: 0.5, roughness: 0.05, clearcoat: 1, depthWrite: false }), 3);
    const drops = pool(scene, 36, unit, () => new THREE.MeshPhysicalMaterial({ color: "#BFE8EF", transparent: true, opacity: 0.85, roughness: 0.08, clearcoat: 1 }), 3);
    const hearts = pool(scene, 8, heartGeometry(), () => gloss("#FF5C8A", { transparent: true, roughness: 0.2 }), 4);

    // companion fish always share the lagoon
    const fishGroup = new THREE.Group();
    scene.add(fishGroup);
    const fS = new THREE.SphereGeometry(1, 18, 12);
    const fishUps = [
      swimmer(fish(fishGroup, fS, "#FF7A2F", "#FF7A2F", "#FFFFFF"), 5.5, 3.2, 0.32, 0, 0.1),
      swimmer(fish(fishGroup, fS, "#2F6BFF", "#FFD23F"), 4.4, 2.6, -0.4, 2, 0.3),
      swimmer(fish(fishGroup, fS, "#FFD23F", "#FFC21A"), 6.2, 2.2, 0.26, 4, -0.1),
    ];

    // habitat props + island (rebuilt when the habitat changes)
    let habitat: Habitat | null = null;
    let island: ReturnType<typeof buildIsland> | null = null;
    let habitatId: HabitatId | null = null;
    const setHabitat = (id: HabitatId) => {
      for (const o of [habitat?.group, island?.group]) {
        if (!o) continue;
        scene.remove(o);
        disposeObject3D(o);
      }
      habitat = createHabitatProps(id, true);
      island = buildIsland(id, dreamWater(100));
      scene.add(habitat.group, island.group);
      seabedMat.color.set(habitatTheme(id).sand);
      habitatId = id;
    };
    setHabitat(live.current.habitat);

    // pets: hero + (paired) mate share one brain; unlocked buddies glide lazily in the back
    let rigs: Rig[] = [];
    let born: number[] = [];
    const life = createPetLife();
    type Buddy = { rig: Rig; life: PetLife; world: PetWorld };
    let buddies: Buddy[] = [];
    let buddyKey = "";
    const syncRigs = (p: SceneProps, t: number) => {
      const n = p.paired ? 2 : 1;
      const next: Rig[] = [];
      for (let i = 0; i < Math.max(n, rigs.length); i++) {
        const R = rigs[i];
        const acc: AccessoryId = i ? "none" : p.accessory;
        if (i >= n) {
          if (R) {
            scene.remove(R.root);
            disposeObject3D(R.root);
          }
          continue;
        }
        if (R && R.species === p.species && R.accessory === acc) {
          next.push(R);
          continue;
        }
        const nr = createPetRig(p.species, acc, i > 0);
        if (R) {
          nr.root.position.copy(R.root.position);
          nr.root.rotation.copy(R.root.rotation);
          Object.assign(nr.pose, R.pose);
          scene.remove(R.root);
          disposeObject3D(R.root);
        }
        scene.add(nr.root);
        born[i] = t;
        next.push(nr);
      }
      rigs = next;
      born = born.slice(0, n);
    };
    const setBuddies = (list: CompanionSpecies[]) => {
      buddies.forEach((b) => (scene.remove(b.rig.root), disposeObject3D(b.rig.root)));
      buddies = list.slice(0, 3).map((s, i) => {
        const rig = createPetRig(s, "none");
        rig.root.position.set(1 + i * 2, 1.8, -3.4 - i * 0.9);
        scene.add(rig.root);
        const world: PetWorld = { ...heroWorld, swim: { cx: 1 + i, cz: -3.4 - i * 0.9, ax: 3 + i * 0.5, bz: 0.8 }, shore: null, night: false, scale: 0.85, pace: 0.8 + i * 0.08 };
        return { rig, life: createPetLife({ waterOnly: true }), world };
      });
      buddyKey = list.join(",");
    };

    // orbit camera: free 360° azimuth, polar kept above the water, zoom 5.5–13
    let az = 0.35, polar = 1.24, dist = 10.0;
    let vAz = 0;
    const pointers = new Map<number, { x: number; y: number }>();
    let drag: { x: number; y: number; moved: boolean } | null = null;
    let pinch0 = 0, dist0 = dist;
    const onDown = (e: PointerEvent) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {}
      if (pointers.size === 1) drag = { x: e.clientX, y: e.clientY, moved: false };
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch0 = Math.hypot(a.x - b.x, a.y - b.y);
        dist0 = dist;
        if (drag) drag.moved = true;
      }
      canvas.style.cursor = "grabbing";
    };
    const onMove = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch0 > 0) dist = clamp((dist0 * pinch0) / Math.max(1, d), 5.5, 13);
        return;
      }
      if (!drag) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) drag.moved = true;
      if (!drag.moved) return;
      az -= dx * 0.006;
      vAz = -dx * 0.006 * 60;
      polar = clamp(polar - dy * 0.004, 0.6, 1.5);
    };
    const onUp = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (pointers.size === 0) {
        if (drag && !drag.moved) live.current.onPet();
        drag = null;
        canvas.style.cursor = "grab";
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      dist = clamp(dist * Math.exp(e.deltaY * 0.0012), 5.5, 13);
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });

    const resize = () => {
      const w = host.clientWidth, h = host.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = w < h ? 58 : 45;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // state
    const t0 = performance.now() / 1000;
    let last = t0;
    let waterY = dreamWater(live.current.waterPct);
    let lastActKey = live.current.action?.key ?? -1;
    let lastDrink = live.current.drinkKey;
    let nextAmbient = 0;
    let tNow = 0;
    const tmp = new THREE.Vector3(), tmpV = new THREE.Vector3();
    const cur = {
      fog: new THREE.Color(pal0.fog),
      water: new THREE.Color(pal0.water),
      hemiSky: new THREE.Color(pal0.hemi[0]),
      hemiGround: new THREE.Color(pal0.hemi[1]),
      sun: new THREE.Color(pal0.sun[0]),
      disc: new THREE.Color(pal0.disc),
      cloud: new THREE.Color(pal0.cloudTint),
      hill: new THREE.Color(pal0.hill),
      sunPos: new THREE.Vector3(...pal0.sunPos),
      n: { fogDensity: pal0.fogDensity, hemi: pal0.hemi[2], sun: pal0.sun[1], lantern: pal0.lantern, stars: pal0.stars, aurora: pal0.aurora, clouds: pal0.clouds, fireflies: pal0.fireflies },
    };
    const tgt = { c: new THREE.Color(), v: new THREE.Vector3() };
    const heroWorld: PetWorld = {
      t: 0,
      waterY,
      floorY: 0.5,
      surf: (x, z) => waterY + 0.06 + 2.2 * waveAt(x * 0.3, z * 0.3, tNow * 0.8),
      swim: { cx: 0, cz: 1.0, ax: 2.6, bz: 0.85 },
      shore: null,
      cam: camera.position,
      night: false,
      dry: false,
      dryY: 0,
      scale: PET_SCALE_DREAM,
      pace: 1,
    };

    const splashAt = (x: number, z: number, n: number, power: number) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
        emit(drops, tmp.set(x, waterY + 0.05, z), tmpV.set(Math.cos(a) * (0.8 + Math.random()) * power, (2.4 + Math.random() * 1.6) * power, Math.sin(a) * 0.7 * power), 0.05 + Math.random() * 0.04, 1.3);
      }
      ripples.push({ x, z, t: tNow, a: 0.09 * power });
      if (ripples.length > 3) ripples.shift();
    };
    const ripples: Array<{ x: number; z: number; t: number; a: number }> = [];
    const fx: PetFx = {
      splash: splashAt,
      bubble: (p) => emit(bubbles, p, tmpV.set(0, 0.8, 0), 0.035 + Math.random() * 0.035, 3),
      bubbles: (p, n) => {
        for (let i = 0; i < n; i++) emit(bubbles, tmp.set(p.x + (Math.random() - 0.5) * 0.7, p.y - 0.2 + (Math.random() - 0.5) * 0.4, p.z + (Math.random() - 0.5) * 0.5), tmpV.set(0, 0.9 + Math.random() * 0.5, 0), 0.045 + Math.random() * 0.06, 4);
      },
      hearts: (p, n) => {
        for (let i = 0; i < n; i++) {
          const o = i - (n - 1) / 2;
          emit(hearts, tmp.copy(p).add(tmpV.set(o * 0.2, 0.35, 0.3)), tmpV.set(o * 0.35, 1.4 + (i % 2) * 0.5, 0.3), 0.2 + (i % 3) * 0.05, 1.5);
        }
      },
    };

    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const now = performance.now() / 1000;
      const dt = Math.min(0.05, now - last);
      last = now;
      const t = now - t0;
      const p = live.current;
      if (p.habitat !== habitatId) setHabitat(p.habitat);
      tNow = t;
      if (rigs.length !== (p.paired ? 2 : 1) || rigs[0].species !== p.species || rigs[0].accessory !== p.accessory) syncRigs(p, t);
      if (p.buddies.join(",") !== buddyKey) setBuddies(p.buddies);
      if (p.action && p.action.key !== lastActKey) {
        lastActKey = p.action.key;
        life.command(DREAM_CMD[p.action.kind]);
      }
      if (p.drinkKey !== lastDrink) {
        lastDrink = p.drinkKey;
        life.command("drink");
      }

      // ---- atmosphere eases toward the chosen time of day ----
      const pal = PALETTES[p.time];
      const ke = 1 - Math.exp(-dt * 2.2);
      cur.fog.lerp(tgt.c.set(pal.fog), ke);
      cur.water.lerp(tgt.c.set(pal.water), ke);
      cur.hemiSky.lerp(tgt.c.set(pal.hemi[0]), ke);
      cur.hemiGround.lerp(tgt.c.set(pal.hemi[1]), ke);
      cur.sun.lerp(tgt.c.set(pal.sun[0]), ke);
      cur.disc.lerp(tgt.c.set(pal.disc), ke);
      cur.sunPos.lerp(tgt.v.set(...pal.sunPos), ke);
      const n = cur.n;
      n.fogDensity = lerp(n.fogDensity, pal.fogDensity, ke);
      n.hemi = lerp(n.hemi, pal.hemi[2], ke);
      n.sun = lerp(n.sun, pal.sun[1], ke);
      n.lantern = lerp(n.lantern, pal.lantern, ke);
      n.stars = lerp(n.stars, pal.stars, ke);
      n.aurora = lerp(n.aurora, Math.max(pal.aurora, p.habitat === "aurora_lagoon" ? 0.45 : 0), ke);
      n.clouds = lerp(n.clouds, pal.clouds, ke);
      n.fireflies = lerp(n.fireflies, pal.fireflies, ke);
      fog.color.copy(cur.fog);
      fog.density = n.fogDensity;
      waterMat.color.copy(cur.water);
      hemi.color.copy(cur.hemiSky);
      hemi.groundColor.copy(cur.hemiGround);
      hemi.intensity = n.hemi;
      sun.color.copy(cur.sun);
      sun.intensity = n.sun;
      sun.position.copy(cur.sunPos);
      skyParts.disc.position.lerp(tgt.v.set(...pal.discPos), ke);
      skyParts.discMat.color.copy(cur.disc);
      skyParts.starMat.opacity = n.stars * (0.75 + 0.25 * Math.sin(t * 2.1));
      skyParts.starMat.size = 0.3 + 0.08 * Math.sin(t * 1.3);
      cur.cloud.lerp(tgt.c.set(pal.cloudTint), ke);
      cur.hill.lerp(tgt.c.set(pal.hill), ke);
      skyParts.cloudMat.forEach((m) => {
        m.opacity = 0.95 * n.clouds;
        m.color.copy(cur.cloud);
      });
      skyParts.clouds.forEach((c) => {
        c.m.visible = n.clouds > 0.02;
        if (!reduced) c.a += dt * c.v;
        c.m.position.set(Math.cos(c.a) * c.r, c.y, Math.sin(c.a) * c.r);
        c.m.lookAt(0, c.y, 0);
      });
      skyParts.hills.forEach((h) => h.mat.color.copy(cur.fog).lerp(cur.hill, h.mix));
      skyParts.halo.position.copy(skyParts.disc.position);
      skyParts.haloMat.color.copy(cur.disc);
      skyParts.auroras.forEach((a) => {
        a.mat.opacity = 0.55 * n.aurora;
        if (n.aurora < 0.02) return;
        const ap = a.geo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < ap.count; i++) {
          const x = a.base[i * 3];
          ap.setY(i, a.base[i * 3 + 1] + 1.6 * Math.sin(x * 0.09 + t * 0.35 + a.ph));
          ap.setZ(i, 3 * Math.sin(x * 0.06 - t * 0.25 + a.ph));
        }
        ap.needsUpdate = true;
      });
      if (island) {
        island.light.intensity = n.lantern * (1 + 0.06 * Math.sin(t * 7) + 0.04 * Math.sin(t * 13));
        island.lanternGlass.emissiveIntensity = 0.2 + n.lantern * 0.22;
      }
      flies.forEach((f) => {
        f.mat.opacity = n.fireflies * (0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.4 + f.ph), 2));
        f.m.visible = n.fireflies > 0.02;
        f.m.position.set(f.x + 0.6 * Math.sin(t * 0.3 + f.ph), waterY + f.y - 1.6 + 0.35 * Math.sin(t * 0.8 + f.ph * 2), f.z + 0.5 * Math.cos(t * 0.27 + f.ph));
        f.m.scale.setScalar(0.045 + 0.02 * Math.sin(t * 3 + f.ph));
      });

      // ---- water ----
      waterY = lerp(waterY, dreamWater(p.waterPct), 1 - Math.exp(-dt * 1.2));
      for (let i = 0; i < waterPos.count; i++) {
        const x = waterPos.getX(i), z = waterPos.getZ(i);
        let y = 2.2 * waveAt(x * 0.3, z * 0.3, t * 0.8);
        for (const r of ripples) {
          const age = t - r.t, amp = r.a * Math.exp(-age * 1.2);
          if (amp < 0.002) continue;
          const dd = Math.hypot(x - r.x, z - r.z);
          if (dd < age * 2.4) y += amp * Math.sin(dd * 3.2 - age * 7) * Math.exp(-dd * 0.35);
        }
        waterPos.setY(i, y);
      }
      waterPos.needsUpdate = true;
      waterGeo.computeVertexNormals();
      water.position.y = waterY;

      // ---- autonomous otter life: same brain as the tank, on the real island sand & dock ----
      heroWorld.t = t;
      heroWorld.waterY = waterY;
      heroWorld.shore = island?.shore ?? null;
      heroWorld.night = p.time === "night" || p.habitat === "aurora_lagoon";
      heroWorld.pace = p.mood === "zoomies" ? 1.4 : p.mood === "resting" ? 0.55 : 1;
      life.update(rigs, heroWorld, fx, p.mood, dt);
      rigs.forEach((R, i) => {
        const b = clamp((t - (born[i] ?? 0)) / 0.55, 0, 1);
        const pop = b < 1 ? 1 + 2.2 * Math.pow(b - 1, 3) + 1.2 * Math.pow(b - 1, 2) : 1;
        R.root.scale.setScalar(PET_SCALE_DREAM * Math.max(0.3, pop));
      });
      for (const b of buddies) {
        Object.assign(b.world, { t, waterY, surf: heroWorld.surf, cam: camera.position });
        b.life.update([b.rig], b.world, fx, "chill", dt);
        b.rig.root.scale.setScalar(b.world.scale);
      }

      // ---- particles ----
      if (t > nextAmbient) {
        nextAmbient = t + 0.6 + Math.random() * 0.6;
        emit(bubbles, tmp.set((Math.random() - 0.5) * 9, 0.3, -2 + Math.random() * 4), tmpV.set(0, 0.6, 0), 0.04 + Math.random() * 0.05, 5);
      }
      for (const b of bubbles) {
        if (!b.m.visible) continue;
        b.age += dt;
        b.m.position.y += (b.v.y + b.size * 3) * dt;
        b.m.position.x += Math.sin(t * 3.2 + b.seed) * 0.25 * dt;
        if (b.m.position.y > waterY || b.age > b.life) b.m.visible = false;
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
        h.m.scale.setScalar(h.size * (0.6 + 0.6 * clamp(f * 4, 0, 1)));
        (h.m.material as THREE.MeshPhysicalMaterial).opacity = 1 - clamp((f - 0.6) / 0.4, 0, 1);
        if (f >= 1) h.m.visible = false;
      }
      habitat?.update(t, waterY);
      fishUps.forEach((u) => u(t, waterY));

      // ---- camera: orbit with gentle inertia + idle drift ----
      if (!drag) {
        vAz *= Math.exp(-dt * 3);
        az += (vAz + (reduced ? 0 : 0.025)) * dt;
      }
      target.y = lerp(target.y, waterY + 0.45, 1 - Math.exp(-dt * 2));
      if (rigs[0]) {
        // softly follow the pet so its trips to the island sand & dock stay in frame
        const kf = 1 - Math.exp(-dt * 0.8);
        target.x = lerp(target.x, rigs[0].root.position.x * 0.55, kf);
        target.z = lerp(target.z, rigs[0].root.position.z * 0.55, kf);
      }
      camera.position.set(target.x + dist * Math.sin(polar) * Math.sin(az), target.y + dist * Math.cos(polar), target.z + dist * Math.sin(polar) * Math.cos(az));
      camera.position.y = Math.max(camera.position.y, waterY + 0.9);
      // aim a touch above the orbit target so the horizon, hills and high clouds keep a sky band in frame
      camera.lookAt(target.x, target.y + 1.2, target.z);

      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("wheel", onWheel);
      disposeObject3D(scene);
      skyParts.textures.forEach((x) => x.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, []);

  return <div ref={hostRef} className="absolute inset-0" aria-hidden />;
}
