import * as THREE from 'three';
import { bead, Beast, both, hornGeo, HORN, keep, mask, path, rock, V, type Limb, type N3 } from './beast';
import { outline, toon } from './toon';

const TAU = Math.PI * 2;
const sin = Math.sin;
const cos = Math.cos;
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const cl = (k: number): number => Math.max(0, Math.min(1, k));
const io = (k: number): number => ((k = cl(k)), k * k * (3 - 2 * k));
const out = (k: number): number => 1 - (1 - cl(k)) ** 2.4;
const inn = (k: number): number => cl(k) ** 2.2;

export interface BeastKind {
  id: string;
  upm: number;
  make: () => Promise<Beast>;
  views?: number[];
  /** Hareketler: [kare sayisi, dongu mu] */
  clips: Record<string, [number, boolean]>;
}

/** Yalim: dilim dilim, ucu sivri, evreyle salinan alev demeti. */
function flames(b: Beast, bone: string, at: number[][], o: { h: number; w: number; dir?: N3; hot?: N3; mid?: N3; tip?: N3; seed?: number; speed?: number }): void {
  const hot = o.hot ?? [1.6, 1.25, 0.5];
  const mid = o.mid ?? [1.5, 0.5, 0.08];
  const tip = o.tip ?? [0.75, 0.08, 0.06];
  const m = toon({ vcol: true, s1: [1, 1, 1], s2: [1, 1, 1], rim: 0, line: 1.3, side: THREE.DoubleSide, ink: [0.35, 0.03, 0.03] });
  const R = 7;
  const S = 6;
  at.forEach((p, i) => {
    const k = 0.75 + 0.5 * (((i * 7919 + (o.seed ?? 1) * 31) % 17) / 17);
    const g = new THREE.BufferGeometry();
    const n = (R + 1) * S;
    const P = new Float32Array(n * 3);
    const C = new Float32Array(n * 3);
    const I: number[] = [];
    for (let r = 0; r <= R; r++) {
      const v = r / R;
      const c = v < 0.45 ? hot.map((h, q) => mix(h, mid[q], v / 0.45)) : mid.map((h, q) => mix(h, tip[q], (v - 0.45) / 0.55));
      for (let s = 0; s < S; s++) C.set(c, (r * S + s) * 3);
      if (r < R) for (let s = 0; s < S; s++) {
        const [a, d] = [r * S + s, r * S + ((s + 1) % S)];
        I.push(a, d, a + S, d, d + S, a + S);
      }
    }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3).fill(0.577), 3));
    g.setAttribute('color', new THREE.BufferAttribute(C, 3));
    g.setIndex(I);
    const d = V(...(o.dir ?? [0, 1, -0.5])).normalize();
    const side = V(0, 0, 1).cross(d).lengthSq() > 0.01 ? V(0, 0, 1).cross(d).normalize() : V(1, 0, 0);
    const fw = d.clone().cross(side);
    const rest = b.rest.get(bone)!.a;
    const mesh = new THREE.Mesh(keep(g), m);
    mesh.frustumCulled = false;
    b.bones.get(bone)!.add(mesh);
    outline(mesh);
    const sp = o.speed ?? 2;
    b.live.push((u) => {
      const f = TAU * (u * sp + i * 0.37);
      const L = o.h * k * (1 + 0.24 * sin(f));
      const pos = g.getAttribute('position') as THREE.BufferAttribute;
      const c = V();
      for (let r = 0; r <= R; r++) {
        const v = r / R;
        const w = o.w * k * Math.sin(Math.PI * Math.min(1, 0.22 + v * 0.8)) * (1 - v * 0.55) * (r === R ? 0 : 1);
        c.set(p[0] - rest[0], p[1] - rest[1], p[2] - rest[2])
          .addScaledVector(d, L * v)
          .addScaledVector(side, 0.32 * L * v * v * sin(f - v * 3.2))
          .addScaledVector(fw, 0.18 * L * v * v * cos(f * 1 - v * 2.4 + i));
        for (let s = 0; s < S; s++) {
          const a = (s / S) * TAU;
          pos.setXYZ(r * S + s, c.x + (side.x * cos(a) + fw.x * sin(a)) * w, c.y + (side.y * cos(a) + fw.y * sin(a)) * w, c.z + (side.z * cos(a) + fw.z * sin(a)) * w);
        }
      }
      pos.needsUpdate = true;
      g.computeVertexNormals();
    });
  });
}

const demon = (color: number, dark: N3, crack: N3, size: number, o: { rim?: number; vcol?: boolean; line?: number } = {}): THREE.ShaderMaterial =>
  toon({ color, demon: { crack, dark, size }, vcol: o.vcol, s1: [0.55, 0.45, 0.62], s2: [0.3, 0.22, 0.4], t1: 0.56, t2: 0.34, rim: o.rim ?? 1, line: o.line ?? 1.8, ink: [0.05, 0.02, 0.05], side: THREE.DoubleSide });

