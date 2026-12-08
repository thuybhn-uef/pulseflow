"use client";

/** 3D wardrobe accessories + signature-hat hiding. */
import * as THREE from "three";
import type { AccessoryId } from "@/lib/types";
import { add, clay, gloss, grp } from "./materials";

export type Dims = { headR: number; eyeX: number; eyeY: number; eyeZ: number; hatY: number; waistY: number; waistR: number };

export function buildAccessory(a: AccessoryId, d: Dims, acc: THREE.Group, float: THREE.Group, S: THREE.SphereGeometry, signatureHat: THREE.Group) {
  signatureHat.visible = a !== "bucket_hat" && a !== "leaf_crown" && a !== "headphones";
  switch (a) {
    case "sunglasses": {
      const lens = gloss("#141821", { metalness: 0.2, roughness: 0.06 });
      const rim = new THREE.MeshStandardMaterial({ color: "#3FD4E6", metalness: 0.6, roughness: 0.25, emissive: "#0D5F6A" });
      const metal = new THREE.MeshStandardMaterial({ color: "#C9D2DA", metalness: 0.9, roughness: 0.2 });
      const r = Math.min(0.13, d.eyeX * 0.95);
      const z = d.eyeZ + 0.08;
      for (const s of [-1, 1]) {
        add(acc, new THREE.CylinderGeometry(r, r, 0.03, 28), lens, [s * d.eyeX, d.eyeY, z], [1, 1, 1], [Math.PI / 2, 0, 0]);
        add(acc, new THREE.TorusGeometry(r, 0.018, 8, 28), rim, [s * d.eyeX, d.eyeY, z + 0.005]);
        add(acc, new THREE.BoxGeometry(0.02, 0.02, z), metal, [s * (d.eyeX + r), d.eyeY + 0.02, z / 2], [1, 1, 1], [0, s * 0.35, 0]);
      }
      const gap = Math.max(0.04, 2 * (d.eyeX - r) + 0.02);
      add(acc, new THREE.CylinderGeometry(0.012, 0.012, gap, 8), metal, [0, d.eyeY + 0.03, z], [1, 1, 1], [0, 0, Math.PI / 2]);
      return null;
    }
    case "headphones": {
      const band = new THREE.MeshStandardMaterial({ color: "#8B6CF0", roughness: 0.4, metalness: 0.2 });
      const cupMat = clay("#2EC4B6", 0.45);
      const pad = clay("#F3EEFF", 0.85);
      add(acc, new THREE.TorusGeometry(d.headR + 0.07, 0.045, 12, 40, Math.PI), band, [0, 0.02, -0.02]);
      for (const s of [-1, 1]) {
        add(acc, new THREE.CylinderGeometry(0.15, 0.15, 0.11, 24), cupMat, [s * (d.headR + 0.06), 0, -0.02], [1, 1, 1], [0, 0, Math.PI / 2]);
        add(acc, new THREE.TorusGeometry(0.11, 0.045, 10, 24), pad, [s * (d.headR + 0.0), 0, -0.02], [1, 1, 1], [0, Math.PI / 2, 0]);
      }
      return null;
    }
    case "bucket_hat": {
      const hat = grp(acc, [0, d.hatY, -0.02]);
      hat.rotation.set(-0.1, 0, 0.14);
      hat.scale.setScalar(d.headR / 0.46);
      const yellow = clay("#F6C64A", 0.7);
      add(hat, new THREE.CylinderGeometry(0.27, 0.33, 0.26, 28), yellow, [0, 0.13, 0]);
      add(hat, S, yellow, [0, 0.26, 0], [0.27, 0.05, 0.27]);
      add(hat, new THREE.CylinderGeometry(0.335, 0.34, 0.07, 28), clay("#1FA6A0", 0.55), [0, 0.04, 0]);
      add(hat, new THREE.CylinderGeometry(0.4, 0.55, 0.06, 32), yellow, [0, -0.01, 0]);
      return null;
    }
    case "leaf_crown": {
      const ring = grp(acc, [0, d.hatY - 0.04, 0]);
      const R = d.headR * 0.62;
      const leafA = clay("#2FA866", 0.45), leafB = clay("#58C47E", 0.45);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const l = add(ring, S, i % 2 ? leafA : leafB, [Math.cos(a) * R, 0.04, Math.sin(a) * R], [0.075, 0.14, 0.025]);
        l.rotation.set(0, -a + Math.PI / 2, 0);
        l.rotateX(-0.35);
      }
      const flower = grp(ring, [0, 0.14, R * 0.85]);
      const petal = clay("#FF8FB8", 0.5);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        add(flower, S, petal, [Math.cos(a) * 0.06, Math.sin(a) * 0.06, 0], [0.05, 0.05, 0.025]);
      }
      add(flower, S, clay("#FFD23F", 0.5), [0, 0, 0.02], [0.035, 0.035, 0.03]);
      return null;
    }
    case "boba_float": {
      const ring = grp(float, [0, d.waistY, 0]);
      const R = d.waistR + 0.1;
      add(ring, new THREE.TorusGeometry(R, 0.15, 16, 48), gloss("#F49AC1", { roughness: 0.18 }), [0, 0, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
      const cream = gloss("#FFF3DC", { roughness: 0.2 });
      const stripe = new THREE.TorusGeometry(R, 0.156, 12, 8, 0.28);
      for (let i = 0; i < 6; i++) {
        const g = grp(ring);
        g.rotation.y = (i * Math.PI) / 3;
        add(g, stripe, cream, [0, 0, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
      }
      const pearls = grp(float, [0, d.waistY, 0]);
      const pearl = gloss("#3A2418", { roughness: 0.15 });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        add(pearls, S, pearl, [Math.cos(a) * (R + 0.3), 0.05 * Math.sin(i * 2.3), Math.sin(a) * (R + 0.3)], [0.055, 0.055, 0.055]);
      }
      return pearls;
    }
    default:
      return null;
  }
}
