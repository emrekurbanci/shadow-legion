import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils, type VRM } from '@pixiv/three-vrm';
import { forge } from './armor';
import { Cape } from './cape';
import { both, DARKGOLD, Fiend, IRON, path } from './fiend';
import { boots, cracks, cuirass, CYCLE, helm, KINDS, mantle, spaulder, W1, type Kind } from './horde';
import { run } from './moves';
import { pose, type Pose } from './rig';
import { Ula } from './sword';
import { outline, toon } from './toon';

type N3 = [number, number, number];
const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const J = 'J_Bip_';
const INK: N3 = [0.04, 0.02, 0.05];
const keep = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
  const n = g.getAttribute('position').count;
  if (!g.getAttribute('aKeep')) g.setAttribute('aKeep', new THREE.BufferAttribute(new Float32Array(n), 1));
  if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  return g;
};

/** Zar kanat: kok (0,0), sag kanat +x. Cirpinma `step(faz)` ile. */
export class Wing {
  readonly root = new THREE.Group();
  private readonly g = new THREE.BufferGeometry();
  private readonly base: number[] = [];
  private readonly bones: { g: THREE.BufferGeometry; p: THREE.Vector3[]; r: number }[] = [];
  constructor(
    private readonly side: number,
    private readonly span: number,
    skin: number,
    bone: number,
  ) {
    const tips = [
      [1.0, 0.16],
      [0.92, -0.3],
      [0.64, -0.56],
      [0.3, -0.6],
      [0.02, -0.34],
    ].map(([a, b]) => [a * span, b * span]);
    const wr = [0.42 * span, 0.3 * span];
    const I: number[] = [];
    const R = 7;
    const C = 7;
    // Her parmak arasi: bilekten iki uca dogru, kenari ice kavisli
    for (let f = 0; f < tips.length - 1; f++) {
      const o = this.base.length / 2;
      for (let i = 0; i <= R; i++)
        for (let j = 0; j <= C; j++) {
          const u = j / C;
          const r = (i / R) * (1 - 0.24 * Math.sin(u * Math.PI) * (i / R));
          const x = tips[f][0] + (tips[f + 1][0] - tips[f][0]) * u;
          const y = tips[f][1] + (tips[f + 1][1] - tips[f][1]) * u;
          this.base.push(wr[0] + (x - wr[0]) * r, wr[1] + (y - wr[1]) * r);
        }
      for (let i = 0; i < R; i++)
        for (let j = 0; j < C; j++) {
          const a = o + i * (C + 1) + j;
          I.push(a, a + 1, a + C + 1, a + 1, a + C + 2, a + C + 1);
        }
    }
    const n = this.base.length / 2;
    this.g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.g.setIndex(I);
    const m = toon({ color: skin, s1: [0.6, 0.48, 0.66], s2: [0.36, 0.26, 0.46], t1: 0.52, rim: 0.7, side: THREE.DoubleSide, line: 1.7, ink: INK });
    const M = new THREE.Mesh(keep(this.g), m);
    M.frustumCulled = false;
    this.root.add(M);
    outline(M);
    const bm = toon({ color: bone, s1: [0.6, 0.5, 0.64], s2: [0.36, 0.28, 0.44], rim: 0.8, line: 1.7, ink: INK });
    const add = (p: number[][], r: number): void => {
      const g = new THREE.CylinderGeometry(1, 1, 1, 7, 10, false);
      const o = new THREE.Mesh(keep(g), bm);
      o.frustumCulled = false;
      this.root.add(o);
      outline(o);
      this.bones.push({ g, p: p.map((q) => V(q[0], q[1], 0)), r });
    };
    add([[0, 0], [0.2 * span, 0.2 * span], wr], 0.032 * span);
    for (const t of tips.slice(0, 4)) add([wr, [(wr[0] + t[0]) / 2 + 0.03 * span, (wr[1] + t[1]) / 2 + 0.05 * span], t], 0.017 * span);
    this.step(0);
  }
  private bend(x: number, y: number, f: number, out: THREE.Vector3): THREE.Vector3 {
    // Omuzdan kaldir-indir; ucta gecikir
    const r = x / this.span;
    const a = 0.75 * Math.sin(f) + 0.12 + 0.75 * r * Math.sin(f - 1.0 - r * 0.8);
    return out.set(this.side * x * Math.cos(a * 0.8), y * 0.92 + x * Math.sin(a * 0.75), 0.1 * this.span * r * Math.cos(f - 0.6) - 0.12 * y);
  }
  step(f: number): void {
    const p = this.g.getAttribute('position');
    const v = V();
    for (let i = 0; i < p.count; i++) {
      this.bend(this.base[i * 2], this.base[i * 2 + 1], f, v);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    p.needsUpdate = true;
    this.g.computeVertexNormals();
    for (const b of this.bones) {
      const c = new THREE.CatmullRomCurve3(b.p.map((q) => this.bend(q.x, q.y, f, V())));
      const a = b.g.getAttribute('position');
      const nr = b.g.getAttribute('normal');
      const fr = c.computeFrenetFrames(10, false);
      let k = 0;
      for (let i = 0; i <= 10; i++) {
        const q = c.getPointAt(i / 10);
        const r = b.r * (1 - 0.72 * (i / 10));
        for (let j = 0; j <= 7; j++) {
          const t = (j / 7) * Math.PI * 2;
          const d = fr.normals[i].clone().multiplyScalar(Math.cos(t)).addScaledVector(fr.binormals[i], Math.sin(t));
          a.setXYZ(k, q.x + d.x * r, q.y + d.y * r, q.z + d.z * r);
          nr.setXYZ(k, d.x, d.y, d.z);
          k++;
        }
      }
      for (; k < a.count; k++) a.setXYZ(k, a.getX(0), a.getY(0), a.getZ(0));
      a.needsUpdate = nr.needsUpdate = true;
    }
  }
}

const dots = (x: CanvasRenderingContext2D, g: CanvasRenderingContext2D, l: number[][], core: string, halo: string): void => {
  for (const c of [x, g])
    both(c, () => {
      for (const [a, b, w, h, r] of l) {
        c.save();
        c.translate(a, b);
        c.rotate(r);
        c.shadowColor = halo;
        c.shadowBlur = 30;
        c.fillStyle = halo;
        for (let k = 0; k < 2; k++) {
          path(c, [[-w, 0], [-w * 0.1, -h], [w, -h * 0.7], [w * 0.3, h * 0.6]]);
          c.fill();
        }
        c.shadowBlur = 0;
        c.fillStyle = core;
        path(c, [[-w * 0.6, 0], [0, -h * 0.55], [w * 0.65, -h * 0.4], [w * 0.2, h * 0.32]]);
        c.fill();
        c.restore();
      }
    });
};

/** Yarasa: kucuk govde, dev kulaklar, kanat. */
class Bat extends Fiend {
  private w: Wing[] = [];
  private readonly core = new THREE.Group();
  override raw(): THREE.Object3D {
    return this.core;
  }
  override async init(): Promise<this> {
    this.root.add(this.core);
    this.core.position.y = 0.55;
    this.core.rotation.y = Math.PI;
    this.head(
      { w: 0.17, h: 0.165, d: 0.15, jaw: 0.01, snout: 0.02, brow: 0.014 },
      '#4a1c54',
      (x, g) => {
        dots(x, g, [[82, -36, 54, 40, 0.25]], '#fff2d8', '#ff5a2a');
        x.fillStyle = '#16051a';
        path(x, [[-14, 8], [14, 8], [0, 30]]);
        x.fill();
        x.fillStyle = '#2a0410';
        path(x, [[-86, 44], [0, 62], [86, 44], [56, 112], [-56, 112]]);
        x.fill();
        x.fillStyle = '#fff4e2';
        both(x, () => {
          path(x, [[22, 54], [56, 48], [40, 108]]);
          x.fill();
        });
      },
      [0.5, 0.36, 0.6],
      1.2,
      0,
    );
    for (const s of [-1, 1]) {
      this.horn([[s * 0.09, 0.1, 0.0], [s * 0.15, 0.22, 0.01], [s * 0.19, 0.36, 0.03]], 0.066, '', [0.36, 0.13, 0.42], [0.12, 0.03, 0.16], 0, 0);
      const w = new Wing(s, 0.72, 0x7a2458, 0x3a1242);
      w.root.position.set(s * 0.1, 0.04, 0.03);
      this.core.add(w.root);
      this.w.push(w);
      this.horn([[s * 0.05, -0.14, 0.0], [s * 0.06, -0.22, 0.0], [s * 0.05, -0.27, -0.04]], 0.02, '', [0.2, 0.06, 0.24], [0.9, 0.8, 0.7], 0, 0);
    }
    return this;
  }
  override pose(_p: Pose, t: number, x = 0, z = 0, yaw = 0): void {
    const f = t * W1;
    for (const w of this.w) w.step(f);
    this.core.position.y = 0.62 - 0.07 * Math.sin(f - 0.5);
    this.core.rotation.x = 0.1;
    this.root.position.set(x, 0, z);
    this.root.rotation.y = yaw;
    this.root.updateMatrixWorld(true);
  }
}

/** On kol ve baldir plakalari. */
export function bracers(f: Fiend, m: THREE.ShaderMaterial, trim: THREE.ShaderMaterial, off = 0.022): void {
  const S = f.S;
  S.gold = trim;
  for (const [side, s] of [['L', -1], ['R', 1]] as const) {
    const arm = new Set(['LowerArm', 'UpperArm', 'Hand'].map((n) => S.boneId(`${J}${side}_${n}`)));
    const leg = new Set(['LowerLeg', 'UpperLeg', 'Foot'].map((n) => S.boneId(`${J}${side}_${n}`)));
    const has = (q: Set<number>) => (v: { w: Map<number, number> }) => [...v.w].some(([k, x]) => q.has(k) && x > 0.2);
    S.plate(S.cut((p) => { const t = (s * p.x - 0.327) / 0.214; return Math.min(t - 0.08, 0.95 - t) * 0.2; }, 3, has(arm)), (p) => off + 0.02 * (1 - (s * p.x - 0.327) / 0.214), 0.005, m);
    S.plate(S.cut((p) => { const t = (0.571 - p.y) / 0.43; return Math.min(t - 0.05, 0.9 - t) * 0.4; }, 3, has(leg)), (p) => off + 0.02 * (1 - (0.571 - p.y) / 0.43), 0.005, m);
  }
}

function chainLinks(f: Fiend, pts: THREE.Vector3[], bone: string, r: number, sway: number, m: THREE.ShaderMaterial): void {
  const c = new THREE.CatmullRomCurve3(pts);
  const n = Math.round(c.getLength() / (r * 1.55));
  const g = new THREE.Group();
  for (let i = 0; i <= n; i++) {
    const t = new THREE.TorusGeometry(r, r * 0.33, 6, 12);
    t.scale(1, 0.68, 1);
    const o = new THREE.Mesh(keep(t), m);
    o.frustumCulled = false;
    o.position.copy(c.getPointAt(i / n));
    const tg = c.getTangentAt(i / n);
    o.quaternion.setFromUnitVectors(V(1, 0, 0), tg);
    o.rotateX((i % 2) * (Math.PI / 2));
    g.add(o);
    outline(o);
  }
  f.raw(bone).add(g);
  if (sway > 0) f.live.push((q) => { g.rotation.z = sway * Math.sin(q * W1); g.rotation.x = sway * 0.7 * Math.sin(q * W1 + 1); });
}

function cleaver(f: Fiend, m: THREE.ShaderMaterial, wood: THREE.ShaderMaterial, k: number): void {
  const sh = new THREE.Shape();
  sh.moveTo(-0.05, 0);
  sh.lineTo(0.07, 0);
  sh.lineTo(0.13, 0.1);
  sh.bezierCurveTo(0.2, 0.4, 0.24, 0.66, 0.2, 0.98);
  sh.lineTo(0.1, 0.92);
  sh.lineTo(0.02, 1.04);
  sh.lineTo(-0.07, 0.9);
  sh.lineTo(-0.05, 0.62);
  sh.lineTo(-0.09, 0.56);
  sh.lineTo(-0.05, 0.5);
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.014, bevelSegments: 2 });
  g.translate(0, 0.1, -0.009);
  const P = g.getAttribute('position');
  const U = g.getAttribute('uv');
  for (let i = 0; i < P.count; i++) U.setXY(i, (P.getX(i) + 0.11) / 0.36, P.getY(i) / 1.16);
  g.rotateX(-Math.PI / 2);
  g.scale(k, k, k);
  g.translate(0.078, -0.03, 0);
  f.add(g, m, 'R_Hand');
  const h = new THREE.CylinderGeometry(0.02 * k, 0.024 * k, 0.42 * k, 10);
  h.rotateX(Math.PI / 2);
  h.translate(0.078, -0.03, 0.07 * k);
  f.add(h, wood, 'R_Hand');
}