// ---------- Kurt ----------
/** Boyun ve kafa: `t` boyun dibinin yeri, `y` yana acisi. */
function headLimbs(tag: string, base: N3, yaw: number, k = 1): Limb[] {
  const q = (x: number, y: number, z: number): N3 => [base[0] + (x * cos(yaw) + z * sin(yaw)) * k, base[1] + y * k, base[2] + (z * cos(yaw) - x * sin(yaw)) * k];
  return [
    { n: 'neck' + tag, up: 'chest', a: q(0, 0, 0), b: q(0, 0.2, 0.26), r0: 0.15 * k, r1: 0.105 * k },
    { n: 'head' + tag, up: 'neck' + tag, a: q(0, 0.21, 0.28), b: q(0, 0.2, 0.42), r0: 0.115 * k, r1: 0.085 * k },
    { n: 'snout' + tag, on: 'head' + tag, a: q(0, 0.17, 0.42), b: q(0, 0.13, 0.62), r0: 0.066 * k, r1: 0.044 * k },
    { n: 'brow' + tag, on: 'head' + tag, a: q(-0.05, 0.265, 0.4), b: q(0.05, 0.265, 0.4), r0: 0.04 * k, r1: 0.04 * k },
    { n: 'jaw' + tag, up: 'head' + tag, a: q(0, 0.12, 0.36), b: q(0, 0.055, 0.57), r0: 0.052 * k, r1: 0.03 * k },
  ];
}
function wolf(o: { heads: number; color: number; dark: N3; crack: N3; eye: N3; bulk: number; fire: boolean }): Beast {
  const b = new Beast();
  const W = 0.14 + 0.03 * o.bulk;
  const B = 1 + 0.22 * o.bulk;
  const L: Limb[] = [
    { n: 'hips', a: [0, 0.76, -0.4], b: [0, 0.8, -0.12], r0: 0.15 * B, r1: 0.135 * B },
    { n: 'chest', up: 'hips', a: [0, 0.8, -0.12], b: [0, 0.8, 0.32], r0: 0.14 * B, r1: 0.2 * B },
    { n: 'keel', on: 'chest', a: [0, 0.68, 0.1], b: [0, 0.68, 0.32], r0: 0.12 * B, r1: 0.14 * B },
    { n: 'hump', on: 'chest', a: [-0.07, 0.94, 0.22], b: [0.07, 0.94, 0.22], r0: 0.09 * B, r1: 0.09 * B },
    { n: 'tail', up: 'hips', a: [0, 0.84, -0.5], b: [0, 0.8, -0.84], r0: 0.055, r1: 0.06 },
    { n: 'tail2', up: 'tail', a: [0, 0.8, -0.84], b: [0, 0.96, -1.18], r0: 0.055, r1: 0.012 },
  ];
  for (const [t, s] of [['L', -1], ['R', 1]] as const) {
    L.push(
      { n: 'arm' + t, up: 'chest', a: [s * W, 0.76, 0.26], b: [s * (W + 0.03), 0.47, 0.16], r0: 0.1 * B, r1: 0.058 * B },
      { n: 'fore' + t, up: 'arm' + t, a: [s * (W + 0.03), 0.47, 0.16], b: [s * (W + 0.03), 0.17, 0.24], r0: 0.055 * B, r1: 0.036 * B },
      { n: 'paw' + t, up: 'fore' + t, a: [s * (W + 0.03), 0.17, 0.24], b: [s * (W + 0.035), 0.05, 0.34], r0: 0.04 * B, r1: 0.052 * B },
      { n: 'thigh' + t, up: 'hips', a: [s * W * 0.9, 0.76, -0.38], b: [s * (W + 0.03), 0.5, -0.24], r0: 0.13 * B, r1: 0.07 * B },
      { n: 'shank' + t, up: 'thigh' + t, a: [s * (W + 0.03), 0.5, -0.24], b: [s * (W + 0.02), 0.25, -0.5], r0: 0.06 * B, r1: 0.034 * B },
      { n: 'foot' + t, up: 'shank' + t, a: [s * (W + 0.02), 0.25, -0.5], b: [s * (W + 0.03), 0.05, -0.38], r0: 0.036 * B, r1: 0.05 * B },
    );
  }
  const heads: [string, N3, number, number][] = o.heads === 1 ? [['', [0, 0.88, 0.38], 0, 1]] : [['', [0, 0.95, 0.42], 0, 1.22], ['1', [-0.2, 0.88, 0.34], -0.66, 1.08], ['2', [0.2, 0.88, 0.34], 0.66, 1.08]];
  for (const [t, at, yaw, k] of heads) L.push(...headLimbs(t, at, yaw, k));
  b.grow(L, demon(o.color, o.dark, o.crack, 7, { vcol: true }), {
    h: 0.024,
    k: 0.022,
    paint: (p, n) => {
      // Karin ve burun acik, sirt koyu
      const s = 0.82 + 0.5 * cl((0.86 - p.y) / 0.5) * (n === 'keel' ? 1 : 0.35);
      return /snout|jaw/.test(n) ? [1.15, 1.08, 1.1] : [s, s, s * 1.02];
    },
  });
  // Kafalar: goz, dis, kulak
  for (const [t, at, yaw, k] of heads) {
    const q = (x: number, y: number, z: number): N3 => [at[0] + (x * cos(yaw) + z * sin(yaw)) * k, at[1] + y * k, at[2] + (z * cos(yaw) - x * sin(yaw)) * k];
    for (const s of [-1, 1]) {
      const eye = new THREE.SphereGeometry(1, 12, 8);
      eye.scale(0.03 * k, 0.013 * k, 0.016 * k);
      eye.rotateZ(-s * 0.42);
      const c = q(s * 0.056, 0.242, 0.468);
      eye.rotateY(yaw + s * 0.5);
      eye.translate(c[0], c[1], c[2]);
      b.add(eye, toon({ color: 0x5a1408, emi: o.eye, rim: 0, line: 2.2, ink: [0.2, 0.0, 0.02] }), 'head' + t);
      b.horn([q(s * 0.07, 0.29, 0.3), q(s * 0.105, 0.38, 0.25), q(s * 0.1, 0.47, 0.17)], 0.036 * k, 'head' + t, [0.2, 0.12, 0.2], [0.12, 0.05, 0.1], 0, 0);
      if (o.heads > 1) b.horn([q(s * 0.05, 0.31, 0.35), q(s * 0.12, 0.42, 0.3), q(s * 0.13, 0.53, 0.36)], 0.028 * k, 'head' + t, [0.3, 0.12, 0.1], [1, 0.85, 0.65], 8, 0.14);
      for (let i = 0; i < 4; i++) {
        const z = 0.6 - i * 0.052;
        const w = 0.028 + i * 0.008;
        const l = i === 0 ? 0.075 : 0.036;
        b.horn([q(s * w, 0.115, z), q(s * w, 0.115 - l * 0.6, z + 0.004), q(s * w * 0.9, 0.115 - l, z)], 0.0105 * k, 'head' + t, [1, 0.95, 0.85], [1, 0.95, 0.85], 0, 0);
        b.horn([q(s * w * 0.9, 0.07 + i * 0.013, z - 0.03), q(s * w * 0.9, 0.105 + i * 0.013, z - 0.03), q(s * w * 0.9, 0.125 + i * 0.013, z - 0.028)], 0.009 * k, 'jaw' + t, [1, 0.95, 0.85], [1, 0.95, 0.85], 0, 0);
      }
    }
    const nose = new THREE.SphereGeometry(0.02 * k, 10, 8);
    const c = q(0, 0.15, 0.655);
    nose.translate(c[0], c[1], c[2]);
    b.add(nose, toon({ color: 0x120a14, rim: 0.4, line: 0 }), 'head' + t);
  }
  // Penceler
  for (const [t, s] of [['L', -1], ['R', 1]] as const)
    for (const [n, z] of [['paw', 0.36], ['foot', -0.36]] as const)
      for (let i = 0; i < 3; i++) {
        const x = s * (W + 0.035) + (i - 1) * 0.034 * B;
        b.horn([[x, 0.055, z], [x, 0.045, z + 0.05], [x, 0.012, z + 0.085]], 0.014 * B, n + t, [0.9, 0.85, 0.8], [1, 1, 1], 0, 0);
      }
  const spine: number[][] = [[0, 0.93, -0.42], [0, 0.96, -0.28], [0, 0.98, -0.12]];
  const mane: number[][] = [[0, 1.05, 0.12], [0, 1.08, 0.26], [-0.09, 1.02, 0.2], [0.09, 1.02, 0.2]];
  if (o.fire) {
    flames(b, 'hips', [...spine, [-0.06, 0.95, -0.2], [0.06, 0.95, -0.34]], { h: 0.34, w: 0.065, dir: [0, 0.8, -0.75], seed: 3 });
    flames(b, 'chest', [...mane, [-0.15, 1.0, 0.32], [0.15, 1.0, 0.32], [0, 1.1, 0.36], [-0.11, 1.05, 0.04], [0.11, 1.05, 0.04], [0, 1.04, -0.02]], { h: 0.52, w: 0.095, dir: [0, 1, -0.6], seed: 5 });
    flames(b, 'neck', [[0, 1.2, 0.58], [-0.06, 1.14, 0.5], [0.06, 1.14, 0.5]], { h: 0.36, w: 0.07, dir: [0, 1, -0.7], seed: 11 });
    flames(b, 'tail2', [[0, 0.9, -1.04], [0, 0.95, -1.14], [0, 0.85, -0.92]], { h: 0.36, w: 0.07, dir: [0, 0.75, -0.85], seed: 9 });
  } else {
    const spike = (p: number[], l: number, bone: string): void => void b.horn([p, [p[0] * 1.3, p[1] + l * 0.62, p[2] - l * 0.4], [p[0] * 1.5, p[1] + l * 0.8, p[2] - l * 0.95]], 0.044, bone, [0.16, 0.1, 0.24], [0.04, 0.02, 0.07], 0, 0);
    spine.forEach((p) => spike(p, 0.17, 'hips'));
    mane.forEach((p) => spike(p, 0.26, 'chest'));
    [[-0.1, 1.03, 0.36], [0.1, 1.03, 0.36], [0, 1.1, 0.38]].forEach((p) => spike(p, 0.24, 'neck'));
    spike([0, 0.93, -1.08], 0.16, 'tail2');
  }

  const foot = (p: number, c: number, A: number, H: number): { p: THREE.Vector3; k: number } => {
    p = ((p % 1) + 1) % 1;
    const S = 0.34;
    if (p < S) return { p: V(0, 0.05, c + A * (1 - (2 * p) / S)), k: 0 };
    const k = (p - S) / (1 - S);
    return { p: V(0, 0.05 + H * sin(Math.PI * k ** 0.8), c - A + 2 * A * io(k)), k: sin(Math.PI * k) };
  };
  const legs = (F: Record<'L' | 'R', [THREE.Vector3, number]>, H: Record<'L' | 'R', [THREE.Vector3, number]>): void => {
    for (const [t, s] of [['L', -1], ['R', 1]] as const) {
      const [fp, fk] = F[t];
      const x = s * (W + 0.03);
      b.ik('arm' + t, 'fore' + t, V(x, fp.y + 0.12 + 0.03 * fk, fp.z - 0.07 - 0.03 * fk), V(0, 0, -1));
      b.aim('paw' + t, V(0, -0.12 - 0.05 * fk, 0.1 - 0.2 * fk));
      const [hp, hk] = H[t];
      b.ik('thigh' + t, 'shank' + t, V(x, hp.y + 0.2, hp.z - 0.12 - 0.1 * hk), V(0, 0, 1));
      b.aim('foot' + t, V(0, -0.2, 0.12 - 0.12 * hk));
    }
  };
  const neck = (x: number, open: number, w: number): void => {
    for (const [t, , yaw] of heads) {
      const f = t === '' ? 0 : t === '1' ? 2.1 : 4.2;
      b.rot('neck' + t, x + 0.1 * sin(w + f) * (heads.length > 1 ? 1 : 0.4), (heads.length > 1 ? 0.12 : 0.05) * cos(w + f) - yaw * 0.12, 0);
      b.rot('head' + t, -x * 0.7 + 0.06 * sin(w + f + 1), 0, 0.05 * sin(w + f));
      b.rot('jaw' + t, 0.12 + open * (0.75 + 0.25 * sin(w * 2 + f)), 0, 0);
    }
  };
  const tail = (x: number, w: number): void => {
    b.rot('tail', x, 0.3 * sin(w), 0);
    b.rot('tail2', x * 0.6, 0.42 * sin(w - 1.1), 0);
  };
  b.act = (a, u) => {
    const w = u * TAU;
    if (a === 'run' || a === 'dash') {
      const fast = a === 'dash' ? 1 : heads.length > 1 ? 0.35 : 0.85;
      const pitch = 0.17 * fast * sin(w + 0.4);
      b.begin([0, 0.02 + 0.055 * fast * sin(w * 2 - 0.4) - 0.05 * fast, 0]);
      b.rot('hips', pitch + 0.12 * fast, 0, 0.03 * sin(w));
      b.rot('chest', -pitch * 1.5 - 0.1 * fast, 0, -0.03 * sin(w));
      const [A, H] = [0.24 + 0.14 * fast, 0.2 + 0.12 * fast];
      // Durt nala: arka ayaklar birlikte iter, on ayaklar birlikte karsilar; yavasken capraz adim
      const ph = fast > 0.5 ? { RF: 0, LF: 0.1, RH: 0.5, LH: 0.6 } : { RF: 0, LF: 0.5, RH: 0.55, LH: 0.05 };
      const f = (p: number, c: number): [THREE.Vector3, number] => {
        const q = foot(u + p, c, A, H);
        return [q.p, q.k];
      };
      legs({ L: f(ph.LF, 0.3), R: f(ph.RF, 0.3) }, { L: f(ph.LH, -0.36), R: f(ph.RH, -0.36) });
      neck(0.1 + pitch * 0.4, a === 'dash' ? 0.8 : 0.12, w);
      tail(-0.25 - 0.2 * fast, w);
      return;
    }
    const st = (z: number, y = 0): [THREE.Vector3, number] => [V(0, 0.05 + y, z), cl(y * 4)];
    if (a === 'wind') {
      // Yere yapisir, kuyrugu kalkar
      const k = out(u * 1.25);
      b.begin([0, -0.17 * k, -0.1 * k]);
      b.rot('hips', 0.02 * k, 0, 0);
      b.rot('chest', 0.2 * k, 0, 0);
      legs({ L: st(0.34 + 0.12 * k), R: st(0.26 + 0.12 * k) }, { L: st(-0.38 - 0.08 * k), R: st(-0.3 - 0.08 * k) });
      neck(0.25 * k, 0.35 * k, u * 3);
      tail(-0.75 * k, 1.2);
      return;
    }
    if (a === 'hit') {
      // Sicrayis: gerilir, isirir, on ayaklari ustune iner
      const up = sin(Math.PI * cl(u * 1.05));
      const bite = u < 0.55 ? out(u / 0.4) : 1 - inn((u - 0.55) / 0.2);
      b.begin([0, 0.2 * up - 0.06 * inn((u - 0.7) / 0.3), 0.05]);
      const p = mix(-0.42, 0.32, io(u));
      b.rot('hips', p, 0, 0);
      b.rot('chest', -0.12 - p * 0.3, 0, 0);
      const fz = mix(0.62, 0.42, u);
      legs({ L: st(fz, 0.34 * up), R: st(fz + 0.06, 0.38 * up) }, { L: st(-0.72 + 0.4 * io((u - 0.5) * 2), 0.24 * up), R: st(-0.66 + 0.4 * io((u - 0.5) * 2), 0.28 * up) });
      neck(-0.05, bite, 0.6);
      tail(-0.45, 0.8);
      return;
    }
    // cast: ayaklarini gomer, agizlarini acar
    b.begin([0, -0.05 + 0.012 * sin(w), -0.05]);
    b.rot('hips', -0.04, 0, 0);
    b.rot('chest', -0.1 + 0.02 * sin(w), 0, 0);
    legs({ L: st(0.42), R: st(0.34) }, { L: st(-0.44), R: st(-0.36) });
    neck(-0.12, 1, w);
    tail(-0.5, w);
  };
  return b;
}

