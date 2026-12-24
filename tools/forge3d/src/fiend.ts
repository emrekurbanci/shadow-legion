import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils, type VRM } from '@pixiv/three-vrm';
import { Smith } from './armor';
import { Rig, type Pose } from './rig';
import { outline, toon } from './toon';

type N3 = [number, number, number];
const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const J = 'J_Bip_';
export const IRON: N3[] = [
  [0.07, 0.07, 0.12],
  [0.19, 0.19, 0.29],
  [0.38, 0.4, 0.54],
  [0.78, 0.8, 0.95],
];
export const DARKGOLD: N3[] = [
  [0.2, 0.07, 0.04],
  [0.5, 0.26, 0.08],
  [0.86, 0.56, 0.2],
  [1.1, 0.95, 0.6],
];

export const keep = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
  const n = g.getAttribute('position').count;
  if (!g.getAttribute('aKeep')) g.setAttribute('aKeep', new THREE.BufferAttribute(new Float32Array(n), 1));
  if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  return g;
};

/** Yuz resmi: 512x512; ikinci tuval parlayan yerler. */
export type Paint = (x: CanvasRenderingContext2D, glow: CanvasRenderingContext2D) => void;
function face(skin: string, f: Paint): [THREE.Texture, THREE.Texture] {
  const mk = (): [HTMLCanvasElement, CanvasRenderingContext2D] => {
    const c = document.createElement('canvas');
    c.width = c.height = 1024;
    const x = c.getContext('2d')!;
    x.scale(2, 2);
    x.translate(256, 256);
    x.lineCap = x.lineJoin = 'round';
    return [c, x];
  };
  const [a, x] = mk();
  const [b, g] = mk();
  x.fillStyle = skin;
  x.fillRect(-256, -256, 512, 512);
  g.fillStyle = '#000';
  g.fillRect(-256, -256, 512, 512);
  f(x, g);
  return [a, b].map((c) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = 8;
    return t;
  }) as [THREE.Texture, THREE.Texture];
}
export const path = (x: CanvasRenderingContext2D, p: number[][], close = true): void => {
  x.beginPath();
  p.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
  if (close) x.closePath();
};
/** Iki yana aynali cizim. */
export const both = (x: CanvasRenderingContext2D, f: () => void): void => {
  for (const s of [-1, 1]) {
    x.save();
    x.scale(s, 1);
    f();
    x.restore();
  }
};

/** Bogumlu, ucu sivri boynuz/pence geometrisi (kok rengi -> uc rengi). */
export function hornGeo(pts: number[][], r0: number, base: N3, tip: N3, rings = 9, bump = 0.12, n = 30, S = 10): THREE.BufferGeometry {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => V(p[0], p[1], p[2])));
  const P: number[] = [];
  const C: number[] = [];
  const I: number[] = [];
  const fr = c.computeFrenetFrames(n, false);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const q = c.getPointAt(t);
    const r = r0 * Math.pow(1 - t, 0.75) * (1 + bump * Math.abs(Math.sin(t * Math.PI * rings)) * (1 - t));
    for (let k = 0; k < S; k++) {
      const a = (k / S) * Math.PI * 2;
      const d = fr.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a));
      P.push(q.x + d.x * r, q.y + d.y * r, q.z + d.z * r);
      const m = Math.pow(t, 0.8);
      C.push(base[0] + (tip[0] - base[0]) * m, base[1] + (tip[1] - base[1]) * m, base[2] + (tip[2] - base[2]) * m);
    }
  }
  for (let i = 0; i < n; i++)
    for (let k = 0; k < S; k++) {
      const a = i * S + k;
      const b = i * S + ((k + 1) % S);
      I.push(a, b, a + S, b, b + S, a + S);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}

export interface Shape {
  /** Genislik, boy, derinlik; cene cikintisi, burun, kas */
  w: number;
  h: number;
  d: number;
  jaw: number;
  snout: number;
  brow: number;
}

export class Fiend {
  readonly root = new THREE.Group();
  vrm!: VRM;
  S!: Smith;
  skin!: THREE.ShaderMaterial;
  private rig!: Rig;
  private readonly sc = { legs: 1, all: 1 };
  body: THREE.SkinnedMesh[] = [];
  /** Kare basina ek hareket (kuyruk, kanat) */
  live: ((t: number) => void)[] = [];