/** Balta yuzu: dovme celik, keskin agiz, kor catlak. */
function cleaverSkin(): [THREE.Texture, THREE.Texture] {
  const mk = (glow: boolean): THREE.Texture => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 1024;
    const x = c.getContext('2d')!;
    let s = 7;
    const r = (): number => ((s = (s * 16807) % 2147483647) / 2147483647);
    x.fillStyle = glow ? '#000' : '#4c4a5e';
    x.fillRect(0, 0, 256, 1024);
    if (!glow) {
      const q = x.createLinearGradient(0, 0, 256, 0);
      q.addColorStop(0, '#2b2838');
      q.addColorStop(0.35, '#55536a');
      q.addColorStop(0.62, '#6f6e88');
      x.fillStyle = q;
      x.fillRect(0, 0, 256, 1024);
      // Agiz: acik kusak
      x.fillStyle = '#d8dcf2';
      x.beginPath();
      x.moveTo(168, 1024);
      x.bezierCurveTo(196, 760, 236, 420, 214, 60);
      x.lineTo(256, 60);
      x.lineTo(256, 1024);
      x.fill();
      x.strokeStyle = '#23202e';
      x.lineWidth = 6;
      for (let i = 0; i < 26; i++) {
        const [a, b] = [r() * 200, r() * 1000];
        x.lineWidth = 1.5 + r() * 4;
        x.beginPath();
        x.moveTo(a, b);
        x.lineTo(a + 20 + r() * 70, b + (r() - 0.5) * 60);
        x.stroke();
      }
    }
    x.shadowColor = '#ff4a10';
    x.shadowBlur = glow ? 26 : 16;
    x.strokeStyle = glow ? '#ff9a30' : '#ff8a2a';
    x.lineJoin = 'round';
    for (const [a, w] of [[0, 9], [1, 5], [2, 4]]) {
      x.lineWidth = w;
      x.beginPath();
      let [u, v] = a === 0 ? [96, 980] : a === 1 ? [90, 620] : [110, 400];
      x.moveTo(u, v);
      for (let i = 0; i < (a === 0 ? 11 : 4); i++) {
        u += (r() - 0.5) * 60 + (a === 1 ? -14 : a === 2 ? 16 : 0);
        v -= 56 + r() * 34;
        x.lineTo(u, v);
      }
      x.stroke();
      x.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.NoColorSpace;
    return t;
  };
  return [mk(false), mk(true)];
}