export const BEASTS: BeastKind[] = [
  {
    id: 'hound',
    upm: 60,
    clips: { run: [14, true], wind: [5, false], hit: [7, false] },
    make: async () => wolf({ heads: 1, color: 0x2c2452, dark: [0.05, 0.03, 0.12], crack: [1.5, 0.25, 0.5], eye: [1.1, 0.5, 0.55], bulk: 0, fire: false }),
  },
  {
    id: 'cerberus',
    upm: 118,
    clips: { run: [14, true], wind: [6, false], hit: [6, false], dash: [8, true], cast: [8, true] },
    make: async () => wolf({ heads: 3, color: 0x4a1620, dark: [0.07, 0.02, 0.04], crack: [1.8, 0.6, 0.1], eye: [1.2, 0.95, 0.35], bulk: 1.5, fire: true }),
  },
];
void [both, hornGeo, HORN, keep, mask, path, rock, bead];

// ---------- Kaya dev ----------
const RUNE: N3 = [0.25, 1.35, 1.5];
/** Kaya yuzune kazinmis parlayan rün: birkac kalin cizgi. */
function carve(b: Beast | THREE.Object3D, at: THREE.Vector3, n: THREE.Vector3, size: number, kind: number, m: THREE.ShaderMaterial): THREE.Mesh {
  const L = [
    [[-0.4, -0.9], [-0.4, 0.9]], [[-0.4, 0.8], [0.5, 0.25]], [[0.5, 0.25], [-0.4, -0.2]], [[-0.4, -0.2], [0.55, -0.9]],
  ];
  const Q = [
    [[0, -0.95], [0, 0.95]], [[-0.6, 0.35], [0, 0.95]], [[0.6, 0.35], [0, 0.95]], [[-0.5, -0.5], [0.5, 0.1]],
  ];
  const Z = [
    [[-0.55, 0.8], [0.55, 0.8]], [[0.55, 0.8], [-0.55, -0.8]], [[-0.55, -0.8], [0.55, -0.8]], [[-0.3, 0], [0.4, 0]],
  ];
  const g = new THREE.BufferGeometry();
  const P: number[] = [];
  const x = Math.abs(n.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0).cross(n).normalize();
  const y = n.clone().cross(x);
  for (const [[a, c], [d, e]] of [L, Q, Z][kind % 3]) {
    const t = Math.hypot(d - a, e - c);
    const [ux, uy] = [(d - a) / t, (e - c) / t];
    const w = 0.13;
    const q = [[a - ux * w - uy * w, c - uy * w + ux * w], [a - ux * w + uy * w, c - uy * w - ux * w], [d + ux * w + uy * w, e + uy * w - ux * w], [d + ux * w - uy * w, e + uy * w + ux * w]].map(([i, j]) => at.clone().addScaledVector(x, i * size).addScaledVector(y, j * size).addScaledVector(n, 0.012));
    for (const i of [0, 1, 2, 0, 2, 3]) P.push(q[i].x, q[i].y, q[i].z);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.computeVertexNormals();
  const o = new THREE.Mesh(keep(g), m);
  o.frustumCulled = false;
  o.userData.noShadow = true;
  (b instanceof Beast ? b.body : b).add(o);
  return o;
}

/** Parca parca kaya beden: her parca kendi eklemine bagli, aralarinda rün isigi. */
function golem(): Beast {
  const b = new Beast();
  const stone = (c: number, k = 1): THREE.ShaderMaterial => toon({ color: c, s1: [0.62, 0.58, 0.76], s2: [0.36, 0.32, 0.52], t1: 0.55, t2: 0.33, rim: 0.55 * k, line: 2.1, ink: [0.05, 0.04, 0.09] });
  const A = stone(0x6d7490);
  const B = stone(0x4d5270);
  const C = stone(0x8b93ad);
  const moss = stone(0x3f7f6a, 0.5);
  const glow = toon({ color: 0x0a4a55, emi: RUNE, rim: 0, line: 0, side: THREE.DoubleSide });
  const parts: Record<string, THREE.Group> = {};
  const joint = (n: string, up: string | null, at: N3): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(...at);
    (up ? parts[up] : b.body).add(g);
    parts[n] = g;
    return g;
  };
  const put = (n: string, w: number, h: number, d: number, at: N3, m: THREE.ShaderMaterial, seed: number, r: N3 = [0, 0, 0], rough = 0.15): THREE.Mesh => {
    const g = rock(w, h, d, seed, rough);
    g.rotateX(r[0]);
    g.rotateY(r[1]);
    g.rotateZ(r[2]);
    g.translate(...at);
    const o = new THREE.Mesh(keep(g), m);
    o.frustumCulled = false;
    parts[n].add(o);
    outline(o);
    return o;
  };
  joint('hip', null, [0, 0.62, 0]);
  joint('torso', 'hip', [0, 0.1, 0]);
  joint('head', 'torso', [0, 0.82, 0.2]);
  for (const [t, s] of [['L', -1], ['R', 1]] as const) {
    joint('arm' + t, 'torso', [s * 0.56, 0.68, 0.02]);
    joint('fore' + t, 'arm' + t, [s * 0.1, -0.46, 0.04]);
    joint('leg' + t, 'hip', [s * 0.24, -0.06, 0]);
    joint('foot' + t, 'leg' + t, [0, -0.3, 0]);
  }
  put('hip', 0.56, 0.26, 0.42, [0, 0, 0], B, 3);
  put('torso', 0.62, 0.34, 0.46, [0, 0.16, 0.01], A, 5);
  put('torso', 1.0, 0.56, 0.62, [0, 0.55, 0], A, 8, [0.06, 0, 0], 0.13);
  put('torso', 0.5, 0.26, 0.5, [-0.26, 0.86, -0.1], B, 9, [0, 0.4, 0.12]);
  put('torso', 0.42, 0.3, 0.46, [0.28, 0.87, -0.12], C, 12, [0, -0.3, -0.16]);
  put('torso', 0.36, 0.1, 0.36, [0.3, 1.02, -0.12], moss, 13, [0, -0.3, -0.16], 0.22);
  put('torso', 0.3, 0.08, 0.3, [-0.28, 0.99, -0.1], moss, 14, [0, 0.4, 0.12], 0.22);
  // Gogus oyugu: cekirdek
  const pit = new THREE.CylinderGeometry(0.17, 0.2, 0.08, 8);
  pit.rotateX(Math.PI / 2);
  pit.translate(0, 0.52, 0.325);
  const pm = new THREE.Mesh(keep(pit), stone(0x2a2c40));
  parts.torso.add(pm);
  outline(pm);
  const core = new THREE.IcosahedronGeometry(0.12, 1);
  const cm = new THREE.Mesh(keep(core), toon({ color: 0x2ad8e8, emi: [0.3, 0.9, 1.0], rim: 0.4, line: 1.4, ink: [0.02, 0.2, 0.26] }));
  cm.position.set(0, 0.52, 0.37);
  parts.torso.add(cm);
  outline(cm);
  put('head', 0.34, 0.3, 0.32, [0, 0.1, 0.06], C, 21, [0.1, 0, 0], 0.12);
  put('head', 0.4, 0.1, 0.34, [0, 0.2, 0.08], B, 22, [0.16, 0, 0], 0.12);
  for (const s of [-1, 1]) {
    const e = new THREE.BoxGeometry(0.075, 0.034, 0.03);
    e.rotateZ(-s * 0.3);
    e.translate(s * 0.08, 0.1, 0.235);
    parts.head.add(new THREE.Mesh(keep(e), toon({ color: 0x9af4ff, emi: [0.6, 1.1, 1.2], rim: 0, line: 0 })));
    const h = hornGeo([[s * 0.15, 0.2, 0.04], [s * 0.27, 0.28, 0.02], [s * 0.3, 0.42, 0.06]], 0.055, [0.34, 0.36, 0.46], [0.75, 0.8, 0.9], 5, 0.1);
    const hm = new THREE.Mesh(keep(h), HORN());
    parts.head.add(hm);
    outline(hm);
  }
  for (const [t, s] of [['L', -1], ['R', 1]] as const) {
    put('arm' + t, 0.42, 0.42, 0.44, [s * 0.05, 0.02, 0], s > 0 ? C : A, 31 + s, [0, 0, s * 0.2], 0.17);
    put('arm' + t, 0.3, 0.12, 0.34, [s * 0.05, 0.22, 0], moss, 33 + s, [0, 0, s * 0.2], 0.24);
    put('arm' + t, 0.24, 0.3, 0.24, [s * 0.08, -0.28, 0.02], B, 35 + s);
    put('fore' + t, 0.4, 0.5, 0.42, [s * 0.02, -0.2, 0.04], A, 41 + s, [0.1, 0, 0], 0.13);
    put('fore' + t, 0.44, 0.26, 0.46, [s * 0.02, -0.46, 0.06], C, 43 + s, [0.05, 0, 0], 0.14);
    for (let i = 0; i < 3; i++) put('fore' + t, 0.12, 0.17, 0.16, [s * 0.02 + (i - 1) * 0.135, -0.6, 0.17], B, 47 + s + i, [0.3, 0, 0], 0.12);
    carve(parts['fore' + t], V(s * 0.23, -0.18, 0.06), V(s, 0, 0.12).normalize(), 0.1, 0, glow);
    carve(parts['fore' + t], V(s * 0.02, -0.2, 0.262), V(0, 0.08, 1).normalize(), 0.085, 1, glow);
    put('leg' + t, 0.3, 0.32, 0.34, [0, -0.12, 0], B, 53 + s);
    put('foot' + t, 0.36, 0.24, 0.44, [0, -0.1, 0.05], A, 57 + s, [0, s * 0.12, 0], 0.13);
  }
  carve(parts.torso, V(-0.33, 0.6, 0.322), V(-0.1, 0.06, 1).normalize(), 0.1, 2, glow);
  carve(parts.torso, V(0.33, 0.6, 0.322), V(0.1, 0.06, 1).normalize(), 0.1, 1, glow);
  carve(parts.torso, V(0, 0.62, -0.325), V(0, 0.06, -1).normalize(), 0.15, 1, glow);
  const set = (n: string, x: number, y = 0, z = 0): void => void parts[n].rotation.set(x, y, z, 'YXZ');
  const base = new Map(Object.entries(parts).map(([n, g]) => [n, g.position.clone()]));
  b.act = (a, u) => {
    const w = u * TAU;
    for (const [n, g] of Object.entries(parts)) {
      g.position.copy(base.get(n)!);
      g.scale.setScalar(1);
      g.rotation.set(0, 0, 0);
    }
    b.body.position.set(0, 0, 0);
    b.body.rotation.set(0, 0, 0);
    let beat = 1 + 0.05 * sin(w);
    if (a === 'run') {
      const c = cos(w);
      const drop = Math.abs(sin(w));
      b.body.position.y = 0.03 * drop;
      set('hip', 0.02, 0.16 * c, 0.07 * sin(w));
      set('torso', 0.12, -0.34 * c, -0.09 * sin(w));
      set('head', -0.05, 0.16 * c, 0);
      for (const [t, s] of [['L', -1], ['R', 1]] as const) {
        const p = s * c;
        const lift = Math.max(0, -s * sin(w));
        set('leg' + t, -0.42 * p - 0.12 * lift, 0, 0);
        set('foot' + t, 0.42 * p + 0.3 * lift, 0, 0);
        parts['leg' + t].position.y += 0.1 * lift;
        set('arm' + t, 0.38 * p, 0, s * (0.16 + 0.04 * drop));
        set('fore' + t, -0.28 - 0.18 * Math.max(0, -p), 0, -s * 0.1);
      }
    } else if (a === 'wind') {
      const k = out(u * 1.2);
      b.body.position.y = 0.05 * k;
      set('torso', -0.26 * k, 0, 0);
      set('head', -0.2 * k, 0, 0);
      for (const [t, s] of [['L', -1], ['R', 1]] as const) {
        set('arm' + t, -2.75 * k, 0, s * (0.16 - 0.1 * k));
        set('fore' + t, -0.35 * k - 0.1, 0, -s * 0.2 * k);
        set('leg' + t, 0.08 * s * k, 0, s * 0.12 * k);
      }
      beat = 1 + 0.2 * k;
    } else if (a === 'hit') {
      const k = u < 0.3 ? inn(u / 0.3) : 1;
      const r = u < 0.6 ? 0 : io((u - 0.6) / 0.4);
      b.body.position.y = -0.15 * k * (1 - r);
      set('torso', mix(-0.26, 0.62, k) * (1 - 0.4 * r), 0, 0);
      set('head', -0.4 * k, 0, 0);
      for (const [t, s] of [['L', -1], ['R', 1]] as const) {
        set('arm' + t, mix(-2.75, -0.95, k) * (1 - 0.2 * r), 0, s * 0.1);
        set('fore' + t, -0.2, 0, -s * 0.15);
        set('leg' + t, -0.3 * k * (1 - r), 0, s * 0.16);
        set('foot' + t, 0.3 * k * (1 - r), 0, 0);
      }
      beat = 1.2;
    } else if (a === 'dash') {
      // Kendini topaklayip yuvarlanir
      b.body.position.y = 0.05;
      const pivot = V(0, 0.62, 0);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(w, 0, 0));
      b.body.quaternion.copy(q);
      b.body.position.add(pivot.clone().sub(pivot.clone().applyQuaternion(q)));
      set('torso', 0.7, 0, 0);
      parts.torso.position.y -= 0.16;
      set('head', 0.5, 0, 0);
      parts.head.position.set(0, 0.6, 0.18);
      for (const [t, s] of [['L', -1], ['R', 1]] as const) {
        parts['arm' + t].position.x = s * 0.42;
        set('arm' + t, -0.9, 0, -s * 0.25);
        set('fore' + t, -1.5, 0, -s * 0.5);
        set('leg' + t, -1.5, 0, s * 0.1);
        set('foot' + t, 0.7, 0, 0);
      }
    } else {
      // cast: kollari acar, cekirdek parlar
      const s1 = sin(w);
      set('torso', -0.2 + 0.02 * s1, 0, 0);
      set('head', -0.28, 0, 0);
      for (const [t, s] of [['L', -1], ['R', 1]] as const) {
        set('arm' + t, -0.35, s * 0.3, s * (1.05 + 0.05 * s1));
        set('fore' + t, -0.5, 0, s * 0.35);
        set('leg' + t, 0, 0, s * 0.14);
        parts['fore' + t].position.y += 0.03 * s1;
      }
      beat = 1.2 + 0.08 * s1;
    }
    cm.scale.setScalar(beat);
    cm.rotation.y = w;
  };
  b.wp.clear();
  return b;
}