  async init(o: { color: number; dark: N3; crack: N3; cells: number; rim?: number; bulk?: number }): Promise<this> {
    const l = new GLTFLoader();
    l.register((p) => new VRMLoaderPlugin(p));
    const g = await l.loadAsync('/models/Vita.vrm');
    this.vrm = g.userData.vrm as VRM;
    VRMUtils.rotateVRM0(this.vrm);
    this.root.add(this.vrm.scene);
    this.skin = toon({ color: o.color, demon: { crack: o.crack, dark: o.dark, size: o.cells }, s1: [0.55, 0.45, 0.62], s2: [0.3, 0.22, 0.4], t1: 0.56, t2: 0.34, rim: o.rim ?? 1, line: 1.8, ink: [0.05, 0.02, 0.05], side: THREE.DoubleSide });
    const list: any[] = [];
    this.vrm.scene.traverse((q: any) => q.isMesh && list.push(q));
    for (const q of list) {
      const m = Array.isArray(q.material) ? q.material[0] : q.material;
      q.frustumCulled = false;
      if (!/Body_00_SKIN/.test(m.name) || /Outline/i.test(m.name)) {
        q.visible = false;
        continue;
      }
      keep(q.geometry);
      q.material = this.skin;
      this.body.push(q);
    }
    this.carve(o.bulk ?? 0);
    this.S = new Smith(this.body, this.body[0].parent!);
    for (const q of this.body) outline(q);
    this.rig = new Rig([this.vrm]);
    return this;
  }

  /** Iblis govdesi: gogus ve karin duzlesir, bel kalinlasir, kaslar `k` metre sisirilir. */
  private carve(k: number): void {
    const seen = new Set<unknown>();
    const prof = [[1.0, 0.093], [1.08, 0.094], [1.14, 0.1], [1.2, 0.108], [1.25, 0.109], [1.3, 0.099], [1.34, 0.074], [1.4, 0.05]];
    const at = (y: number): number => {
      for (let i = 1; i < prof.length; i++) if (y <= prof[i][0]) return prof[i - 1][1] + ((prof[i][1] - prof[i - 1][1]) * (y - prof[i - 1][0])) / (prof[i][0] - prof[i - 1][0]);
      return 0.05;
    };
    const st = (a: number, b: number, x: number): number => {
      const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };
    for (const q of this.body) {
      const P = q.geometry.getAttribute('position') as THREE.BufferAttribute;
      const N = q.geometry.getAttribute('normal') as THREE.BufferAttribute;
      if (seen.has(P)) continue;
      seen.add(P);
      const n = V();
      for (let i = 0; i < P.count; i++) {
        let [x, y, z] = [P.getX(i), P.getY(i), P.getZ(i)];
        n.fromBufferAttribute(N, i);
        const ax = Math.abs(x);
        const zone = st(1.0, 1.06, y) * (1 - st(1.33, 1.38, y)) * (1 - st(0.13, 0.17, ax));
        const lim = -at(y) * (1 - 0.3 * (ax / 0.13) ** 2);
        if (zone > 0 && z < lim) {
          const c = 1 - 0.86 * zone;
          z = lim + (z - lim) * c;
          n.set(n.x * c, n.y * c, n.z).normalize();
        }
        // Bel: kalca ile gogus arasi kum saati olmasin
        const waist = st(0.98, 1.08, y) * (1 - st(1.14, 1.26, y)) * (ax < 0.2 ? 1 : 0);
        x *= 1 + 0.16 * waist;
        const hip = st(0.8, 0.88, y) * (1 - st(0.94, 1.02, y)) * (ax < 0.25 ? 1 : 0);
        x *= 1 - 0.07 * hip;
        z -= Math.max(0, z) * 0.22 * hip;
        // Kas: kol ve bacak ortalari, omuz, sirt
        const arm = st(0.1, 0.17, ax) * (1 - st(0.5, 0.56, ax)) * (0.65 + 0.5 * Math.exp(-(((ax - 0.22) / 0.06) ** 2)) + 0.4 * Math.exp(-(((ax - 0.39) / 0.05) ** 2)));
        const leg = y < 0.98 && ax < 0.3 ? st(0.1, 0.18, y) * (0.6 + 0.5 * Math.exp(-(((y - 0.42) / 0.08) ** 2)) + 0.6 * Math.exp(-(((y - 0.78) / 0.12) ** 2))) : 0;
        const tor = y >= 0.98 && ax < 0.17 ? 0.75 * (1 - st(1.36, 1.42, y)) : 0;
        const m = k * Math.max(arm, leg, tor);
        P.setXYZ(i, x + n.x * m, y + n.y * m, z + n.z * m);
        N.setXYZ(i, n.x, n.y, n.z);
      }
      P.needsUpdate = N.needsUpdate = true;
    }
  }