const heavy = (f: number, o: { lean: number; blade: number[]; RH: number[] }): Pose => {
  const w = f * Math.PI * 2;
  const r = run(f, 0.1);
  const step = (p: number): number[] => {
    p = ((p % 1) + 1) % 1;
    return p < 0.6 ? [0.24 - 0.48 * (p / 0.6), 0.141] : [-0.24 + 0.48 * ((p - 0.6) / 0.4), 0.141 + 0.13 * Math.sin(((p - 0.6) / 0.4) * Math.PI)];
  };
  const a = step(f);
  const b = step(f + 0.5);
  return pose({
    ...r,
    hip: [0.035 * Math.sin(w), 0.9 + 0.022 * Math.cos(w * 2), 0],
    hipR: [0.08, 0.14 * Math.cos(w), 0.05 * Math.sin(w)],
    chest: [o.lean, -0.24 * Math.cos(w), -0.05 * Math.sin(w)],
    head: [-0.2, 0, 0],
    RH: [o.RH[0], o.RH[1] + 0.02 * Math.cos(w * 2), o.RH[2] - 0.08 * Math.cos(w)],
    blade: o.blade,
    edge: [-0.3, -0.9, -0.2],
    elR: [-0.9, 0.1, -0.5],
    LH: [0.42, 0.84, 0.06 + 0.2 * Math.cos(w)],
    elL: [0.9, 0.1, -0.5],
    RF: [-0.17, a[1], a[0]],
    RFr: [a[0] < -0.12 ? 0.3 : 0, -0.25, 0],
    LF: [0.17, b[1], b[0]],
    LFr: [b[0] < -0.12 ? 0.3 : 0, 0.25, 0],
    grip: [0, 0.05, 0.8],
    toe: [0, 0],
  });
};
const OVERHEAD = pose({ hip: [0, 0.92, -0.06], hipR: [-0.12, -0.2, 0], chest: [-0.34, -0.3, 0], head: [0.05, 0, 0], RH: [-0.16, 1.64, -0.08], blade: [0.16, 0.6, -0.8], edge: [0, 0.8, 0.6], elR: [-1, 0.4, 0.2], LH: [0.36, 1.2, 0.36], elL: [1, -0.2, 0], RF: [-0.24, 0.141, -0.24], RFr: [0, -0.5, 0], LF: [0.2, 0.141, 0.2], LFr: [0, 0.25, 0], grip: [0, 0.3, 0.6], toe: [0, 0] });
const CHOP = pose({ hip: [0, 0.68, 0.12], hipR: [0.4, 0.1, 0], chest: [0.66, 0.2, 0], head: [-0.2, 0, 0], RH: [0.02, 0.62, 0.52], blade: [0.1, -0.35, 0.94], edge: [0, -0.9, -0.3], elR: [-1, 0.2, 0], LH: [0.44, 0.8, -0.24], elL: [0.8, 0.4, -0.5], RF: [-0.24, 0.17, -0.36], RFr: [0.4, -0.5, 0], LF: [0.2, 0.141, 0.36], LFr: [0, 0.2, 0], grip: [0, 0, 0.6], toe: [0.2, 0] });

