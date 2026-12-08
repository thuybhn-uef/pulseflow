"use client";

/** 360° painterly sky: Ghibli clouds, sun/moon halo, stars, aurora ribbons, misty hills, fireflies. */
import * as THREE from "three";
import { seededRand } from "./palettes";

export function buildSky() {
  const sky = new THREE.Group();
  const rand = seededRand(7);
  // stars on a dome (no fog so they stay crisp)
  const N = 420;
  const pts = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const a = rand() * Math.PI * 2, e = 0.08 + rand() * 1.3, r = 46;
    pts.set([Math.cos(a) * Math.cos(e) * r, 4 + Math.sin(e) * r * 0.75, Math.sin(a) * Math.cos(e) * r], i * 3);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(pts, 3));
  const starMat = new THREE.PointsMaterial({ color: "#FFFFFF", size: 0.35, transparent: true, opacity: 0, depthWrite: false, fog: false });
  sky.add(new THREE.Points(starGeo, starMat));

  // aurora ribbons: a soft feathered texture so they read as glowing curtains, not flat sheets
  const tex = document.createElement("canvas");
  tex.width = tex.height = 64;
  const g2 = tex.getContext("2d");
  if (g2) {
    const v = g2.createLinearGradient(0, 0, 0, 64);
    v.addColorStop(0, "rgba(255,255,255,0)");
    v.addColorStop(0.6, "rgba(255,255,255,1)");
    v.addColorStop(1, "rgba(255,255,255,0)");
    g2.fillStyle = v;
    g2.fillRect(0, 0, 64, 64);
    g2.globalCompositeOperation = "destination-in";
    const h = g2.createLinearGradient(0, 0, 64, 0);
    h.addColorStop(0, "rgba(255,255,255,0)");
    h.addColorStop(0.25, "rgba(255,255,255,1)");
    h.addColorStop(0.75, "rgba(255,255,255,1)");
    h.addColorStop(1, "rgba(255,255,255,0)");
    g2.fillStyle = h;
    g2.fillRect(0, 0, 64, 64);
  }
  const auroraMap = new THREE.CanvasTexture(tex);
  const auroras = (
    [
      ["#5BF5C8", 15, -34, 0],
      ["#A87BFF", 18, -38, 2],
      ["#7FE3FF", 13, -30, 4],
    ] as const
  ).map(([c, y, z, ph]) => {
    const geo = new THREE.PlaneGeometry(70, 5, 90, 1);
    const base = Float32Array.from(geo.attributes.position.array as Float32Array);
    const mat = new THREE.MeshBasicMaterial({ color: c, map: auroraMap, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, fog: false });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(0, y, z);
    sky.add(m);
    return { geo, base, mat, ph };
  });

  // sun / moon disc
  const discMat = new THREE.MeshBasicMaterial({ color: "#FFF7DD", fog: false, transparent: true, opacity: 0.95 });
  const disc = new THREE.Mesh(new THREE.SphereGeometry(4, 32, 20), discMat);
  sky.add(disc);

  // soft radial glow halo behind the sun / moon disc
  const glowCanvas = document.createElement("canvas");
  glowCanvas.width = glowCanvas.height = 128;
  const gg = glowCanvas.getContext("2d");
  if (gg) {
    const r = gg.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "rgba(255,255,255,0.9)");
    r.addColorStop(0.25, "rgba(255,255,255,0.45)");
    r.addColorStop(0.6, "rgba(255,255,255,0.12)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    gg.fillStyle = r;
    gg.fillRect(0, 0, 128, 128);
  }
  const glowMap = new THREE.CanvasTexture(glowCanvas);
  const haloMat = new THREE.SpriteMaterial({ map: glowMap, color: "#FFF7DD", transparent: true, opacity: 0.75, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.setScalar(30);
  sky.add(halo);

  // painterly Ghibli cumulus: 3 baked textures on billboards spread evenly around the whole sky ring
  const cloudMaps = [11, 23, 37].map(cloudTexture);
  const cloudMat = cloudMaps.map((map) => new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.95, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  const N_CLOUDS = 12;
  const clouds = Array.from({ length: N_CLOUDS }, (_, i) => {
    const w = 15 + rand() * 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 2), cloudMat[i % 3]);
    m.renderOrder = -1;
    sky.add(m);
    return { m, a: (i / N_CLOUDS) * Math.PI * 2 + (rand() - 0.5) * 0.3, r: 56 + rand() * 18, y: 11 + rand() * 7, v: 0.007 + rand() * 0.004 };
  });

  // misty coastal hill ring near the horizon: a far pale layer + a nearer deeper one
  const hills = [96, 86].map((R0, layer) => {
    const segs = 180;
    const pos = new Float32Array((segs + 1) * 2 * 3);
    const idx: number[] = [];
    for (let k = 0; k <= segs; k++) {
      const a = (k / segs) * Math.PI * 2;
      const R = R0 + 3 * Math.sin(a * 3 + layer * 1.3);
      const h = 3.6 + layer * 0.6 + 1.6 * Math.max(0, Math.sin(a * 5 + layer * 2.1)) ** 1.5 + 0.9 * Math.sin(a * 11 + layer) + 0.5 * Math.sin(a * 23 + 0.7 * layer);
      pos.set([Math.cos(a) * R, 0, Math.sin(a) * R, Math.cos(a) * R, Math.max(1.6, h), Math.sin(a) * R], k * 6);
      if (k < segs) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setIndex(idx);
    const mat = new THREE.MeshBasicMaterial({ color: "#9FC7B0", fog: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = -1;
    sky.add(mesh);
    return { mat, mix: layer ? 0.42 : 0.24 };
  });
  return { sky, starMat, auroras, disc, discMat, halo, haloMat, cloudMat, clouds, hills, textures: [auroraMap, glowMap, ...cloudMaps] };
}

/** A soft flat-bottomed cumulus dome (512x256): layered radial puffs, feathered edges, no grey shading. */
function cloudTexture(seed: number) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const g = c.getContext("2d");
  if (g) {
    const rand = seededRand(seed);
    const base = 206;
    const n = 7 + (seed % 3);
    const puffs = Array.from({ length: n }, (_, i) => {
      const x = 92 + (i / (n - 1)) * 328 + (rand() - 0.5) * 30;
      const mid = 1 - Math.abs(x - 256) / 210;
      const r = 42 + Math.max(0, mid) * 62 + rand() * 18;
      return { x, y: base - r * 0.5 - Math.max(0, mid) * 34 - rand() * 12, r };
    });
    // airy pastel blue-white body
    for (const q of puffs) {
      const gr = g.createRadialGradient(q.x, q.y, q.r * 0.15, q.x, q.y, q.r);
      gr.addColorStop(0, "rgba(246,251,254,0.95)");
      gr.addColorStop(0.6, "rgba(230,243,250,0.8)");
      gr.addColorStop(1, "rgba(230,243,250,0)");
      g.fillStyle = gr;
      g.fillRect(q.x - q.r, q.y - q.r, q.r * 2, q.r * 2);
    }
    // luminous white sun-kissed tops
    for (const q of puffs) {
      const hx = q.x - q.r * 0.12, hy = q.y - q.r * 0.32, hr = q.r * 0.72;
      const gr = g.createRadialGradient(hx, hy, 0, hx, hy, hr);
      gr.addColorStop(0, "rgba(255,255,255,1)");
      gr.addColorStop(0.55, "rgba(255,255,255,0.55)");
      gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr;
      g.fillRect(hx - hr, hy - hr, hr * 2, hr * 2);
    }
    // flat, softly feathered base
    g.globalCompositeOperation = "destination-out";
    const cut = g.createLinearGradient(0, base - 26, 0, base + 8);
    cut.addColorStop(0, "rgba(0,0,0,0)");
    cut.addColorStop(1, "rgba(0,0,0,1)");
    g.fillStyle = cut;
    g.fillRect(0, base - 26, 512, 256 - base + 26);
    // feather the far left/right ends
    for (const [x0, x1] of [[0, 70], [512, 442]] as const) {
      const side = g.createLinearGradient(x0, 0, x1, 0);
      side.addColorStop(0, "rgba(0,0,0,1)");
      side.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = side;
      g.fillRect(Math.min(x0, x1), 0, 70, 256);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildFireflies(parent: THREE.Object3D) {
  const rand = seededRand(31);
  const geo = new THREE.SphereGeometry(1, 10, 8);
  return Array.from({ length: 25 }, (_, i) => {
    const mat = new THREE.MeshBasicMaterial({ color: "#FFD86B", transparent: true, opacity: 0, depthWrite: false, fog: false });
    const m = new THREE.Mesh(geo, mat);
    parent.add(m);
    return { m, mat, x: (rand() - 0.5) * 16, z: -7 + rand() * 9, y: 2.4 + rand() * 2.4, ph: i * 1.37 };
  });
}