BEASTS.push({
  id: 'golem',
  upm: 108,
  clips: { run: [14, true], wind: [6, false], hit: [6, false], dash: [8, true], cast: [6, true] },
  make: async () => golem(),
});

// ---------- Yumurta Ana ----------
import { Fiend } from './fiend';
import { cuirass, spaulder } from './horde';
import { pose } from './rig';
const BLOOD: N3[] = [[0.1, 0.02, 0.05], [0.32, 0.06, 0.12], [0.66, 0.18, 0.24], [1.1, 0.72, 0.6]];
async function arachne(): Promise<Beast> {
  const b = new Beast();
  const LEG = [
    [0.33, 0.72],
    [0.17, 0.2],
    [0.0, -0.32],
    [-0.14, -0.86],
  ];
  const L: Limb[] = [
    { n: 'ceph', a: [0, 0.66, -0.06], b: [0, 0.7, 0.36], r0: 0.23, r1: 0.19, s: [1.18, 0.82, 1] },
    { n: 'abd', up: 'ceph', a: [0, 0.74, -0.18], b: [0, 1.02, -0.78], r0: 0.13, r1: 0.4 },
    { n: 'abd2', on: 'abd', a: [0, 1.02, -0.8], b: [0, 0.92, -1.2], r0: 0.4, r1: 0.16 },
  ];
  const tip: Record<string, THREE.Vector3> = {};
  for (const [t, s] of [['L', -1], ['R', 1]] as const)
    LEG.forEach(([z, a], i) => {
      const d = V(s * cos(a), 0, sin(a));
      const o = V(s * 0.2, 0.66, z);
      const kn = o.clone().addScaledVector(d, 0.52).add(V(0, 0.5, 0));
      const ft = o.clone().addScaledVector(d, 1.16).setY(0.03);
      tip[t + i] = ft;
      L.push(
        { n: `fem${t}${i}`, up: 'ceph', a: o.toArray() as N3, b: kn.toArray() as N3, r0: 0.068, r1: 0.046 },
        { n: `bulge${t}${i}`, on: `fem${t}${i}`, a: o.clone().lerp(kn, 0.35).toArray() as N3, b: o.clone().lerp(kn, 0.55).toArray() as N3, r0: 0.07, r1: 0.062 },
        { n: `tib${t}${i}`, up: `fem${t}${i}`, a: kn.toArray() as N3, b: ft.toArray() as N3, r0: 0.05, r1: 0.02 },
      );
    });
  b.grow(L, demon(0x3a1230, [0.06, 0.02, 0.06], [1.6, 0.25, 0.4], 6, { vcol: true }), {
    h: 0.026,
    k: 0.022,
    paint: (p, n) => {
      if (!/abd/.test(n)) return [1, 1, 1];
      // Sirtinda kafatasina benzer solgun desen
      const [x, z] = [Math.abs(p.x), p.z + 0.86];
      const up = cl((p.y - 0.98) / 0.12);
      const skull = Math.hypot(x / 0.2, z / 0.24) < 1 || (x < 0.1 && z > 0 && z < 0.36);
      const eye = Math.hypot((x - 0.085) / 0.055, (z - 0.02) / 0.07) < 1;
      const nose = x < 0.02 && z > 0.12 && z < 0.2;
      const k = up * (skull && !eye && !nose ? 1 : 0);
      return [mix(1.1, 3.6, k), mix(0.8, 9.5, k), mix(0.95, 3.8, k)];
    },
  });
  for (const [t, s] of [['L', -1], ['R', 1]] as const)
    LEG.forEach((_, i) => {
      const [f, g] = [b.rest.get(`fem${t}${i}`)!, b.rest.get(`tib${t}${i}`)!];
      const k = V(...f.b);
      const up = k.clone().add(V(s * 0.02, 0.15, 0));
      b.horn([k.toArray(), k.clone().lerp(up, 0.6).toArray(), up.toArray()], 0.032, `tib${t}${i}`, [0.3, 0.08, 0.14], [0.95, 0.75, 0.6], 0, 0);
      const e = V(...g.b);
      const m = V(...g.a).lerp(e, 0.82);
      b.horn([m.toArray(), m.clone().lerp(e, 0.6).toArray(), e.clone().add(V(0, -0.02, 0)).toArray()], 0.026, `tib${t}${i}`, [0.25, 0.08, 0.12], [0.9, 0.7, 0.55], 0, 0);
    });
  // On tarafta zehir disleri ve boncuk gozler
  for (const s of [-1, 1]) {
    b.horn([[s * 0.09, 0.62, 0.52], [s * 0.12, 0.48, 0.62], [s * 0.06, 0.34, 0.62]], 0.045, 'ceph', [0.5, 0.1, 0.14], [1, 0.85, 0.7], 0, 0);
    for (const [x, y, z, r] of [[0.05, 0.72, 0.545, 0.03], [0.115, 0.735, 0.5, 0.036], [0.17, 0.72, 0.42, 0.026]]) b.add(...bead([s * x, y, z], r, 0x6a0818, [1.0, 0.2, 0.25]), 'ceph');
  }
  // Kadin govdesi
  const f = await new Fiend().init({ color: 0xd2b4c2, dark: [0.26, 0.05, 0.12], crack: [1.2, 0.1, 0.25], cells: 5, bulk: -0.002 });
  f.size({ all: 1.22, head: 1.42, arms: 1.1, hands: 1.45, legs: 0.01, torso: 1.06, neck: 1.05 });
  f.head(
    { w: 0.086, h: 0.112, d: 0.09, jaw: 0.012, snout: 0.004, brow: 0.004 },
    '#ead3da',
    (x, g) => {
      both(x, () => {
        x.fillStyle = 'rgba(150,40,80,0.35)';
        x.beginPath();
        x.ellipse(74, -26, 62, 40, 0.2, 0, 7);
        x.fill();
      });
      for (const c of [x, g])
        both(c, () => {
          for (const [q, w, h, a, bb] of [[72, 46, 17, -0.24, -28], [56, 24, 9, -0.3, -84], [100, 17, 7, -0.42, -66]]) {
            c.shadowColor = '#ff1c48';
            c.shadowBlur = 26;
            c.fillStyle = '#ff2450';
            c.beginPath();
            c.ellipse(q, bb, w, h, a, 0, 7);
            c.fill();
            c.shadowBlur = 0;
            c.fillStyle = '#ffd6de';
            c.beginPath();
            c.ellipse(q, bb, w * 0.34, h * 0.66, a, 0, 7);
            c.fill();
          }
        });
      x.strokeStyle = '#3a0818';
      x.lineWidth = 7;
      both(x, () => {
        path(x, [[24, -34], [70, -50], [122, -40]], false);
        x.stroke();
      });
      // Koyu dudak, sizan kan
      x.fillStyle = '#6a0a22';
      path(x, [[-40, 70], [-14, 60], [0, 66], [14, 60], [40, 70], [16, 86], [-16, 86]]);
      x.fill();
      x.strokeStyle = '#8a0c26';
      x.lineWidth = 5;
      both(x, () => {
        path(x, [[34, 74], [36, 112], [30, 140]], false);
        x.stroke();
      });
    },
    [0.09, 0.05, 0.09],
    1.4,
  );
  for (const s of [-1, 1]) {
    f.horn([[s * 0.05, 0.17, -0.02], [s * 0.1, 0.26, -0.01], [s * 0.09, 0.38, -0.05]], 0.022, 'C_Head', [0.2, 0.05, 0.1], [0.95, 0.8, 0.7], 8, 0.12);
    f.horn([[s * 0.075, 0.13, 0.0], [s * 0.17, 0.19, 0.02], [s * 0.21, 0.31, 0.0]], 0.02, 'C_Head', [0.2, 0.05, 0.1], [0.95, 0.8, 0.7], 8, 0.12);
  }
  // Uzun koyu sac
  const hair = toon({ color: 0x34122a, s1: [0.6, 0.5, 0.7], s2: [0.36, 0.28, 0.46], rim: 1.1, line: 1.6, ink: [0.04, 0.01, 0.04], side: THREE.DoubleSide });
  const cap = new THREE.SphereGeometry(0.106, 28, 20, 0, TAU, 0, Math.PI * 0.56);
  cap.scale(1, 1.12, 1);
  cap.rotateX(0.34);
  cap.translate(0, 0.104, 0.008);
  f.add(cap, hair, 'C_Head');
  for (const [x, l, w] of [[-0.06, 0.13, 0.036], [-0.02, 0.09, 0.03], [0.035, 0.12, 0.036], [-0.095, 0.3, 0.03], [0.095, 0.3, 0.03]]) {
    const g = hornGeo([[x * 0.7, 0.2, -0.03], [x * 1.05, 0.17, -0.1], [x * 1.25, 0.2 - l, -0.085]], w, [1, 1, 1], [1, 1, 1], 0, 0);
    g.deleteAttribute('color');
    f.add(g, hair, 'C_Head');
  }
  cuirass(f, BLOOD);
  spaulder(f, 0.085, true, BLOOD);
  f.rags(0x4a0e22, 9, 0.3, 7);
  for (let i = 0; i < 9; i++) {
    const a = -1.5 + (i / 8) * 3.0;
    const l = 0.62 + 0.16 * cos(a);
    const [x, z] = [sin(a) * 0.1, cos(a) * 0.09];
    const g = hornGeo([[x * 0.9, 0.12, z], [x * 1.35, -0.06, z * 1.4 + 0.02], [x * 1.5, -l * 0.6, z * 1.6 + 0.05], [x * 1.2, -l, z * 1.7 + 0.12]], 0.042, [1, 1, 1], [1, 1, 1], 0, 0);
    g.deleteAttribute('color');
    f.add(g, hair, 'C_Head');
  }
  f.claws(0.16, 0.0125, [0.3, 0.05, 0.1], [1, 0.9, 0.85]);
  const seat = new THREE.Group();
  const at = b.rest.get('ceph')!.a;
  seat.position.set(0 - at[0], 0.8 - at[1], 0.22 - at[2]);
  b.bones.get('ceph')!.add(seat);
  seat.add(f.root);
  // Karnindaki yumurtalar
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    const g = new THREE.SphereGeometry(0.075 + 0.02 * (i % 3), 14, 10);
    g.scale(1, 1.15, 1);
    g.translate(sin(a) * 0.17, 0.66 + 0.05 * cos(a * 2), -0.92 + cos(a) * 0.2);
    b.add(g, toon({ color: 0xf2c8b0, emi: [0.42, 0.1, 0.08], rim: 0.6, line: 1.5, ink: [0.3, 0.04, 0.08] }), 'abd');
  }
  b.act = (a, u) => {
    const w = u * TAU;
    const T: Record<string, THREE.Vector3> = {};
    let [y, tilt, ab] = [0, 0, 0.05 * sin(w * 2)];
    const leg = (t: string, i: number, z: number, h: number, x = 0): void => {
      const q = tip[t + i].clone();
      q.x += x * (t === 'R' ? 1 : -1);
      q.z += z;
      q.y += h;
      T[t + i] = q;
    };
    let P: any = { RH: [-0.42, 1.12 + 0.03 * sin(w), 0.26], LH: [0.42, 1.12 + 0.03 * sin(w + 1), 0.26], edge: [-0.1, -0.2, 1] };
    let lean = 0.12;
    if (a === 'run' || a === 'dash') {
      const A = a === 'dash' ? 0.34 : 0.24;
      for (const t of ['L', 'R'])
        for (let i = 0; i < 4; i++) {
          const p = (((u + ((i + (t === 'R' ? 1 : 0)) % 2) * 0.5 + i * 0.05) % 1) + 1) % 1;
          if (p < 0.56) leg(t, i, A * (1 - (2 * p) / 0.56), 0);
          else {
            const k = (p - 0.56) / 0.44;
            leg(t, i, -A + 2 * A * io(k), 0.24 * sin(Math.PI * k));
          }
        }
      y = 0.02 * sin(w * 2);
      tilt = a === 'dash' ? 0.16 : 0.05 * sin(w * 2 + 1);
      if (a === 'dash') {
        lean = 0.55;
        P = { RH: [-0.3, 1.2, 0.62], LH: [0.3, 1.2, 0.62], edge: [0, -0.5, 0.9] };
      }
    } else if (a === 'wind') {
      // On ayaklarini kaldirir, dikilir
      const k = out(u * 1.2);
      for (const t of ['L', 'R']) for (let i = 0; i < 4; i++) leg(t, i, i === 0 ? 0.1 * k : 0, i === 0 ? 1.1 * k : i === 1 ? 0.55 * k : 0, i < 2 ? -0.3 * k : 0.06 * k);
      y = 0.12 * k;
      tilt = -0.42 * k;
      ab = 0.3 * k;
      lean = -0.12 * k;
      P = { RH: [-0.46, 1.62, -0.02], LH: [0.46, 1.62, -0.02], edge: [-0.3, 0.8, 0.4] };
    } else if (a === 'hit') {
      const k = inn(u / 0.35);
      const r = io((u - 0.6) / 0.4);
      for (const t of ['L', 'R']) for (let i = 0; i < 4; i++) leg(t, i, i < 2 ? mix(0.1, 0.22, k) * (1 - r) : 0, i === 0 ? 1.1 * (1 - k) : i === 1 ? 0.55 * (1 - k) : 0, i < 2 ? -0.24 * (1 - r) : 0.1);
      y = mix(0.12, -0.24, k) * (1 - r);
      tilt = mix(-0.42, 0.26, k) * (1 - r);
      ab = -0.2 * k * (1 - r);
      lean = 0.6 * k;
      P = { RH: [-0.24, 0.86, 0.6], LH: [0.24, 0.86, 0.6], edge: [0, -0.8, 0.6] };
    } else {
      // cast: karnini one kivirir, kollarini acar
      for (const t of ['L', 'R']) for (let i = 0; i < 4; i++) leg(t, i, 0, 0.02 * Math.max(0, sin(w + i)), 0.04);
      y = 0.05 + 0.015 * sin(w);
      tilt = -0.14;
      ab = 0.42 + 0.08 * sin(w * 2);
      lean = -0.2;
      P = { RH: [-0.56, 1.36 + 0.03 * sin(w), 0.2], LH: [0.56, 1.36 + 0.03 * sin(w + 1), 0.2], edge: [-0.3, 0.7, 0.6] };
    }
    b.begin([0, 0, 0]);
    b.rot('ceph', tilt, 0, 0.03 * sin(w));
    b.bones.get('ceph')!.position.y = b.rest.get('ceph')!.a[1] + y;
    b.wp.get('ceph')!.y += y;
    b.rot('abd', ab, 0.08 * sin(w), 0);
    for (const t of ['L', 'R']) for (let i = 0; i < 4; i++) b.ik(`fem${t}${i}`, `tib${t}${i}`, T[t + i], V(t === 'R' ? 0.35 : -0.35, 1, 0));
    f.pose(
      pose({
        hip: [0, 0.0, 0],
        hipR: [0.1 + lean * 0.4, 0, 0],
        chest: [lean, 0.12 * sin(w), 0],
        head: [-0.1 - lean * 0.6 - tilt * 0.6, 0.1 * sin(w), 0.04 * sin(w)],
        blade: [0.62, 0.3, 0.3],
        elR: [-1, 0.1, -0.2],
        elL: [1, 0.1, -0.2],
        grip: [0, 0.1, 0.1],
        ...P,
        // Kalca yerde: el hedefleri de o kadar iner
        RH: [P.RH[0], P.RH[1] - 0.94, P.RH[2]],
        LH: [P.LH[0], P.LH[1] - 0.94, P.LH[2]],
      }),
      u,
    );
  };
  return b;
}
BEASTS.push({
  id: 'brood',
  upm: 84,
  clips: { run: [14, true], wind: [6, false], hit: [6, false], dash: [6, true], cast: [8, true] },
  make: arachne,
});