export const BOSSES: Kind[] = [
  {
    id: 'chainbreaker',
    upm: 88,
    make: async () => {
      const f = await new Fiend().init({ color: 0x5a1a26, dark: [0.08, 0.03, 0.05], crack: [1.7, 0.5, 0.06], cells: 7, bulk: 0.034 });
      f.size({ all: 1.0, head: 1.12, arms: 1.24, hands: 1.35, legs: 1.0, feet: 1.3, torso: 1.4 });
      const iron = toon({ color: 0xb4b4c8, metal: IRON, rim: 0.5, side: THREE.DoubleSide, line: 2, ink: INK });
      const [cs, cg] = cleaverSkin();
      const rust = toon({ map: cs, emiMap: cg, emi: [1.2, 1.2, 1.2], s1: [0.74, 0.68, 0.82], s2: [0.5, 0.42, 0.6], t1: 0.5, t2: 0.2, rim: 0.4, side: THREE.DoubleSide, line: 2, ink: INK });
      const gold = toon({ metal: DARKGOLD, rim: 0.15, side: THREE.DoubleSide, line: 1.2, ink: INK });
      helm(f, 1.12);
      spaulder(f, 0.15, true);
      cuirass(f, IRON);
      bracers(f, iron, gold);
      f.rags(0x4a141c, 12, 0.62, 3);
      cleaver(f, rust, toon({ color: 0x3a2018, line: 1.6, ink: INK }), 1.05);
      chainLinks(f, [V(-0.08, -0.03, 0.02), V(-0.1, -0.3, 0.05), V(-0.06, -0.62, 0.1), V(-0.12, -0.86, 0.02)], 'L_Hand', 0.03, 0.16, iron);
      chainLinks(f, [V(-0.17, 0.08, -0.06), V(-0.04, -0.02, -0.19), V(0.12, -0.14, -0.17), V(0.18, -0.2, -0.02), V(0.1, -0.12, 0.14), V(-0.08, 0.02, 0.14), V(-0.18, 0.09, 0.02)], 'C_UpperChest', 0.026, 0, iron);
      return f;
    },
    run: (q) => heavy(q, { lean: 0.22, RH: [-0.44, 0.88, 0.02], blade: [-0.3, -0.25, 0.9] }),
    wind: OVERHEAD,
    hit: () => CHOP,
    extra: {
      dash: [6, (q) => ({ ...run(q, 1.0), chest: [0.62, -0.5, 0], head: [-0.35, 0.2, 0], RH: [-0.4, 0.86, -0.26], blade: [-0.3, -0.16, -0.94], edge: [-0.2, -0.95, 0.1], elR: [-0.8, 0.3, -0.5], LH: [0.12, 1.12, 0.4], elL: [0.9, -0.1, 0.2], grip: [0, 0.1, 1] })],
      cast: [6, (q) => { const b = Math.sin(q * Math.PI * 2); return pose({ hip: [0, 0.86 + 0.01 * b, -0.02], hipR: [-0.06, 0, 0], chest: [-0.3 + 0.03 * b, 0, 0], head: [-0.42, 0, 0.04 * b], RH: [-0.56, 1.1 + 0.02 * b, 0.12], blade: [-0.6, 0.5, 0.5], edge: [-0.4, -0.7, 0.3], elR: [-0.9, -0.3, -0.4], LH: [0.56, 1.16 + 0.02 * b, 0.14], elL: [0.9, -0.3, -0.4], RF: [-0.27, 0.141, -0.05], RFr: [0, -0.5, 0], LF: [0.27, 0.141, 0.06], LFr: [0, 0.4, 0], grip: [0, 0.2, 0.7], toe: [0, 0] }); }],
    },
  },
  {
    id: 'terror',
    upm: 82,
    views: [0.4, 1.08, 2.5],
    make: async () => {
      const f = await new Fiend().init({ color: 0x5a2474, dark: [0.08, 0.02, 0.12], crack: [1.5, 0.2, 1.0], cells: 8, bulk: 0.016 });
      f.size({ all: 0.98, head: 1.62, arms: 1.24, hands: 1.7, legs: 0.96, feet: 1.3, torso: 1.12 });
      f.head(
        { w: 0.1, h: 0.122, d: 0.11, jaw: 0.045, snout: 0.05, brow: 0.034 },
        '#4a1c62',
        (x, g) => {
          const q = x.createRadialGradient(0, -20, 20, 0, 0, 230);
          q.addColorStop(0, '#7a3896');
          q.addColorStop(0.5, '#4c1c66');
          q.addColorStop(1, '#22082f');
          x.fillStyle = q;
          x.fillRect(-256, -256, 512, 512);
          // Kas lifleri: gozden ceneye ve alna yayilir
          both(x, () => {
            for (let i = 0; i < 15; i++) {
              const a = -1.9 + i * 0.27;
              const [cx, cy] = [66, -40];
              const r0 = 46 + (i % 3) * 7;
              const r1 = 105 + ((i * 37) % 60);
              for (const [c, w, o] of [['#1c0528', 5.5, 0], ['#a65cc4', 1.8, 3.2]] as [string, number, number][]) {
                x.strokeStyle = c;
                x.lineWidth = w;
                x.beginPath();
                x.moveTo(cx + Math.cos(a) * r0 + o, cy + Math.sin(a) * r0 * 0.8 - o);
                x.quadraticCurveTo(cx + Math.cos(a + 0.16) * (r0 + r1) * 0.5 + o, cy + Math.sin(a + 0.16) * (r0 + r1) * 0.44 - o, cx + Math.cos(a + 0.1) * r1 + o, cy + Math.sin(a + 0.1) * r1 - o);
                x.stroke();
              }
            }
            // Goz cukurlari
            for (const [a, b, w, h, r] of [[74, -34, 66, 42, 0.32], [48, -98, 38, 24, 0.3]]) {
              const e = x.createRadialGradient(a, b, 4, a, b, w * 1.15);
              e.addColorStop(0, '#0c0212');
              e.addColorStop(0.62, 'rgba(16,3,24,0.95)');
              e.addColorStop(1, 'rgba(20,4,30,0)');
              x.fillStyle = e;
              x.beginPath();
              x.ellipse(a, b, w * 1.1, h * 1.15, -r, 0, 7);
              x.fill();
            }
            // Kas cikintisi
            x.fillStyle = '#2a0a3a';
            path(x, [[8, -46], [60, -84], [146, -92], [168, -66], [120, -66], [52, -48], [14, -18]]);
            x.fill();
            x.strokeStyle = '#b070cc';
            x.lineWidth = 3.4;
            path(x, [[14, -54], [62, -87], [144, -95]], false);
            x.stroke();
          });
          dots(x, g, [[82, -34, 50, 30, 0.34], [50, -99, 27, 17, 0.34]], '#ffeafd', '#ff3ab4');
          // Burun yariklari
          both(x, () => {
            x.fillStyle = '#0c0212';
            path(x, [[5, -4], [15, 18], [13, 34], [5, 28]]);
            x.fill();
          });
          // Kulaktan kulaga agiz
          const top = (u: number): number => 62 - 34 * u * u;
          const bot = (u: number): number => 62 + 96 * (1 - u * u) ** 0.8 - 34 * u * u;
          const L: number[][] = [];
          for (let i = -12; i <= 12; i++) L.push([(i / 12) * 158, top(i / 12)]);
          for (let i = 12; i >= -12; i--) L.push([(i / 12) * 158, bot(i / 12)]);
          x.fillStyle = '#8a1450';
          x.strokeStyle = '#12020c';
          x.lineWidth = 9;
          path(x, L);
          x.stroke();
          x.fill();
          for (const c of [x, g]) {
            c.save();
            path(c, L.map(([a, b]) => [a * 0.95, 64 + (b - 64) * 0.86 + (b < 64 ? 8 : 0)]));
            c.clip();
            c.fillStyle = c === x ? '#1a0210' : '#000';
            c.fillRect(-170, 0, 340, 200);
            const e = c.createRadialGradient(0, 132, 6, 0, 118, 130);
            e.addColorStop(0, '#ff7ac0');
            e.addColorStop(0.4, '#c81a78');
            e.addColorStop(1, 'rgba(60,0,30,0)');
            c.fillStyle = e;
            c.fillRect(-170, 0, 340, 200);
            c.restore();
          }
          for (const c of [x, g])
            both(c, () => {
              for (let i = 0; i < 7; i++) {
                const u = (i + 0.5) / 7.4;
                const w = 12.5 - i * 0.9;
                const l = i === 1 ? 62 : 34 - i * 2.4 + (i % 2) * 8;
                c.fillStyle = c === x ? '#f6e6da' : '#120d10';
                path(c, [[u * 158 - w, top(u) - 3], [u * 158 + w, top(u) - 3 - w * 0.4], [u * 158 + 2, top(u) + l]]);
                c.fill();
                if (c === x) {
                  c.fillStyle = 'rgba(120,60,110,0.55)';
                  path(c, [[u * 158 + 2, top(u) - 3], [u * 158 + w, top(u) - 3 - w * 0.4], [u * 158 + 2, top(u) + l]]);
                  c.fill();
                }
                const k = i === 2 ? 46 : 26 - i * 2;
                c.fillStyle = c === x ? '#ecd8cc' : '#120d10';
                path(c, [[u * 150 - w * 0.9, bot(u) + 2], [u * 150 + w * 0.9, bot(u) + 1], [u * 150 + 1, bot(u) - k]]);
                c.fill();
              }
            });
        },
        [0.4, 0.28, 0.5],
        1.3,
      );
      for (const s of [-1, 1]) {
        f.horn([[s * 0.07, 0.15, 0.0], [s * 0.14, 0.25, 0.01], [s * 0.2, 0.38, 0.04]], 0.05, 'C_Head', [0.32, 0.12, 0.42], [0.1, 0.02, 0.14], 0, 0);
        f.horn([[s * 0.035, 0.185, -0.03], [s * 0.05, 0.26, -0.02], [s * 0.03, 0.34, 0.03]], 0.018, 'C_Head', [0.2, 0.08, 0.2], [1, 0.9, 0.85], 6, 0.12);
        const w = new Wing(s, 1.25, 0x8a2466, 0x3a1048);
        w.root.position.set(s * 0.05, 0.05, 0.1);
        f.raw('C_UpperChest').add(w.root);
        f.live.push((t) => w.step(t * W1));
      }
      f.claws(0.15, 0.014, [0.2, 0.08, 0.24], [1, 0.92, 0.88]);
      f.rags(0x3a1050, 10, 0.6, 17);
      return f;
    },
    run: (q) => {
      const w = q * Math.PI * 2;
      return pose({ hip: [0, 1.12 - 0.06 * Math.sin(w - 0.5), 0], hipR: [0.35, 0, 0], chest: [0.12, 0, 0], head: [-0.3, 0, 0], RH: [-0.44, 1.12 + 0.05 * Math.sin(w), 0.34], LH: [0.44, 1.12 + 0.05 * Math.sin(w + 0.6), 0.34], blade: [0.7, 0.2, 0.3], edge: [-0.1, -0.5, 0.9], elR: [-1, 0.2, -0.3], elL: [1, 0.2, -0.3], RF: [-0.1, 0.44 + 0.03 * Math.sin(w), -0.3], RFr: [1.1, 0, 0], LF: [0.1, 0.56 + 0.03 * Math.sin(w + 1), -0.16], LFr: [1.0, 0, 0], grip: [0, 0.15, 0.1], toe: [0.3, 0.3] });
    },
    wind: pose({ hip: [0, 1.2, -0.1], hipR: [0, 0, 0], chest: [-0.35, 0, 0], head: [-0.1, 0, 0], RH: [-0.52, 1.7, -0.1], LH: [0.52, 1.7, -0.1], blade: [0.7, 0.4, 0.2], edge: [-0.4, 0.8, 0.3], elR: [-1, 0.2, -0.4], elL: [1, 0.2, -0.4], RF: [-0.12, 0.5, -0.2], RFr: [1.0, 0, 0], LF: [0.12, 0.64, -0.06], LFr: [0.9, 0, 0], grip: [0, 0.3, 0.1], toe: [0.3, 0.3] }),
    hit: () => pose({ hip: [0, 0.96, 0.16], hipR: [0.8, 0, 0], chest: [0.4, 0, 0], head: [-0.5, 0, 0], RH: [-0.2, 0.72, 0.66], LH: [0.2, 0.72, 0.66], blade: [0.7, 0.4, 0.1], edge: [0, -0.7, 0.8], elR: [-1, 0.3, 0], elL: [1, 0.3, 0], RF: [-0.1, 0.62, -0.52], RFr: [1.4, 0, 0], LF: [0.1, 0.74, -0.44], LFr: [1.3, 0, 0], grip: [0, 0, 0.1], toe: [0.3, 0.3] }),
    extra: {
      dash: [6, () => pose({ hip: [0, 0.96, 0.16], hipR: [1.15, 0, 0], chest: [0.4, 0, 0], head: [-0.5, 0, 0], RH: [-0.18, 0.92, 0.78], LH: [0.18, 0.92, 0.78], blade: [0.7, 0.4, 0.1], edge: [0, -0.7, 0.8], elR: [-1, 0.3, 0], elL: [1, 0.3, 0], RF: [-0.1, 0.62, -0.52], RFr: [1.4, 0, 0], LF: [0.1, 0.74, -0.44], LFr: [1.3, 0, 0], grip: [0, 0, 0.1], toe: [0.3, 0.3] })],
      cast: [6, (q) => { const b = Math.sin(q * Math.PI * 2); return pose({ hip: [0, 1.16 - 0.04 * b, 0], hipR: [0.1, 0, 0], chest: [-0.28, 0, 0], head: [-0.35, 0, 0], RH: [-0.5, 1.42 + 0.03 * b, 0.22], LH: [0.5, 1.42 + 0.03 * b, 0.22], blade: [0.6, 0.3, 0.4], edge: [-0.3, 0.8, 0.5], elR: [-1, -0.3, -0.3], elL: [1, -0.3, -0.3], RF: [-0.11, 0.48, -0.26], RFr: [1.0, 0, 0], LF: [0.11, 0.6, -0.12], LFr: [0.9, 0, 0], grip: [0, 0.15, 0.1], toe: [0.3, 0.3] }); }],
    },
  },
  {
    id: 'king',
    upm: 92,
    make: async () => King.make(),
    run: (q) => heavy(q, { lean: 0.02, RH: [-0.42, 0.92, 0.0], blade: [-0.34, -0.46, 0.8] }),
    wind: { ...OVERHEAD, blade: [0.1, 0.86, -0.5] },
    hit: () => ({ ...CHOP, blade: [0.05, -0.28, 0.96] }),
    extra: {
      dash: [6, (q) => ({ ...run(q, 0.95), chest: [0.5, 0.35, 0], head: [-0.3, -0.1, 0], RH: [-0.1, 1.12, 0.52], blade: [0.06, -0.02, 1], edge: [0, -1, 0], elR: [-1, 0.1, 0], LH: [0.42, 0.98, -0.3], elL: [0.9, 0.2, -0.5], grip: [0, 0.05, 0.6] })],
      cast: [6, (q) => { const b = Math.sin(q * Math.PI * 2); return pose({ hip: [0, 0.94 + 0.006 * b, 0], hipR: [0, -0.1, 0], chest: [-0.12, 0.05, 0], head: [-0.2, 0, 0], RH: [-0.24, 1.7 + 0.01 * b, 0.08], blade: [0.06, 1, 0.02], edge: [0, 0, 1], elR: [-1, 0, 0.1], LH: [0.5, 1.16 + 0.02 * b, 0.16], elL: [0.9, -0.4, -0.3], RF: [-0.17, 0.141, -0.1], RFr: [0, -0.4, 0], LF: [0.17, 0.141, 0.1], LFr: [0, 0.25, 0], grip: [0, 0.25, 0.1], toe: [0, 0] }); }],
    },
  },
];
export { KINDS };