  raw(n: string): THREE.Object3D {
    return this.vrm.scene.getObjectByName(J + n)!;
  }
  /** Kemik olcekleri: uzuv ve cocuklari. */
  size(o: { all?: number; head?: number; arms?: number; hands?: number; legs?: number; feet?: number; torso?: number; neck?: number }): void {
    const t = o.torso ?? 1;
    const L = o.legs ?? 1;
    this.sc.legs = L;
    this.sc.all = o.all ?? 1;
    const want: Record<string, number> = { C_Hips: 1, C_Spine: (1 + t) / 2, C_Chest: t, C_UpperChest: t, C_Neck: o.neck ?? 1, C_Head: o.head ?? 1 };
    for (const s of ['L_', 'R_']) {
      const a = o.arms ?? 1;
      Object.assign(want, { [s + 'Shoulder']: t, [s + 'UpperArm']: a, [s + 'LowerArm']: a, [s + 'Hand']: o.hands ?? a, [s + 'UpperLeg']: L, [s + 'LowerLeg']: L, [s + 'Foot']: o.feet ?? L });
    }
    const par: Record<string, string> = { C_Spine: 'C_Hips', C_Chest: 'C_Spine', C_UpperChest: 'C_Chest', C_Neck: 'C_UpperChest', C_Head: 'C_Neck' };
    for (const s of ['L_', 'R_']) Object.assign(par, { [s + 'Shoulder']: 'C_UpperChest', [s + 'UpperArm']: s + 'Shoulder', [s + 'LowerArm']: s + 'UpperArm', [s + 'Hand']: s + 'LowerArm', [s + 'UpperLeg']: 'C_Hips', [s + 'LowerLeg']: s + 'UpperLeg', [s + 'Foot']: s + 'LowerLeg' });
    for (const k of Object.keys(want)) this.raw(k).scale.setScalar(want[k] / (par[k] ? want[par[k]] : 1));
    this.root.scale.setScalar(this.sc.all);
  }

  pose(p: Pose, t: number, x = 0, z = 0, yaw = 0, y = 0): void {
    this.rig.apply(p);
    const h = this.vrm.humanoid.getNormalizedBoneNode('hips')!;
    h.position.multiplyScalar(this.sc.legs);
    this.root.position.set(x, y, z);
    this.root.rotation.y = yaw;
    this.vrm.humanoid.update();
    for (const f of this.live) f(t);
    this.root.updateMatrixWorld(true);
  }

  /** Kemige sabit parca. Konum kemik yerelinde (on -z). */
  add(g: THREE.BufferGeometry, m: THREE.ShaderMaterial, bone: string): THREE.Mesh {
    const o = new THREE.Mesh(keep(g), m);
    o.frustumCulled = false;
    this.raw(bone).add(o);
    if (m.userData.line > 0) outline(o);
    return o;
  }