// ---------- Kor Kafa: ucan patlayan kafatasi ----------
function wisp(): Beast {
  const b = new Beast();
  const Y = 0.72;
  b.grow(
    [
      { n: 'skull', a: [0, Y + 0.05, -0.05], b: [0, Y + 0.06, 0.02], r0: 0.225, r1: 0.215 },
      { n: 'cheekL', on: 'skull', a: [-0.1, Y - 0.08, 0.12], b: [-0.13, Y - 0.04, 0.04], r0: 0.07, r1: 0.08 },
      { n: 'cheekR', on: 'skull', a: [0.1, Y - 0.08, 0.12], b: [0.13, Y - 0.04, 0.04], r0: 0.07, r1: 0.08 },
      { n: 'maw', on: 'skull', a: [0, Y - 0.12, 0.13], b: [0, Y - 0.14, 0.16], r0: 0.08, r1: 0.075 },
      { n: 'browL', on: 'skull', a: [-0.14, Y + 0.09, 0.12], b: [-0.03, Y + 0.05, 0.19], r0: 0.045, r1: 0.04 },
      { n: 'browR', on: 'skull', a: [0.14, Y + 0.09, 0.12], b: [0.03, Y + 0.05, 0.19], r0: 0.045, r1: 0.04 },
      { n: 'jaw', up: 'skull', a: [0, Y - 0.2, 0.0], b: [0, Y - 0.26, 0.15], r0: 0.07, r1: 0.062 },
    ],
    demon(0xe6d3b8, [0.62, 0.42, 0.3], [1.8, 0.75, 0.15], 6, { rim: 0.7 }),
    { h: 0.02, k: 0.018 },
  );
  for (const s of [-1, 1]) {
    const e = new THREE.SphereGeometry(1, 18, 12);
    e.scale(0.066, 0.056, 0.05);
    e.rotateZ(s * 0.34);
    e.translate(s * 0.088, Y + 0.005, 0.168);
    b.add(e, toon({ color: 0x1c0806, rim: 0, line: 0 }), 'skull');
    b.add(...bead([s * 0.086, Y + 0.0, 0.206], 0.026, 0xffc24a, [1.1, 0.6, 0.15]), 'skull');
    b.horn([[s * 0.15, Y + 0.19, -0.02], [s * 0.27, Y + 0.24, -0.02], [s * 0.33, Y + 0.38, 0.05]], 0.05, 'skull', [0.3, 0.12, 0.1], [0.95, 0.8, 0.6], 8, 0.15);
    for (let i = 0; i < 3; i++) {
      const x = s * (0.022 + i * 0.042);
      b.horn([[x, Y - 0.17, 0.215 - i * 0.016], [x, Y - 0.2, 0.225 - i * 0.016], [x, Y - 0.24 + (i === 1 ? -0.02 : 0), 0.215 - i * 0.016]], 0.018, 'skull', [1, 0.95, 0.85], [1, 0.9, 0.75], 0, 0);
      b.horn([[x, Y - 0.25, 0.195 - i * 0.016], [x, Y - 0.22, 0.2 - i * 0.016], [x, Y - 0.19, 0.19 - i * 0.016]], 0.015, 'jaw', [1, 0.95, 0.85], [1, 0.9, 0.75], 0, 0);
    }
  }
  const nose = new THREE.ConeGeometry(0.026, 0.05, 3);
  nose.translate(0, Y - 0.06, 0.232);
  b.add(nose, toon({ color: 0x1c0806, rim: 0, line: 0 }), 'skull');
  flames(b, 'skull', [[0, Y + 0.2, -0.08], [-0.1, Y + 0.17, -0.1], [0.1, Y + 0.17, -0.1], [0, Y + 0.12, -0.2], [-0.13, Y + 0.04, -0.17], [0.13, Y + 0.04, -0.17], [0, Y - 0.06, -0.19], [-0.05, Y + 0.24, 0.0], [0.06, Y + 0.22, 0.03]], { h: 0.46, w: 0.09, dir: [0, 1, -0.8], seed: 2 });
  b.act = (a, u) => {
    const w = u * TAU;
    if (a === 'wind') {
      // Sisip titrer: patlamak uzere
      b.begin([0.012 * sin(u * 40), 0.03 * sin(u * 34), 0]);
      b.rot('skull', -0.2 * u, 0, 0.1 * sin(u * 30));
      b.rot('jaw', 0.5 * out(u), 0, 0);
      b.bones.get('skull')!.scale.setScalar(1 + 0.34 * inn(u));
      return;
    }
    b.bones.get('skull')!.scale.setScalar(1);
    b.begin([0, 0.05 * sin(w), 0]);
    b.rot('skull', 0.06 * sin(w + 1), 0.12 * sin(w), 0.07 * cos(w));
    b.rot('jaw', 0.16 + 0.15 * sin(w * 2), 0, 0);
  };
  return b;
}
// ---------- Yumurta ----------
function egg(): Beast {
  const b = new Beast();
  const L: Limb[] = [
    { n: 'core', a: [0, 0.4, 0], b: [0, 0.62, 0], r0: 0.27, r1: 0.2 },
    { n: 'mud', on: 'core', a: [0, 0.03, 0], b: [0, 0.05, 0], r0: 0.34, r1: 0.34, s: [1, 0.32, 1] },
  ];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.3;
    const r = 0.52 + 0.1 * (i % 2);
    L.push({ n: 'root' + i, on: 'core', a: [sin(a) * 0.2, 0.16, cos(a) * 0.2], b: [sin(a) * r, 0.02, cos(a) * r], r0: 0.07, r1: 0.024 });
    L.push({ n: 'vein' + i, on: 'core', a: [sin(a) * 0.24, 0.2, cos(a) * 0.24], b: [sin(a + 0.5) * 0.23, 0.62, cos(a + 0.5) * 0.23], r0: 0.045, r1: 0.022 });
  }
  b.grow(L, demon(0x7a1f3c, [0.2, 0.05, 0.12], [1.9, 0.7, 0.35], 7, { vcol: true }), {
    h: 0.022,
    k: 0.02,
    paint: (p, n) => (/vein|root/.test(n) ? [0.62, 0.55, 0.7] : [mix(1, 1.7, cl((p.y - 0.4) / 0.4)), mix(1, 2.4, cl((p.y - 0.4) / 0.4)), 1.2]),
  });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.6;
    b.horn([[sin(a) * 0.1, 0.78, cos(a) * 0.1], [sin(a) * 0.17, 0.87, cos(a) * 0.17], [sin(a) * 0.13, 0.97, cos(a) * 0.13]], 0.035, 'core', [0.4, 0.1, 0.16], [1, 0.8, 0.65], 0, 0);
  }
  b.act = (a, u) => {
    const w = u * TAU;
    const k = a === 'wind' ? 0.16 * u + 0.03 * sin(u * 40) : 0.035 * sin(w) + 0.02 * sin(w * 2);
    b.begin([a === 'wind' ? 0.02 * sin(u * 46) : 0, 0, 0]);
    b.bones.get('core')!.scale.set(1 + k, 1 + (a === 'wind' ? k : -k * 0.7), 1 + k);
    b.bones.get('core')!.position.y = 0.4 * (1 + (a === 'wind' ? k : -k * 0.7));
  };
  return b;
}
// ---------- Kan sunagi (totem) ----------
function totem(): Beast {
  const b = new Beast();
  const stone = (c: number): THREE.ShaderMaterial => toon({ color: c, s1: [0.6, 0.54, 0.7], s2: [0.34, 0.28, 0.46], t1: 0.55, t2: 0.33, rim: 0.7, line: 1.9, ink: [0.05, 0.03, 0.07] });
  const A = stone(0x5a4a5e);
  const B = stone(0x3a2c42);
  const glow = toon({ color: 0x5a0a10, emi: [1.5, 0.25, 0.2], rim: 0, line: 0, side: THREE.DoubleSide });
  const spin = new THREE.Group();
  const top = new THREE.Group();
  b.body.add(spin, top);
  const put = (w: number, h: number, d: number, y: number, m: THREE.ShaderMaterial, seed: number, r = 0): void => {
    const g = rock(w, h, d, seed, 0.12);
    g.rotateY(r);
    g.translate(0, y, 0);
    const o = new THREE.Mesh(keep(g), m);
    o.frustumCulled = false;
    spin.add(o);
    outline(o);
  };
  put(0.78, 0.18, 0.78, 0.09, B, 71);
  put(0.6, 0.16, 0.6, 0.24, A, 72, 0.4);
  // Ust uste iki yuz: oyuk gozler, disli agiz; dort yana bakar
  [0.52, 0.98].forEach((y, i) => {
    const s = i ? 0.42 : 0.5;
    put(s, 0.44, s, y, i ? A : B, 74 + i, i * 0.1);
    put(s * 1.16, 0.09, s * 1.16, y + 0.25, i ? B : A, 77 + i, i * 0.1);
    for (let q = 0; q < 4; q++) {
      const a = (q * TAU) / 4 + i * 0.1;
      const n = V(sin(a), 0, cos(a));
      const x = V(cos(a), 0, -sin(a));
      const at = (u: number, v: number, o = 0.012): THREE.Vector3 => n.clone().multiplyScalar(s * 0.53 + o).addScaledVector(x, u).setY(y + v);
      const tri = (P: [number, number][], m: THREE.ShaderMaterial, o: number): void => {
        const g = new THREE.BufferGeometry();
        const V3: number[] = [];
        for (let k = 1; k < P.length - 1; k++) for (const [u, v] of [P[0], P[k], P[k + 1]]) V3.push(...at(u, v, o).toArray());
        g.setAttribute('position', new THREE.Float32BufferAttribute(V3, 3));
        g.computeVertexNormals();
        const M = new THREE.Mesh(keep(g), m);
        M.frustumCulled = false;
        M.userData.noShadow = true;
        spin.add(M);
      };
      const dark = toon({ color: 0x0e060e, rim: 0, line: 0, side: THREE.DoubleSide });
      for (const e of [-1, 1]) {
        tri([[e * 0.03, 0.03], [e * 0.17, 0.11], [e * 0.18, 0.03], [e * 0.08, -0.01]], dark, 0.012);
        tri([[e * 0.06, 0.028], [e * 0.15, 0.078], [e * 0.155, 0.035], [e * 0.09, 0.012]], glow, 0.02);
      }
      tri([[-0.16, -0.06], [0.16, -0.06], [0.13, -0.17], [-0.13, -0.17]], dark, 0.012);
      for (let k = 0; k < 4; k++) tri([[-0.15 + k * 0.08, -0.058], [-0.09 + k * 0.08, -0.058], [-0.12 + k * 0.08, -0.13]], stone(0xe8d6c0), 0.022);
    }
  });
  for (const s of [-1, 1])
    for (const z of [-1, 1]) {
      const h = hornGeo([[s * 0.2, 1.2, z * 0.2], [s * 0.34, 1.32, z * 0.34], [s * 0.3, 1.52, z * 0.3]], 0.055, [0.3, 0.1, 0.14], [1, 0.85, 0.7], 7, 0.14);
      const m = new THREE.Mesh(keep(h), HORN());
      m.frustumCulled = false;
      spin.add(m);
      outline(m);
    }
  const c = new THREE.OctahedronGeometry(0.15, 0);
  c.scale(0.8, 1.35, 0.8);
  const cm = new THREE.Mesh(keep(c.toNonIndexed()), toon({ color: 0xe0203a, emi: [0.5, 0.06, 0.1], s1: [0.7, 0.4, 0.5], s2: [0.45, 0.2, 0.32], rim: 1.2, line: 1.8, ink: [0.3, 0, 0.05] }));
  cm.geometry.computeVertexNormals();
  top.add(cm);
  outline(cm);
  b.act = (a, u) => {
    const w = u * TAU;
    const k = a === 'cast' ? 1 : 0;
    top.position.y = 1.62 + 0.05 * sin(w) + 0.12 * k;
    top.rotation.y = w / 2;
    top.scale.setScalar(1 + k * (0.3 + 0.12 * sin(w * 2)));
    spin.position.y = 0;
  };
  return b;
}
BEASTS.push(
  { id: 'wisp', upm: 62, clips: { run: [12, true], wind: [6, false] }, make: async () => wisp() },
  { id: 'egg', upm: 62, clips: { run: [12, true], wind: [6, false] }, views: [0.5], make: async () => egg() },
  { id: 'totem', upm: 66, clips: { run: [10, true], cast: [8, true] }, views: [1.47], make: async () => totem() },
);