/** Kizil Kral: ayni zirhin kara ve altin ikizi; kor gozlu solgun yuz, dikenli tac, kizil pelerin. */
export class King extends Fiend {
  private male!: VRM;
  private hair!: VRM;
  private readonly cape = new Cape(1.18);
  private first = true;
  readonly sword = new Ula();
  static async make(): Promise<King> {
    const f = new King();
    await f.init({ color: 0x1c0a14, dark: [0.05, 0.02, 0.04], crack: [1.7, 0.4, 0.05], cells: 7, bulk: 0.026 });
    const load = async (n: string): Promise<VRM> => {
      const l = new GLTFLoader();
      l.register((p) => new VRMLoaderPlugin(p));
      const g = await l.loadAsync('/models/' + n);
      VRMUtils.rotateVRM0(g.userData.vrm);
      return g.userData.vrm;
    };
    [f.male, f.hair] = await Promise.all([load('Sakurada_Fumiriya.vrm'), load('Sendagaya_Shino.vrm')]);
    f.dress();
    f.size({ all: 1.0, head: 1.0, arms: 1.3, hands: 1.32, legs: 1.1, feet: 1.12, torso: 1.4, neck: 1.2 });
    return f;
  }
  private dress(): void {
    const black = toon({ color: 0xd0c4d0, metal: [[0.05, 0.03, 0.07], [0.15, 0.1, 0.17], [0.32, 0.22, 0.32], [0.95, 0.62, 0.55]], rim: 0.75, side: THREE.DoubleSide, line: 1.9, ink: [0.02, 0.01, 0.03] });
    const gold = toon({ metal: DARKGOLD, rim: 0.2, side: THREE.DoubleSide, line: 1.2, ink: [0.1, 0.03, 0.02] });
    const ruby = toon({ color: 0xff3a24, emi: [0.9, 0.14, 0.04], rim: 0.3, line: 0, side: THREE.DoubleSide });
    this.S = forge(
      this.body,
      this.body[0].parent!,
      (S) => {
        S.steel = black;
        S.gold = gold;
        S.gem = ruby;
      },
      false,
    );
    const DARK: N3[] = [[0.05, 0.03, 0.07], [0.15, 0.1, 0.17], [0.32, 0.22, 0.32], [0.95, 0.62, 0.55]];
    spaulder(this, 0.138, true, DARK);
    boots(this, black, gold);
    this.rags(0x4a0e1a, 13, 0.74, 4);
    mantle(this, [0.1, 0.03, 0.06], [0.52, 0.2, 0.22], { w: 0.2, d: 0.125, y: 0.075, len: 0.1, rows: 5 });
    // Uyluklar bastan basa plaka
    for (const [side, s] of [['L', -1], ['R', 1]] as const) {
      const leg = new Set(['UpperLeg', 'LowerLeg'].map((n) => this.S.boneId(`${J}${side}_${n}`)));
      this.S.plate(
        this.S.cut((p) => Math.min(0.9 - p.y, p.y - 0.62, s * p.x + 0.004) * 0.5, 4, (v) => s * v.p.x > -0.02 && [...v.w].some(([k, x]) => leg.has(k) && x > 0.15)),
        (p) => 0.02 + 0.012 * Math.max(0, (p.y - 0.62) / 0.28),
        0.005,
        black,
      );
    }
    const tex = (m: any): THREE.Texture | null => {
      const t = m?.map ?? m?.uniforms?.map?.value ?? null;
      if (t) t.colorSpace = THREE.NoColorSpace;
      return t;
    };
    const take = (v: VRM, hair: boolean): void => {
      const l: any[] = [];
      v.scene.traverse((o: any) => o.isMesh && l.push(o));
      for (const o of l) {
        const m = Array.isArray(o.material) ? o.material[0] : o.material;
        const n: string = m.name;
        o.frustumCulled = false;
        keep(o.geometry);
        const isHair = /HAIR/.test(n);
        if (/Outline/i.test(n) || (hair ? !isHair || /HAIR_02/.test(n) : /Body|Tops|Bottoms|Shoes|Accessory|Onepiece|EyeExtra/.test(n))) {
          o.visible = false;
          continue;
        }
        const map = tex(m);
        if (isHair) {
          const c = center(o);
          if (hair && !/HairBack/.test(n) && c.z < -0.045 && c.y > 1.447) {
            o.visible = false;
            continue;
          }
          o.material = toon({ map, color: 0x5a1822, s1: [0.5, 0.42, 0.52], s2: [0.26, 0.2, 0.3], t1: 0.58, t2: 0.36, soft: 0.03, rim: 1, cut: 0.5, side: THREE.DoubleSide, hair: { spec: m.emissiveMap ?? new THREE.Texture(), color: [0.5, 0.14, 0.1] }, ink: [0.04, 0.01, 0.03], line: 1.5 });
          (o.material as THREE.ShaderMaterial).uniforms.uTip.value.set(0.35, 0.2, 0.26);
          outline(o);
        } else if (/Face_00_SKIN/.test(n)) {
          o.material = toon({ map, color: 0xd8c2c8, s1: [0.66, 0.5, 0.6], s2: [0.4, 0.28, 0.42], t1: 0.52, t2: 0.26, soft: 0.012, rim: 0.8, ink: [0.1, 0.03, 0.06], line: 1.4 });
          outline(o);
        } else if (/Iris/.test(n)) o.material = toon({ map: this.ember(map!), t1: -1, t2: -2, rim: 0, recv: 0, cut: 0.4, emi: [0.8, 0.3, 0.1] });
        else if (/EyeWhite/.test(n)) o.material = toon({ map, color: 0xb89aa0, t1: -1, t2: -2, rim: 0 });
        else if (/Highlight/.test(n)) {
          o.material = toon({ map, t1: -1, t2: -2, rim: 0, recv: 0, blend: true, emi: [0.3, 0.2, 0.1] });
          o.renderOrder = 6;
        } else if (/Eyeline|Eyelash|Brow/.test(n)) {
          o.material = toon({ map, color: 0x1a060e, t1: -1, t2: -2, rim: 0, recv: 0, blend: true });
          o.renderOrder = 5;
        } else o.material = toon({ map, color: 0xb09098, s1: [0.7, 0.5, 0.6], rim: 0 });
      }
      this.root.add(v.scene);
    };
    take(this.male, false);
    take(this.hair, true);
    // Dikenli tac
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const l = i === 0 ? 0.15 : i % 2 ? 0.06 : 0.095;
      const x = Math.sin(a) * 0.112;
      const z = -Math.cos(a) * 0.122 + 0.004;
      this.horn([[x, 0.135 + 0.02 * Math.cos(a), z], [x * 1.14, 0.135 + l * 0.5, z * 1.12], [x * 1.2, 0.14 + l, z * 1.16]], 0.019, 'C_Head', [0.5, 0.26, 0.08], [0.14, 0.04, 0.06], 0, 0);
    }
    const band = new THREE.TorusGeometry(0.116, 0.0125, 8, 40);
    band.rotateX(Math.PI / 2 - 0.16);
    band.scale(1, 1.4, 1.08);
    band.translate(0, 0.138, 0.004);
    this.add(band, gold, 'C_Head');
    const g = new THREE.OctahedronGeometry(0.022, 0).toNonIndexed();
    g.scale(0.8, 1.3, 0.6);
    g.translate(0, 0.152, -0.132);
    this.add(g, ruby, 'C_Head');
    // Pelerin kizil
    const cm = this.cape.mesh.material as THREE.ShaderMaterial;
    cm.uniforms.uColor.value.set(1, 1, 1);
    cm.uniforms.map.value = crimson(cm.uniforms.map.value);
    cm.uniforms.uS1.value.set(0.5, 0.36, 0.5);
    cm.uniforms.uS2.value.set(0.26, 0.16, 0.28);
    this.cape.attach(this.root);
    // Kilic: kor rünlü
    const b = this.sword.blade;
    b.uniforms.uM0.value.set(0.08, 0.05, 0.1);
    b.uniforms.uM1.value.set(0.22, 0.14, 0.22);
    b.uniforms.uM2.value.set(0.46, 0.32, 0.42);
    b.uniforms.uM3.value.set(1, 0.7, 0.6);
    b.uniforms.uEmiMap.value = hueRed(b.uniforms.uEmiMap.value);
    b.uniforms.map.value = crimson(b.uniforms.map.value, 0.5);
    this.sword.root.scale.setScalar(1.22);
    this.sword.root.position.set(0.078, -0.03, 0);
    this.raw('R_Hand').add(this.sword.root);
  }
  private ember(t: THREE.Texture): THREE.Texture {
    return paint(t, (r, g, b) => {
      const l = (r + g + b) / 765;
      return [Math.min(255, 90 + l * 420), Math.min(255, l * l * 420), l * l * 120];
    });
  }
  override pose(p: Pose, t: number, x = 0, z = 0, yaw = 0, y = 0): void {
    super.pose(p, t, x, z, yaw, y);
    const h = this.raw('C_Head');
    h.updateWorldMatrix(true, false);
    const inv = this.root.matrixWorld.clone().invert();
    const put = (v: VRM, y: number, dz: number, k: number): void => {
      // Kafa kemigi ayni yere ve ayni donuse gelecek sekilde butun govdeyi tasi
      const m = inv.clone().multiply(h.matrixWorld);
      const q = new THREE.Quaternion();
      const s = V();
      const o = V();
      m.decompose(o, q, s);
      v.scene.quaternion.copy(q);
      v.scene.scale.setScalar(k * s.x);
      v.scene.position.copy(o).sub(V(0, y, dz).multiplyScalar(k * s.x).applyQuaternion(q));
      v.scene.updateMatrixWorld(true);
    };
    put(this.male, 1.684, -0.009, 0.98);
    put(this.hair, 1.417, 0.007, 1.03);
    if (this.first) {
      this.first = false;
      for (let i = 0; i < 60; i++) this.hair.springBoneManager?.update(1 / 60);
    }
    this.hair.springBoneManager?.update(1 / 60);
    this.root.updateMatrixWorld(true);
    this.capeStep(1 / 60);
  }
  readonly wind = V(0, 0, 0);
  /** Pelerini `n` adim yurut (kare arasi gecis yoksa oturmasi icin). */
  capeStep(dt: number, n = 1): void {
    const at = (b: string, x = 0, y = 0, z = 0): THREE.Vector3 => this.raw(b).localToWorld(V(x, y, z));
    const back = V(0, 0, 1).transformDirection(this.raw('C_UpperChest').matrixWorld);
    this.cape.wind.copy(this.wind);
    const c = (a: string, b: string, r: number): { a: THREE.Vector3; b: THREE.Vector3; r: number } => ({ a: at(a), b: at(b), r });
    const balls = [c('C_Hips', 'C_Spine', 0.18), c('C_Chest', 'C_UpperChest', 0.17), c('L_UpperLeg', 'L_LowerLeg', 0.12), c('R_UpperLeg', 'R_LowerLeg', 0.12), c('L_LowerLeg', 'L_Foot', 0.09), c('R_LowerLeg', 'R_Foot', 0.09)];
    for (let i = 0; i < n; i++)
      this.cape.step(dt, (u) => at('C_UpperChest', u * 0.35, 0.084 - 0.05 * u * u, 0.105 - 0.12 * u * u), back, balls);
  }
  settle(): void {
    this.cape.reset();
    this.capeStep(1 / 60, 50);
  }
  /** Donguyu birkac tur calistirir: kare alinirken pelerin yerlesmis olur. */
  warm(f: (u: number) => Pose, sec: number, yaw: number): void {
    this.cape.reset();
    for (let i = 0; i < Math.round(sec * 60); i++) this.pose(f((((i / 60 - sec) / CYCLE) % 1) + 1), 0, 0, 0, yaw);
  }
}