  /** Kafa: bicimlendirilmis kure + boyali yuz. */
  head(s: Shape, skin: string, paint: Paint, side: N3, glow = 1.3, y = 0.09): THREE.Mesh {
    const g = new THREE.SphereGeometry(1, 48, 36);
    const p = g.getAttribute('position');
    const uv = g.getAttribute('uv');
    const col = new Float32Array(p.count * 3);
    const v = V();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p as THREE.BufferAttribute, i);
      const fr = Math.max(0, -v.z);
      const dn = Math.max(0, -v.y);
      uv.setXY(i, 0.5 + v.x * 0.5, 0.5 + v.y * 0.5);
      const e = (a: number, b: number, sx: number, sy: number): number => Math.exp(-(((Math.abs(v.x) - a) / sx) ** 2) - ((v.y - b) / sy) ** 2) * fr;
      const q = V(v.x * s.w * (1 - 0.34 * dn * dn), v.y * s.h, v.z * s.d);
      q.z -= s.brow * e(0.32, 0.26, 0.34, 0.12) - 0.016 * e(0.36, 0.08, 0.2, 0.12);
      q.z -= s.snout * e(0, -0.24, 0.26, 0.26);
      q.z -= s.jaw * fr * dn * 1.2;
      q.y -= s.jaw * 0.4 * fr * dn;
      p.setXYZ(i, q.x, q.y + y, q.z - 0.012);
      const k = Math.max(0, Math.min(1, (v.z + 0.35) / 0.5));
      [0, 1, 2].forEach((c) => (col[i * 3 + c] = 1 + (side[c] - 1) * k));
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    const [a, b] = face(skin, paint);
    return this.add(g, toon({ map: a, emiMap: b, emi: [glow, glow, glow], vcol: true, s1: [0.6, 0.5, 0.66], s2: [0.34, 0.25, 0.44], t1: 0.54, t2: 0.32, rim: 0.9, line: 1.8, ink: [0.05, 0.02, 0.05] }), 'C_Head');
  }

  /** Bogumlu boynuz / pence / dis. Noktalar kemik yerelinde. */
  horn(pts: number[][], r0: number, bone: string, base: N3, tip: N3, rings = 9, bump = 0.12): THREE.Mesh {
    const g = hornGeo(pts, r0, base, tip, rings, bump);
    return this.add(g, toon({ vcol: true, s1: [0.6, 0.52, 0.62], s2: [0.36, 0.28, 0.4], rim: 0.6, line: 1.6, side: THREE.DoubleSide, ink: [0.07, 0.03, 0.05] }), bone);
  }

  /** Dort pence. Sag el +x, sol el -x yonune uzanir. */
  claws(l: number, r: number, base: N3, tip: N3): void {
    for (const [s, b] of [[-1, 'L_Hand'], [1, 'R_Hand']] as const)
      for (let i = 0; i < 4; i++) {
        const z = -0.034 + i * 0.022;
        this.horn(
          [
            [s * 0.075, -0.004, z],
            [s * (0.09 + l * 0.45), 0.012, z * 1.5],
            [s * (0.09 + l * 0.85), -0.02 - l * 0.1, z * 1.8],
            [s * (0.09 + l), -0.06 - l * 0.28, z * 1.9],
          ],
          r,
          b,
          base,
          tip,
          0,
          0,
        );
      }
  }

  /** Yirtik kumas seritleri: belden sarkar. */
  rags(color: number, n: number, len: number, seed = 1): void {
    const m = toon({ color, s1: [0.6, 0.52, 0.7], s2: [0.36, 0.3, 0.46], rim: 0.5, side: THREE.DoubleSide, line: 1.4, ink: [0.05, 0.02, 0.05] });
    let s = seed;
    const rnd = (): number => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd() * 0.2;
      const L = len * (0.6 + rnd() * 0.55);
      const w = 0.24 + rnd() * 0.12;
      const side = Math.sin(a) > 0 ? 'R_UpperLeg' : 'L_UpperLeg';
      this.S.sheet(
        (u, v) => {
          const q = a + (u - 0.5) * w * 2 * (1 - 0.35 * v) * (v > 0.8 ? 1 - (v - 0.8) * 4.2 : 1);
          const r = 0.135 + v * 0.045;
          return V(Math.sin(q) * r * 1.04, 0.99 - v * L, -0.004 - Math.cos(q) * r * 0.88);
        },
        5,
        8,
        (_, v) => [[J + 'C_Hips', 1 - 0.62 * v], [J + side, 0.62 * v]],
        { mat: m, trim: 0, thick: 0.004 },
      );
    }
  }
}