// ---------- Yaran Karin: olunce bolunen ----------
function glutton(): Beast {
  const b = new Beast();
  const mk = (): [HTMLCanvasElement, CanvasRenderingContext2D] => {
    const c = document.createElement('canvas');
    c.width = c.height = 1024;
    const x = c.getContext('2d')!;
    x.scale(2, 2);
    x.translate(256, 256);
    x.lineCap = x.lineJoin = 'round';
    return [c, x];
  };
  const [ca, x] = mk();
  const [cb, e] = mk();
  const q = x.createRadialGradient(0, 40, 30, 0, 20, 300);
  q.addColorStop(0, '#c9d86a');
  q.addColorStop(0.55, '#8fae44');
  q.addColorStop(1, '#5c7a2a');
  x.fillStyle = q;
  x.fillRect(-256, -256, 512, 512);
  e.fillStyle = '#000';
  e.fillRect(-256, -256, 512, 512);
  const top = (u: number): number => -14 + 58 * u * u;
  const bot = (u: number): number => 30 + 118 * (1 - u * u) ** 0.75 + 14 * u * u;
  const L: number[][] = [];
  for (let i = -14; i <= 14; i++) L.push([(i / 14) * 190, top(i / 14)]);
  for (let i = 14; i >= -14; i--) L.push([(i / 14) * 190, bot(i / 14)]);
  x.strokeStyle = '#2a3a0c';
  x.lineWidth = 18;
  path(x, L);
  x.stroke();
  for (const c of [x, e]) {
    c.save();
    path(c, L);
    c.clip();
    c.fillStyle = c === x ? '#2a0610' : '#000';
    c.fillRect(-256, -80, 512, 330);
    const r = c.createRadialGradient(0, 130, 8, 0, 96, 180);
    r.addColorStop(0, '#ffdf5a');
    r.addColorStop(0.45, '#e0601a');
    r.addColorStop(1, 'rgba(80,0,10,0)');
    c.fillStyle = r;
    c.fillRect(-256, -80, 512, 330);
    c.restore();
    c.fillStyle = c === x ? '#fff2d6' : '#15110c';
    for (let i = 0; i < 9; i++) {
      const u = ((i + 0.5) / 9) * 2 - 1;
      path(c, [[u * 184 - 20, top(u) - 5], [u * 184 + 20, top(u) - 5], [u * 184, top(u) + 54 - 16 * Math.abs(u)]]);
      c.fill();
      path(c, [[u * 170 - 19, bot(u) + 5], [u * 170 + 19, bot(u) + 5], [u * 170, bot(u) - 42 + 14 * Math.abs(u)]]);
      c.fill();
    }
  }
  // Sigiller ve dikisler
  for (const [a, d, r] of [[-150, -96, 13], [120, -120, 17], [168, -40, 10], [-90, -140, 9], [30, -150, 11]]) {
    x.fillStyle = '#6f8c34';
    x.beginPath();
    x.arc(a, d, r, 0, 7);
    x.fill();
    x.fillStyle = '#c3d470';
    x.beginPath();
    x.arc(a - r * 0.3, d - r * 0.3, r * 0.5, 0, 7);
    x.fill();
  }
  const [m1, m2] = [ca, cb].map((c) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = 8;
    return t;
  });
  const C = V(0, 0.56, 0);
  const lim: Limb[] = [
    { n: 'belly', a: [0, 0.52, 0], b: [0, 0.62, 0.04], r0: 0.36, r1: 0.35 },
    { n: 'top', on: 'belly', a: [0, 0.88, 0.0], b: [0, 0.98, 0.04], r0: 0.23, r1: 0.18 },
  ];
  for (const [t, s] of [['L', -1], ['R', 1]] as const)
    lim.push(
      { n: 'leg' + t, up: 'belly', a: [s * 0.2, 0.32, 0], b: [s * 0.25, 0.18, 0.03], r0: 0.14, r1: 0.105 },
      { n: 'foot' + t, up: 'leg' + t, a: [s * 0.25, 0.16, 0.03], b: [s * 0.27, 0.06, 0.15], r0: 0.095, r1: 0.075 },
      { n: 'arm' + t, up: 'belly', a: [s * 0.33, 0.74, 0.02], b: [s * 0.55, 0.62, 0.08], r0: 0.1, r1: 0.075 },
      { n: 'fore' + t, up: 'arm' + t, a: [s * 0.55, 0.62, 0.08], b: [s * 0.58, 0.4, 0.24], r0: 0.075, r1: 0.085 },
    );
  b.grow(lim, toon({ map: m1, emiMap: m2, emi: [1.35, 1.35, 1.35], vcol: true, s1: [0.6, 0.6, 0.62], s2: [0.36, 0.36, 0.46], t1: 0.54, t2: 0.32, rim: 0.9, line: 1.9, ink: [0.06, 0.06, 0.02], side: THREE.DoubleSide }), {
    h: 0.026,
    k: 0.022,
    paint: (p, n) => (/arm|fore|leg|foot/.test(n) ? [0.78, 0.84, 0.7] : [1, 1, 1].map((c) => c * (p.z < -0.05 ? 0.86 : 1)) as N3),
    uv: (p, n) => {
      const [u, v] = [(p.x - C.x) / 0.8 + 0.5, (p.y - C.y) / 0.8 + 0.5];
      return n.z > 0.05 && Math.hypot(p.x, p.y - 0.55) < 0.38 ? [u, v] : [0.03, 0.5];
    },
  });
  for (const [px, y, z, r] of [[-0.1, 0.99, 0.19, 0.052], [0.1, 0.99, 0.19, 0.052], [0, 1.1, 0.16, 0.036]]) {
    b.add(...bead([px, y, z], r, 0xffe85a, [0.5, 0.42, 0.05]), 'belly');
    b.add(...bead([px * 0.96, y - 0.004, z + r * 0.72], r * 0.48, 0x2a1000, [0, 0, 0]), 'belly');
  }
  for (const s of [-1, 1]) {
    b.horn([[s * 0.13, 1.1, -0.0], [s * 0.24, 1.18, 0.0], [s * 0.26, 1.33, -0.05]], 0.05, 'belly', [0.36, 0.28, 0.1], [1, 0.95, 0.7], 8, 0.15);
    for (let i = 0; i < 3; i++) {
      const cx = s * (0.58 + (i - 1) * 0.055);
      b.horn([[cx, 0.35, 0.29], [cx, 0.3, 0.37], [cx, 0.23, 0.4]], 0.022, 'fore' + (s < 0 ? 'L' : 'R'), [0.9, 0.9, 0.7], [1, 1, 0.9], 0, 0);
      const fx = s * 0.27 + (i - 1) * 0.055;
      b.horn([[fx, 0.06, 0.2], [fx, 0.045, 0.26], [fx, 0.015, 0.29]], 0.02, 'foot' + (s < 0 ? 'L' : 'R'), [0.9, 0.9, 0.7], [1, 1, 0.9], 0, 0);
    }
  }
  // Sirt dikenleri
  for (let i = 0; i < 4; i++) b.horn([[0, 1.02 - i * 0.16, -0.17 - i * 0.055], [0, 1.08 - i * 0.16, -0.27 - i * 0.055], [0, 1.05 - i * 0.16, -0.35 - i * 0.05]], 0.045, 'belly', [0.36, 0.3, 0.12], [0.9, 0.85, 0.6], 0, 0);
  b.act = (_a, u) => {
    const w = u * TAU;
    const c = cos(w);
    b.begin([0.05 * sin(w), 0.035 * Math.abs(c), 0]);
    const sq = 1 + 0.05 * cos(w * 2);
    b.rot('belly', 0.06, 0.2 * c, -0.17 * sin(w));
    b.bones.get('belly')!.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    for (const [t, s] of [['L', -1], ['R', 1]] as const) {
      const p = s * c;
      const lift = Math.max(0, -s * sin(w));
      b.rot('leg' + t, -0.75 * p - 0.3 * lift, 0, 0.17 * sin(w));
      b.rot('foot' + t, 0.75 * p + 0.25 * lift, 0, 0);
      b.rot('arm' + t, 0.55 * p, 0, s * 0.2 * sin(w * 2));
      b.rot('fore' + t, -0.25 - 0.25 * Math.max(0, -p), 0, 0);
    }
  };
  return b;
}
BEASTS.push({ id: 'split', upm: 60, clips: { run: [14, true] }, make: async () => glutton() });