/** Dusen savasci: kara zirhli, yirtik pelerinli, catlaklarindan kor sizan golge sovalye. */
export class Fallen extends Fiend {
  private readonly cape = new Cape(1.22);
  readonly wind = V(0, 0, 0);
  static async make(): Promise<Fallen> {
    const f = new Fallen();
    await f.init({ color: 0x1a1424, dark: [0.03, 0.02, 0.06], crack: [1.9, 0.55, 0.08], cells: 8, bulk: 0.03 });
    f.size({ all: 1.08, head: 1.08, arms: 1.28, hands: 1.5, legs: 1.06, feet: 1.12, torso: 1.36, neck: 1.1 });
    const dark: N3[] = [[0.03, 0.03, 0.07], [0.1, 0.1, 0.19], [0.24, 0.25, 0.4], [0.7, 0.74, 0.98]];
    const iron = toon({ color: 0xb4b4c8, metal: dark, rim: 0.7, side: THREE.DoubleSide, line: 2, ink: INK });
    const gold = toon({ metal: DARKGOLD, rim: 0.2, side: THREE.DoubleSide, line: 1.2, ink: INK });
    helm(f, 1.1, dark);
    const plate = cuirass(f, dark);
    spaulder(f, 0.142, true, dark);
    bracers(f, iron, gold, 0.026);
    boots(f, iron, gold, 1.04);
    f.claws(0.085, 0.0155, [0.12, 0.08, 0.12], [0.85, 0.72, 0.66]);
    f.rags(0x2a1220, 13, 0.8, 6);
    mantle(f, [0.05, 0.04, 0.09], [0.26, 0.2, 0.34], { w: 0.19, d: 0.12, y: 0.06, len: 0.085, rows: 4, gap: 0.7 });
    // Yurekten yayilan kor catlaklar
    cracks(f, plate, [[0.035, 1.27, 0.9, 7, 0.0068], [0.035, 1.27, -1.2, 8, 0.0075], [0.03, 1.265, 3.3, 7, 0.0062], [0.04, 1.268, 2.2, 4, 0.0055], [0.045, 1.262, -0.2, 5, 0.0055]], [2.1, 0.72, 0.12]);
    const cm = f.cape.mesh.material as THREE.ShaderMaterial;
    cm.uniforms.uColor.value.set(0.62, 0.42, 0.52);
    cm.uniforms.map.value = crimson(cm.uniforms.map.value, 0.55);
    cm.uniforms.uS1.value.set(0.5, 0.4, 0.55);
    cm.uniforms.uS2.value.set(0.24, 0.17, 0.3);
    f.cape.attach(f.root);
    return f;
  }
  override pose(p: Pose, t: number, x = 0, z = 0, yaw = 0, y = 0): void {
    super.pose(p, t, x, z, yaw, y);
    this.capeStep(1 / 60);
  }
  capeStep(dt: number, n = 1): void {
    const at = (b: string, x = 0, y = 0, z = 0): THREE.Vector3 => this.raw(b).localToWorld(V(x, y, z));
    const back = V(0, 0, 1).transformDirection(this.raw('C_UpperChest').matrixWorld);
    this.cape.wind.copy(this.wind);
    const c = (a: string, b: string, r: number): { a: THREE.Vector3; b: THREE.Vector3; r: number } => ({ a: at(a), b: at(b), r });
    const balls = [c('C_Hips', 'C_Spine', 0.2), c('C_Chest', 'C_UpperChest', 0.2), c('L_UpperLeg', 'L_LowerLeg', 0.13), c('R_UpperLeg', 'R_LowerLeg', 0.13)];
    for (let i = 0; i < n; i++) this.cape.step(dt, (u) => at('C_UpperChest', u * 0.42, 0.09 - 0.05 * u * u, 0.12 - 0.12 * u * u), back, balls);
  }
  settle(): void {
    this.cape.reset();
    this.capeStep(1 / 60, 50);
  }
}

function center(o: any): THREE.Vector3 {
  const g = o.geometry as THREE.BufferGeometry;
  const ix = g.index!;
  const p = g.getAttribute('position');
  const c = V();
  for (let i = 0; i < ix.count; i++) c.add(V(p.getX(ix.getX(i)), p.getY(ix.getX(i)), p.getZ(ix.getX(i))));
  return c.multiplyScalar(1 / ix.count);
}
function paint(t: THREE.Texture, f: (r: number, g: number, b: number) => number[]): THREE.Texture {
  const im = t.image as HTMLImageElement;
  const c = document.createElement('canvas');
  c.width = im.width;
  c.height = im.height;
  const x = c.getContext('2d')!;
  x.drawImage(im, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < d.data.length; i += 4) {
    const q = f(d.data[i], d.data[i + 1], d.data[i + 2]);
    d.data[i] = q[0];
    d.data[i + 1] = q[1];
    d.data[i + 2] = q[2];
  }
  x.putImageData(d, 0, 0);
  const o = new THREE.CanvasTexture(c);
  o.flipY = t.flipY;
  o.wrapS = t.wrapS;
  o.wrapT = t.wrapT;
  o.colorSpace = THREE.NoColorSpace;
  return o;
}
/** Mavi tonlari kizila cevirir. */
const crimson = (t: THREE.Texture, k = 1): THREE.Texture => paint(t, (r, g, b) => (b > r ? [b * 0.95 * k + 20, r * 0.35 + g * 0.1, r * 0.4 + g * 0.16] : [r, g * 0.9, b * 0.8]));
const hueRed = (t: THREE.Texture): THREE.Texture => paint(t, (r, g, b) => [b, r * 0.75 + g * 0.3, r * 0.6]);

KINDS.push({
  id: 'bat',
  upm: 70,
  views: [0.3, 0.95, 2.4],
  make: async () => new Bat().init(),
  run: () => pose({}),
});
