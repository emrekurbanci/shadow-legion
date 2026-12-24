import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { add, blade, gold, iron, lathe, SETS, skull, tube } from './build';
import { toon } from './toon';

/** Acik dunyanin esyalari: agaclar, yikintilar, sutunlar, kayalar, kamp. Olculer metre (80 birim). */
type N3 = [number, number, number];
const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): T => {
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  return o;
};
const rng = (s: number): (() => number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const hex = (h: number): N3 => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const mixc = (a: N3, b: N3, k: number): N3 => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * k) as N3;
/** Yuz basina rasgele acikli koyulu boya: duz tas yerine elle boyanmis gorunur. */
function paint(g: THREE.BufferGeometry, c: N3, vary: number, r: () => number, top?: N3, face = true): THREE.BufferGeometry {
  const q = face && g.index ? g.toNonIndexed() : g;
  if (face) q.computeVertexNormals();
  const p = q.getAttribute('position');
  const n = q.getAttribute('normal');
  const o = new Float32Array(p.count * 3);
  let k = 1;
  for (let i = 0; i < p.count; i++) {
    if (!face || i % 3 === 0) k = 1 + (r() - 0.5) * vary;
    const m = top ? Math.max(0, Math.min(1, (n.getY(i) - 0.45) * 3)) : 0;
    const e = top ? mixc(c, top, m) : c;
    for (let j = 0; j < 3; j++) o[i * 3 + j] = e[j] * k;
  }
  q.setAttribute('color', new THREE.BufferAttribute(o, 3));
  return q;
}
const noise = (x: number, y: number, z: number): number => Math.sin(x * 3.1 + 1.7 * Math.sin(y * 2.3 + z)) * Math.cos(z * 2.7 + 1.3 * Math.sin(x * 1.9 - y)) * Math.cos(y * 2.1 + x);
function rough(g: THREE.BufferGeometry, amp: number, f: number, sd = 0): THREE.BufferGeometry {
  const p = g.getAttribute('position');
  const v = V();
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i), p.getY(i), p.getZ(i));
    const k = 1 + amp * (noise(v.x * f + sd, v.y * f, v.z * f - sd) + 0.5 * noise(v.x * f * 2.3, v.y * f * 2.3 + sd, v.z * f * 2.3));
    p.setXYZ(i, v.x * k, v.y * k, v.z * k);
  }
  return g;
}
const mat = (s1: N3, s2: N3, ink: N3, line = 1.6, o: object = {}): THREE.ShaderMaterial => toon({ vcol: true, s1, s2, rim: 0.35, line, ink, ...o });
const STONE = mat([0.66, 0.68, 0.84], [0.42, 0.45, 0.66], [0.08, 0.09, 0.18]);
const NIGHT = mat([0.58, 0.56, 0.78], [0.34, 0.32, 0.56], [0.05, 0.05, 0.13], 1.7);
const MARBLE = mat([0.74, 0.8, 0.96], [0.52, 0.6, 0.86], [0.14, 0.2, 0.38]);
const ROCK = mat([0.56, 0.5, 0.6], [0.3, 0.26, 0.38], [0.05, 0.03, 0.06], 1.7);
const WOOD = mat([0.66, 0.56, 0.66], [0.42, 0.33, 0.46], [0.09, 0.05, 0.07], 1.6);
const LACQ = mat([0.72, 0.5, 0.56], [0.46, 0.28, 0.4], [0.16, 0.04, 0.05], 1.6);
const BONE = mat([0.68, 0.58, 0.66], [0.42, 0.34, 0.46], [0.12, 0.08, 0.1], 1.7);
const SHINY = toon({ metal: [[0.5, 0.3, 0.1], [0.82, 0.56, 0.2], [1, 0.84, 0.42], [1.1, 1.05, 0.8]], rim: 0.2, side: THREE.DoubleSide, line: 1.4, ink: [0.2, 0.1, 0.05] });

/** Dal/govde: egri boyunca incelen, kabuk damarli boru. */
function limb(pts: number[][], r0: number, r1: number, c: N3, d: N3, sd: number, n = 22, S = 9): THREE.BufferGeometry {
  const cv = new THREE.CatmullRomCurve3(pts.map((p) => V(p[0], p[1], p[2])));
  const f = cv.computeFrenetFrames(n, false);
  const [P, C, I]: [number[], number[], number[]] = [[], [], []];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const q = cv.getPointAt(t);
    for (let k = 0; k < S; k++) {
      const a = (k / S) * Math.PI * 2;
      const r = (r0 + (r1 - r0) * Math.pow(t, 0.8)) * (1 + 0.16 * Math.sin(k * 2.4 + t * 9 + sd) + 0.1 * Math.sin(t * 40 + k + sd));
      const e = f.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(f.binormals[i], Math.sin(a));
      P.push(q.x + e.x * r, q.y + e.y * r, q.z + e.z * r);
      const m = 0.5 + 0.5 * Math.sin(k * 2.4 + t * 9 + sd);
      C.push(...mixc(d, c, m));
    }
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < S; k++) {
    const [a, b] = [i * S + k, i * S + ((k + 1) % S)];
    I.push(a, b, a + S, b, b + S, a + S);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}

// ---------- Yaprak ----------
function leafTex(kind: 'petal' | 'leaf' | 'maple' | 'long'): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d')!;
  x.fillStyle = '#fff';
  const r = rng(kind.length * 77 + 3);
  const n = kind === 'long' ? 7 : 11;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + r() * 0.6;
    const q = i < 3 ? 8 : 30 + r() * 12;
    x.save();
    x.translate(64 + Math.cos(a) * q, 64 + Math.sin(a) * q);
    x.rotate(a + (r() - 0.5));
    x.beginPath();
    if (kind === 'petal') for (let k = 0; k < 5; k++) x.ellipse(Math.cos(k * 1.257) * 9, Math.sin(k * 1.257) * 9, 9.5, 7, k * 1.257, 0, 7);
    else if (kind === 'leaf') x.ellipse(0, 0, 21, 10, 0, 0, 7);
    else if (kind === 'maple') for (let k = 0; k < 5; k++) x.ellipse(Math.cos(k * 0.75 - 1.5) * 12, Math.sin(k * 0.75 - 1.5) * 12, 14, 5, k * 0.75 - 1.5, 0, 7);
    else x.ellipse(0, 0, 30, 6, 0, 0, 7);
    x.fill();
    x.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}
const TEX: Record<string, THREE.Texture> = {};
interface Pal {
  c: number[];
  s1: N3;
  s2: N3;
  in: number;
  leaf?: 'petal' | 'leaf' | 'maple' | 'long';
}
const PALS: Record<string, Pal> = {
  sakura: { c: [0xffc3d8, 0xffd4e2, 0xffb2cd, 0xfff0f4], s1: [0.93, 0.7, 0.86], s2: [0.76, 0.48, 0.74], in: 0xc472a6, leaf: 'petal' },
  green: { c: [0x8fcf52, 0x79bd4c, 0xb0de63, 0x66ad4a], s1: [0.6, 0.8, 0.68], s2: [0.36, 0.58, 0.6], in: 0x2f6f55, leaf: 'leaf' },
  gold: { c: [0xe9f6ff, 0xd3ebff, 0xffffff, 0xffe9a0], s1: [0.74, 0.86, 1], s2: [0.52, 0.68, 0.96], in: 0x7fa4dc, leaf: 'leaf' },
  red: { c: [0xff7a48, 0xf2543c, 0xffa056, 0xe23a38], s1: [0.8, 0.5, 0.6], s2: [0.52, 0.26, 0.44], in: 0x7a1c34, leaf: 'maple' },
  night: { c: [0x6f7fd8, 0x5a68c4, 0x8a9af0, 0x4a4fae], s1: [0.62, 0.62, 0.88], s2: [0.38, 0.36, 0.66], in: 0x232456, leaf: 'leaf' },
  bush: { c: [0x74bf58, 0x5fae52, 0x92d060, 0xffc3d8], s1: [0.6, 0.8, 0.68], s2: [0.36, 0.58, 0.6], in: 0x2c6a50, leaf: 'leaf' },
  bamboo: { c: [0x8cd06a, 0x6fbf60, 0xa8e07a], s1: [0.6, 0.8, 0.7], s2: [0.36, 0.58, 0.6], in: 0x2c6a50, leaf: 'long' },
};
/** Kumeler hâlinde yaprak: kartlar kameraya bakar, isigi kumenin yuvarlagindan alir. */
function foliage(puffs: number[][], pal: Pal, sd: number, size = 0.34, dens = 1, core = true): THREE.Group {
  const g = new THREE.Group();
  const r = rng(sd * 131 + 7);
  const leaf = pal.leaf ?? 'leaf';
  TEX[leaf] ??= leafTex(leaf);
  const m = toon({ vcol: true, map: TEX[leaf], cut: 0.5, s1: pal.s1, s2: pal.s2, t1: 0.5, t2: 0.32, soft: 0.05, rim: 0.12, line: 0, recv: 0.5 });
  const inner = toon({ color: pal.in, s1: [0.86, 0.84, 0.94], s2: [0.7, 0.66, 0.84], rim: 0, line: 0 });
  // Kameranin yonu (egim .56)
  const cam = V(0, Math.sin(0.56), Math.cos(0.56));
  const mid = V();
  for (const p of puffs) mid.add(V(p[0], p[1], p[2]));
  mid.multiplyScalar(1 / puffs.length);
  const [P, N, U, C]: [number[], number[], number[], number[]] = [[], [], [], []];
  for (const [px, py, pz, pr] of puffs) {
    if (core) {
      const s = new THREE.IcosahedronGeometry(pr * 0.86, 2).translate(px, py, pz);
      add(g, s, inner);
    }
    const n = Math.round(150 * pr * pr * dens * (0.34 / size) ** 2 * 3.4) + 10;
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n;
      const a = i * 2.39996 + sd;
      const q = Math.sqrt(1 - y * y);
      const d = V(Math.cos(a) * q, y, Math.sin(a) * q);
      if (d.dot(cam) < -0.35) continue;
      const w = V(px, py, pz).addScaledVector(d, pr * (0.86 + 0.24 * r()));
      if (puffs.some((o) => (o[0] !== px || o[1] !== py) && Math.hypot(w.x - o[0], w.y - o[1], w.z - o[2]) < o[3] * 0.7)) continue;
      const nn = d.clone().multiplyScalar(0.9).add(w.clone().sub(mid).normalize().multiplyScalar(0.45)).add(V(0, 0.1, 0)).normalize();
      const roll = r() * 6.283;
      const tilt = cam.clone().add(V((r() - 0.5) * 0.5, (r() - 0.5) * 0.5, 0)).normalize();
      const ux = V(0, 1, 0).cross(tilt).normalize();
      const uy = tilt.clone().cross(ux);
      const [cx, sx] = [Math.cos(roll), Math.sin(roll)];
      const ex = ux.clone().multiplyScalar(cx).addScaledVector(uy, sx);
      const ey = uy.clone().multiplyScalar(cx).addScaledVector(ux, -sx);
      const h = size * (0.42 + 0.26 * r());
      const col = hex(pal.c[Math.floor(Math.pow(r(), 1.5) * pal.c.length)]);
      const k = 0.94 + 0.12 * r();
      for (const [a1, b1] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
        const v = w.clone().addScaledVector(ex, a1 * h).addScaledVector(ey, b1 * h);
        P.push(v.x, v.y, v.z);
        N.push(nn.x, nn.y, nn.z);
        U.push(a1 * 0.5 + 0.5, b1 * 0.5 + 0.5);
        C.push(col[0] * k, col[1] * k, col[2] * k);
      }
    }
  }
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  b.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  b.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  b.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  add(g, b, m);
  return g;
}
const BARK: [N3, N3] = [hex(0x8a5a48), hex(0x5a3430)];
function tree(sd: number, h: number, R: number, pal: Pal, bark = BARK, lean = 0): THREE.Group {
  const g = new THREE.Group();
  const r = rng(sd * 97 + 11);
  const top = h * 0.62;
  const x1 = lean + (r() - 0.5) * 0.3;
  add(g, limb([[0, -0.05, 0], [x1 * 0.2 - 0.05, top * 0.35, 0.02], [x1 * 0.7 + 0.06, top * 0.7, -0.03], [x1, top, 0]], 0.2 * R * 0.72, 0.1 * R, bark[0], bark[1], sd), WOOD);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * 6.283 + r() * 1.2 + 0.4;
    add(g, limb([[0, 0.1, 0], [Math.cos(a) * 0.2 * R, 0.03, Math.sin(a) * 0.2 * R], [Math.cos(a) * 0.36 * R, -0.05, Math.sin(a) * 0.36 * R]], 0.07 * R, 0.02, bark[0], bark[1], sd + i, 8, 7), WOOD);
  }
  const puffs: number[][] = [];
  const n = 5;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + r() * 0.5 + 0.3;
    const q = R * (0.56 + 0.14 * r());
    const [ex, ey, ez] = [x1 + Math.cos(a) * q, top + h * (0.02 + 0.12 * r()), Math.sin(a) * q * 0.72];
    add(g, limb([[x1 * 0.8, top * 0.74, 0], [x1 * 0.9 + (ex - x1) * 0.45, top * 0.9, ez * 0.4], [ex, ey, ez]], 0.075 * R, 0.03, bark[0], bark[1], sd + i * 3, 10, 7), WOOD);
    puffs.push([ex, ey + 0.1 * R, ez, R * (0.4 + 0.08 * r())]);
  }
  puffs.push([x1, top + R * 0.62, 0, R * 0.52], [x1 - R * 0.34, top + R * 0.42, 0.1, R * 0.42], [x1 + R * 0.36, top + R * 0.44, 0.05, R * 0.42], [x1 + R * 0.05, top + R * 0.18, R * 0.42, R * 0.42]);
  g.add(foliage(puffs, pal, sd));
  return g;
}
function bush(sd: number, w: number, pal: Pal): THREE.Group {
  const r = rng(sd * 31 + 5);
  const p: number[][] = [];
  for (let i = 0; i < 6; i++) p.push([(r() - 0.5) * w, 0.2 + 0.22 * r() * w, (r() - 0.5) * w * 0.5, 0.24 + 0.14 * r()]);
  p.push([0, 0.4, 0, 0.36]);
  return foliage(p, pal, sd, 0.24, 1.1);
}
function bamboo(): THREE.Group {
  const g = new THREE.Group();
  const r = rng(77);
  const puffs: number[][] = [];
  for (let i = 0; i < 9; i++) {
    const [x, z] = [(r() - 0.5) * 1.3, (r() - 0.5) * 0.7];
    const h = 2.5 + r() * 1.3;
    const l = (r() - 0.5) * 0.7 + x * 0.25;
    const c = mixc(hex(0x9ed35e), hex(0x5c9e4e), r());
    add(g, paint(tube([[x, 0, z], [x + l * 0.2, h * 0.5, z], [x + l, h, z]], 0.038, 14), c, 0.12, r, undefined, false), mat([0.6, 0.78, 0.66], [0.36, 0.56, 0.56], [0.06, 0.16, 0.1], 1.4));
    for (let k = 1; k < 7; k++) {
      const t = k / 7.2;
      add(g, paint(new THREE.TorusGeometry(0.04, 0.011, 6, 12).rotateX(Math.PI / 2).translate(x + l * t * t * 0.9 + l * 0.1 * t, h * t, z), hex(0xd6ec9a), 0.1, r, undefined, false), mat([0.6, 0.78, 0.66], [0.36, 0.56, 0.56], [0.06, 0.16, 0.1], 0.8));
    }
    puffs.push([x + l * 0.75, h * 0.86, z, 0.3], [x + l, h, z, 0.3], [x + l * 0.4 + 0.2 * (r() - 0.5), h * 0.62, z + 0.06, 0.22]);
  }
  g.add(foliage(puffs, PALS.bamboo, 4, 0.3, 0.55, false));
  return g;
}

// ---------- Tas isleri ----------
function rocks(sd: number, k: number, c: number, top: number | null, m = STONE, lava = false): THREE.Group {
  const g = new THREE.Group();
  const r = rng(sd * 53 + 9);
  const list: number[][] = [[0, 0, 0.5, 0.92], [0.52, 0.16, 0.3, 0.8], [-0.48, 0.2, 0.26, 0.8], [0.12, 0.42, 0.2, 0.7]];
  for (const [x, z, q, h] of list) {
    const b = rough(new THREE.IcosahedronGeometry(q * k, 2), 0.17, 2.2 / k, sd + x * 7);
    b.scale(1, h, 0.92);
    b.rotateY(r() * 6);
    b.translate(x * k, q * k * 0.5, z * k);
    add(g, paint(b, hex(c), 0.22, r, top === null ? undefined : hex(top)), m);
  }
  if (lava) for (let i = 0; i < 5; i++) {
    const a = r() * 3 + 0.2;
    add(g, tube([[Math.cos(a) * 0.42 * k, 0.05 * k, Math.sin(a) * 0.42 * k], [Math.cos(a + 0.2) * 0.46 * k, 0.3 * k, Math.sin(a + 0.2) * 0.44 * k], [Math.cos(a - 0.1) * 0.34 * k, 0.56 * k, Math.sin(a - 0.1) * 0.34 * k]], 0.016 * k, 8), toon({ color: 0xff8a2a, emi: [1.4, 0.5, 0.08], rim: 0, line: 0.5, ink: [0.5, 0.06, 0.02] }));
  }
  return g;
}
const brick = (w: number, h: number, d: number): THREE.BufferGeometry => new RoundedBoxGeometry(w, h, d, 1, Math.min(w, h, d) * 0.13);
/** Yikik duvar: siralar, eksik tuglalar, istenirse sivri pencere. */
function ruin(sd: number, W: number, H: number, win: boolean, c: number, moss: number, m = NIGHT): THREE.Group {
  const g = new THREE.Group();
  const r = rng(sd * 71 + 3);
  const rh = 0.24;
  const rows = Math.round(H / rh);
  const prof = (x: number): number => H * (0.62 + 0.38 * Math.sin(x * 1.7 + sd) * Math.cos(x * 3.1 + sd * 2)) + (win && Math.abs(x) < 0.95 ? H * 0.32 : 0);
  const hole = (x: number, y: number): boolean => win && y > 0.62 && (y < 1.5 ? Math.abs(x) < 0.44 : Math.hypot(Math.abs(x) + 0.36, y - 1.5) < 0.8);
  for (let j = 0; j < rows; j++) {
    const y = (j + 0.5) * rh;
    let x = -W / 2 + (j % 2 ? 0.16 : 0);
    while (x < W / 2 - 0.06) {
      const w = Math.min(0.3 + r() * 0.26, W / 2 - x);
      const mx = x + w / 2;
      if (y < prof(mx) + (r() - 0.5) * 0.22 && !hole(mx - w * 0.3, y) && !hole(mx + w * 0.3, y) && !hole(mx, y)) {
        const b = brick(w - 0.012, rh - 0.012, 0.42 + 0.05 * r());
        b.rotateY((r() - 0.5) * 0.05);
        b.translate(mx, y, (r() - 0.5) * 0.05);
        add(g, paint(b, mixc(hex(c), hex(moss), r() < 0.2 ? 0.3 * r() : 0), 0.2, r, r() < 0.4 ? hex(moss) : undefined, true), m);
      }
      x += w;
    }
  }
  if (win) for (let i = 0; i < 13; i++) {
    // Kemer taslari
    const t = i / 12;
    const s = t < 0.5 ? -1 : 1;
    const q = t < 0.5 ? t * 2 : (1 - t) * 2;
    const a = q * 1.0;
    const [x, y] = [s * (0.86 * Math.cos(a) - 0.36), 1.5 + 0.86 * Math.sin(a)];
    const b = brick(0.2, 0.17, 0.5);
    b.rotateZ(s > 0 ? a : Math.PI - a);
    b.translate(x, y, 0);
    add(g, paint(b, mixc(hex(c), [1, 1, 1], 0.16), 0.12, r), m);
  }
  for (let i = 0; i < 5; i++) {
    const b = brick(0.22 + r() * 0.14, 0.16, 0.2);
    b.rotateY(r() * 6);
    b.rotateZ((r() - 0.5) * 0.5);
    b.translate((r() - 0.5) * W * 1.05, 0.07, 0.36 + r() * 0.3);
    add(g, paint(b, hex(c), 0.2, r), m);
  }
  return g;
}
function pillar(sd: number, h: number, broken: boolean, c: number, m: THREE.ShaderMaterial, trim: THREE.ShaderMaterial | null, moss?: number): THREE.Group {
  const g = new THREE.Group();
  const r = rng(sd * 41 + 1);
  const q = (b: THREE.BufferGeometry, v = 0.08, face = true): void => void add(g, paint(b, hex(c), v, r, moss ? hex(moss) : undefined, face), m);
  q(brick(0.92, 0.2, 0.92).translate(0, 0.1, 0));
  q(lathe([[0, 0.2], [0.4, 0.2], [0.42, 0.27], [0.36, 0.33], [0.33, 0.37], [0.36, 0.41], [0.31, 0.46], [0, 0.46]], 28), 0.05, false);
  // Yivli govde
  const flute = (y0: number, y1: number, r0: number, r1: number, cut: boolean): THREE.BufferGeometry => {
    const S = 36;
    const R = 14;
    const [P, I]: [number[], number[]] = [[], []];
    for (let j = 0; j <= R; j++) for (let k = 0; k <= S; k++) {
      const a = (k / S) * 6.2832;
      const t = j / R;
      const f = 1 - 0.07 * Math.abs(Math.sin(a * 6));
      const w = (r0 + (r1 - r0) * t) * f;
      const y = y0 + (y1 - y0) * t - (cut && j === R ? 0.16 * (1 + Math.sin(a * 2 + sd) + 0.6 * Math.sin(a * 5)) : 0);
      P.push(Math.sin(a) * w, y, Math.cos(a) * w);
    }
    for (let j = 0; j < R; j++) for (let k = 0; k < S; k++) {
      const [a, b] = [j * (S + 1) + k, j * (S + 1) + k + 1];
      I.push(a, b, a + S + 1, b, b + S + 1, a + S + 1);
    }
    if (cut) {
      const o = P.length / 3;
      P.push(0, y1 - 0.14, 0);
      for (let k = 0; k < S; k++) I.push(R * (S + 1) + k, R * (S + 1) + k + 1, o);
    }
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    b.setIndex(I);
    b.computeVertexNormals();
    return b;
  };
  if (!broken) {
    q(flute(0.44, h - 0.5, 0.29, 0.25, false), 0, false);
    q(lathe([[0.25, h - 0.52], [0.3, h - 0.48], [0.27, h - 0.43], [0.34, h - 0.34], [0.44, h - 0.22], [0, h - 0.2]], 28), 0.05, false);
    q(brick(0.94, 0.2, 0.94).translate(0, h - 0.1, 0));
    if (trim) for (const y of [0.4, h - 0.46, h * 0.52]) add(g, new THREE.TorusGeometry(y > h * 0.8 ? 0.285 : 0.3, 0.035, 10, 32).rotateX(Math.PI / 2).translate(0, y, 0), trim);
    for (const [x, z] of trim ? [] : [[0.42, 0.42], [-0.42, 0.42]]) q(new THREE.ConeGeometry(0.07, 0.3, 5).rotateX(Math.PI).translate(x, h - 0.32, z));
  } else {
    q(flute(0.44, h, 0.29, 0.27, true), 0, false);
    if (trim) add(g, new THREE.TorusGeometry(0.3, 0.035, 10, 32).rotateX(Math.PI / 2).translate(0, 0.4, 0), trim);
    // Devrilen parca
    const d = flute(-0.42, 0.42, 0.28, 0.27, true);
    d.rotateZ(Math.PI / 2 + 0.08);
    d.rotateY(0.5);
    d.translate(0.95, 0.27, 0.34);
    q(d, 0, false);
    for (let i = 0; i < 5; i++) {
      const b = rough(new THREE.IcosahedronGeometry(0.08 + 0.08 * r(), 1), 0.2, 6, i);
      b.translate((r() - 0.4) * 1.5, 0.06, 0.45 + r() * 0.35);
      q(b, 0.2);
    }
  }
  return g;
}
function graves(): THREE.Group {
  const g = new THREE.Group();
  const r = rng(19);
  const one = (x: number, z: number, h: number, w: number, tilt: number, ry: number, kind: number): void => {
    const o = new THREE.Group();
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0);
    s.lineTo(w / 2, 0);
    s.lineTo(w / 2, h * 0.68);
    if (kind === 0) s.absarc(0, h * 0.68, w / 2, 0, Math.PI, false);
    else {
      s.lineTo(w * 0.32, h * 0.86);
      s.lineTo(0, h * 1.02);
      s.lineTo(-w * 0.32, h * 0.86);
      s.lineTo(-w / 2, h * 0.68);
    }
    const e = new THREE.ExtrudeGeometry(s, { depth: 0.13, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2, curveSegments: 14 });
    add(o, paint(e, hex(0x7d83a8), 0.08, r, hex(0x5a8a78)), NIGHT);
    add(o, paint(brick(w * 1.3, 0.14, 0.36).translate(0, 0.05, 0.06), hex(0x6c7298), 0.1, r, hex(0x5a8a78)), NIGHT);
    // Oyma: goz mührü
    const ln = toon({ color: 0x3a3f66, rim: 0, line: 0 });
    add(o, new THREE.TorusGeometry(w * 0.2, 0.014, 6, 24).translate(0, h * 0.66, 0.16), ln);
    add(o, new THREE.SphereGeometry(0.03, 10, 8).translate(0, h * 0.66, 0.16), ln);
    for (let i = 0; i < 3; i++) add(o, new THREE.BoxGeometry(w * (0.56 - i * 0.1), 0.022, 0.02).translate(0, h * (0.42 - i * 0.1), 0.158), ln);
    g.add(at(o, x, 0, z, -0.05, ry, tilt));
  };
  one(-0.42, 0, 0.95, 0.56, 0.1, 0.25, 0);
  one(0.4, 0.16, 0.74, 0.46, -0.13, -0.2, 1);
  return g;
}
/** Baslikli muhafiz heykeli: elleri kilicinin kabzasinda. */
function statue(c: number, m: THREE.ShaderMaterial, wings: boolean): THREE.Group {
  const g = new THREE.Group();
  const r = rng(23);
  const q = (b: THREE.BufferGeometry, v = 0.07, face = false): void => void add(g, paint(b, hex(c), v, r, undefined, face), m);
  q(brick(0.98, 0.22, 0.86).translate(0, 0.11, 0), 0.1, true);
  q(brick(0.78, 0.2, 0.68).translate(0, 0.32, 0), 0.1, true);
  const robe = lathe([[0, 0.42], [0.34, 0.42], [0.32, 0.6], [0.25, 0.95], [0.2, 1.3], [0.235, 1.58], [0.24, 1.72], [0.16, 1.84], [0, 1.88]], 40);
  const p = robe.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const a = Math.atan2(x, z);
    const k = 1 + 0.12 * Math.sin(a * 9) * Math.max(0, Math.min(1, (1.5 - y) * 1.6));
    p.setXYZ(i, x * k, y, z * k * 0.86);
  }
  robe.computeVertexNormals();
  q(robe);
  // Baslik ve golgeli yuz
  q(lathe([[0, 2.3], [0.08, 2.24], [0.17, 2.1], [0.185, 1.94], [0.2, 1.8], [0.17, 1.76]], 26).translate(0, 0, -0.02));
  add(g, new THREE.SphereGeometry(0.1, 18, 14).scale(1, 1.3, 0.5).translate(0, 1.97, 0.142), toon({ color: 0x1c1d38, rim: 0, line: 0 }));
  for (const s of [-1, 1]) {
    q(tube([[s * 0.22, 1.7, 0], [s * 0.31, 1.48, 0.12], [s * 0.16, 1.3, 0.27], [s * 0.02, 1.27, 0.33]], 0.075, 16));
    if (wings) for (let i = 0; i < 5; i++) {
      const b = new THREE.SphereGeometry(0.16, 14, 10).scale(0.42, 1.9 - i * 0.18, 0.16);
      b.rotateZ(-s * (0.35 + i * 0.3));
      b.translate(s * (0.36 + i * 0.13), 1.86 - i * 0.12, -0.2);
      q(b);
    }
  }
  const sw = blade();
  sw.scale.setScalar(0.98);
  g.add(at(sw, 0, 1.36, 0.36, 0, 0, Math.PI));
  return g;
}
function deadtree(sd: number, a: N3, b: N3, ember: boolean): THREE.Group {
  const g = new THREE.Group();
  const r = rng(sd * 37 + 5);
  const m = mat([0.6, 0.54, 0.7], [0.36, 0.3, 0.48], [0.05, 0.03, 0.08], 1.6);
  add(g, limb([[0, -0.05, 0], [-0.1, 0.7, 0], [0.12, 1.4, 0.05], [0.02, 2.1, 0]], 0.2, 0.09, a, b, sd), m);
  const br = (p: number[], d: number, l: number, w: number, k: number): void => {
    const q = [p[0] + Math.cos(d) * l * 0.5, p[1] + l * 0.32, p[2] + (r() - 0.5) * 0.2];
    const e = [p[0] + Math.cos(d) * l, p[1] + l * (0.6 + 0.3 * r()), p[2] + (r() - 0.5) * 0.4];
    add(g, limb([p, q, e], w, w * 0.25, a, b, sd + k * 7, 10, 7), m);
    if (k > 0) for (let i = 0; i < 2; i++) br(i ? e : q, d + (r() - 0.5) * 1.8, l * 0.6, w * 0.5, k - 1);
    if (ember && k === 0) add(g, new THREE.IcosahedronGeometry(0.03 + r() * 0.02, 1).translate(e[0], e[1], e[2]), toon({ color: 0xff8a2a, emi: [1.4, 0.55, 0.1], rim: 0, line: 0.6, ink: [0.5, 0.06, 0.02] }));
  };
  br([-0.06, 1.0, 0], 2.7, 0.9, 0.09, 2);
  br([0.12, 1.4, 0.05], 0.35, 1.0, 0.1, 2);
  br([0.02, 2.1, 0], 1.9, 0.8, 0.08, 2);
  br([0.02, 2.05, 0], 1.0, 0.7, 0.07, 1);
  for (let i = 0; i < 4; i++) {
    const q = (i / 4) * 6.283 + 0.4;
    add(g, limb([[0, 0.12, 0], [Math.cos(q) * 0.24, 0.05, Math.sin(q) * 0.24], [Math.cos(q) * 0.5, -0.04, Math.sin(q) * 0.5]], 0.09, 0.02, a, b, i, 8, 7), m);
  }
  return g;
}
function banner(c: number, d: number): THREE.Group {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.035, 0.045, 3, 10).translate(0, 1.5, 0), iron);
  add(g, new THREE.CylinderGeometry(0.025, 0.025, 1.05, 8).rotateZ(Math.PI / 2).translate(0, 2.72, 0.05), iron);
  add(g, new THREE.ConeGeometry(0.07, 0.3, 4).translate(0, 3.12, 0), gold);
  for (const s of [-1, 1]) add(g, new THREE.SphereGeometry(0.05, 10, 8).translate(s * 0.53, 2.72, 0.05), gold);
  const [W, H] = [22, 40];
  const p = new THREE.PlaneGeometry(0.9, 1.7, W, H);
  const q = p.getAttribute('position');
  for (let i = 0; i < q.count; i++) {
    const [x, y] = [q.getX(i), q.getY(i)];
    const t = (0.85 - y) / 1.7;
    q.setXYZ(i, x + 0.05 * Math.sin(t * 6), 2.7 - t * 1.7, 0.09 + 0.09 * t * Math.sin(x * 9 + t * 5));
  }
  p.computeVertexNormals();
  const cv = document.createElement('canvas');
  cv.width = 180;
  cv.height = 340;
  const x = cv.getContext('2d')!;
  const css = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;
  x.fillStyle = css(c);
  x.beginPath();
  x.moveTo(0, 0);
  x.lineTo(180, 0);
  const r = rng(5);
  for (let i = 0; i <= 12; i++) x.lineTo(180 - i * 15, 330 - (i % 2 ? 34 + r() * 40 : r() * 24) - (i > 4 && i < 8 ? 30 : 0));
  x.lineTo(0, 0);
  x.fill();
  x.globalCompositeOperation = 'source-atop';
  x.strokeStyle = css(d);
  x.lineWidth = 7;
  x.strokeRect(10, 6, 160, 400);
  x.beginPath();
  x.arc(90, 118, 42, 0, 7);
  x.stroke();
  x.fillStyle = css(d);
  x.beginPath();
  x.moveTo(90, 60);
  x.lineTo(104, 118);
  x.lineTo(90, 200);
  x.lineTo(76, 118);
  x.fill();
  const tx = new THREE.CanvasTexture(cv);
  tx.colorSpace = THREE.NoColorSpace;
  add(g, p, toon({ map: tx, cut: 0.5, s1: [0.62, 0.54, 0.76], s2: [0.38, 0.3, 0.54], rim: 0.2, side: THREE.DoubleSide, line: 1.5, ink: [0.06, 0.03, 0.1] }));
  g.add(at(rocks(3, 0.42, 0x6d7398, null, NIGHT), 0, 0, 0));
  return g;
}
function torii(): THREE.Group {
  const g = new THREE.Group();
  const r = rng(3);
  const red = hex(0xe8492f);
  const dark = hex(0x35313f);
  for (const s of [-1, 1]) {
    const l = new THREE.CylinderGeometry(0.15, 0.18, 3.1, 20).translate(0, 1.55, 0);
    const o = new THREE.Group();
    add(o, paint(l, red, 0.05, r, undefined, false), LACQ);
    add(o, paint(new THREE.CylinderGeometry(0.2, 0.22, 0.42, 20).translate(0, 0.21, 0), dark, 0.05, r, undefined, false), NIGHT);
    add(o, paint(new THREE.CylinderGeometry(0.19, 0.19, 0.09, 20).translate(0, 2.98, 0), dark, 0.05, r, undefined, false), NIGHT);
    g.add(at(o, s * 1.32, 0, 0, 0, 0, s * 0.045));
  }
  add(g, paint(brick(3.1, 0.2, 0.18).translate(0, 2.42, 0), red, 0.06, r), LACQ);
  for (const s of [-1, 1]) add(g, paint(brick(0.16, 0.26, 0.24).translate(s * 1.0, 2.42, 0), dark, 0.05, r), NIGHT);
  // Kivrik ust kirisler
  const beam = (y: number, w: number, h: number, d: number, up: number, c: N3, m: THREE.ShaderMaterial): void => {
    const b = new THREE.BoxGeometry(w, h, d, 24, 1, 1);
    const p = b.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / (w / 2);
      p.setXYZ(i, p.getX(i) + (p.getY(i) > 0 ? Math.sign(x) * 0.07 * Math.abs(x) : 0), p.getY(i) + y + up * x * x, p.getZ(i));
    }
    b.computeVertexNormals();
    add(g, paint(b, c, 0.04, r), m);
  };
  beam(3.08, 3.7, 0.2, 0.26, 0.12, red, LACQ);
  beam(3.27, 4.0, 0.16, 0.36, 0.16, dark, NIGHT);
  add(g, paint(brick(0.34, 0.44, 0.1).translate(0, 2.76, 0.12), hex(0xf1c04a), 0.05, r), LACQ);
  add(g, paint(brick(0.24, 0.34, 0.04).translate(0, 2.76, 0.17), hex(0x2a3a5c), 0.05, r), NIGHT);
  // Kutsal ip ve kagit seritler
  add(g, paint(tube([[-1.22, 2.24, 0.14], [-0.6, 2.02, 0.2], [0, 1.95, 0.22], [0.6, 2.02, 0.2], [1.22, 2.24, 0.14]], 0.05, 40), hex(0xe9d6a0), 0.1, r, undefined, false), WOOD);
  for (const x of [-0.78, -0.26, 0.26, 0.78]) for (let i = 0; i < 3; i++) add(g, paint(new THREE.PlaneGeometry(0.13, 0.15).rotateY(0.2).translate(x + (i % 2 ? 0.05 : -0.01), 1.9 - i * 0.13 + Math.abs(x) * 0.1, 0.23), [1, 1, 1], 0.04, r), mat([0.78, 0.82, 0.94], [0.6, 0.66, 0.84], [0.2, 0.2, 0.3], 1, { side: THREE.DoubleSide }));
  return g;
}
function arch(): THREE.Group {
  const g = new THREE.Group();
  const r = rng(31);
  g.add(at(pillar(5, 3.2, false, 0xf0f3fb, MARBLE, SHINY), -1.15, 0, 0));
  g.add(at(pillar(6, 2.5, true, 0xf0f3fb, MARBLE, SHINY), 1.15, 0, 0));
  for (let i = 0; i < 9; i++) {
    const a = Math.PI - 0.12 - i * 0.2;
    const b = brick(0.36, 0.3, 0.5);
    b.rotateZ(a - Math.PI / 2 + Math.PI / 2);
    b.translate(Math.cos(a) * 1.18, 3.2 + Math.sin(a) * 1.0, 0);
    add(g, paint(b, i % 3 === 1 ? hex(0xf2c456) : hex(0xeef2fb), 0.06, r), MARBLE);
  }
  return g;
}
function crystals(c: number, d: number, sd: number, k = 1): THREE.Group {
  const g = new THREE.Group();
  const r = rng(sd * 61 + 13);
  const m = toon({ vcol: true, s1: [0.6, 0.76, 0.98], s2: [0.42, 0.56, 0.92], rim: 0.9, emi: hex(d).map((x) => x * 0.22) as N3, line: 1.5, ink: [0.06, 0.12, 0.34] });
  for (let i = 0; i < 8; i++) {
    const a = r() * 6.283;
    const q = i === 0 ? 0 : 0.18 + r() * 0.3;
    const h = i === 0 ? 1.5 : 0.5 + r() * 0.75;
    const w = i === 0 ? 0.22 : 0.09 + r() * 0.08;
    const b = new THREE.CylinderGeometry(w * 0.86, w * 0.7, h, 6, 1);
    const t = new THREE.ConeGeometry(w * 0.86, w * 1.7, 6, 1).translate(0, h / 2 + w * 0.85, 0);
    for (const e of [b, t]) {
      e.translate(0, h / 2, 0);
      e.rotateZ(-Math.cos(a) * q * 1.1);
      e.rotateX(Math.sin(a) * q * 0.9);
      e.scale(k, k, k);
      e.translate(Math.cos(a) * q * 0.7 * k, -0.04, Math.sin(a) * q * 0.6 * k);
      add(g, paint(e, mixc(hex(c), [1, 1, 1], r() * 0.3), 0.3, r), m);
    }
  }
  return g;
}
function spire(sd: number): THREE.Group {
  const g = new THREE.Group();
  const r = rng(sd * 83 + 1);
  for (const [x, z, h, w] of [[0, 0, 2.7, 0.56], [0.55, 0.12, 1.5, 0.36], [-0.5, 0.2, 1.1, 0.34], [0.15, 0.42, 0.7, 0.28]]) {
    const b = rough(new THREE.ConeGeometry(w, h, 7, 9).translate(0, h / 2 - 0.05, 0), 0.09, 2.6, sd + x);
    b.rotateZ(-x * 0.22);
    b.rotateY(r() * 3);
    b.translate(x, 0, z);
    add(g, paint(b, hex(0x554c60), 0.26, r), ROCK);
  }
  const m = toon({ color: 0xff7a22, emi: [1.5, 0.5, 0.06], rim: 0, line: 0.5, ink: [0.5, 0.06, 0.02] });
  for (const p of [[[0.12, 0.05, 0.56], [0.2, 0.5, 0.46], [0.02, 0.95, 0.36], [0.1, 1.4, 0.24]], [[-0.24, 0.1, 0.48], [-0.12, 0.6, 0.44], [-0.2, 0.9, 0.32]], [[0.6, 0.05, 0.46], [0.66, 0.4, 0.36], [0.56, 0.75, 0.26]]]) add(g, tube(p, 0.022, 12), m);
  return g;
}
function giantRibs(): THREE.Group {
  const g = new THREE.Group();
  const r = rng(17);
  const c = hex(0xe2d6bf);
  add(g, limb([[-1.5, 0.14, -0.35], [-0.6, 0.26, -0.36], [0.5, 0.24, -0.36], [1.5, 0.1, -0.35]], 0.13, 0.08, c, hex(0xb8a48e), 3, 26, 9), BONE);
  for (let i = 0; i < 6; i++) {
    const x = -1.2 + i * 0.46;
    const h = 1.75 * Math.sin(((i + 1.2) / 8) * Math.PI) + 0.2;
    for (const s of [-1, 1]) {
      if (i === 4 && s > 0) {
        add(g, limb([[x, 0.2, -0.3], [x + 0.05, h * 0.5, 0.1], [x + 0.1, h * 0.62, 0.2]], 0.075, 0.05, c, hex(0xb8a48e), i, 12, 8), BONE);
        continue;
      }
      const z = s > 0 ? 0.62 : -0.98;
      add(g, limb([[x, 0.2, -0.35 + s * 0.05], [x + 0.03, h * 0.72, z * 0.72], [x + 0.1, h * 1.0, z * 0.86], [x + 0.2, h * 1.16, z * 0.62]], 0.085, 0.02, c, hex(0xb8a48e), i + s, 18, 8), BONE);
    }
  }
  void r;
  return g;
}
function giantSkull(): THREE.Group {
  const g = new THREE.Group();
  const s = skull(1);
  s.scale.setScalar(5.6);
  g.add(at(s, 0, 0.52, 0, -0.62, 0.22, 0.06));
  const c = hex(0x8a7466);
  for (const k of [-1, 1]) add(g, limb([[k * 0.42, 0.86, 0], [k * 0.86, 1.12, -0.05], [k * 1.12, 1.56, 0.06], [k * 1.0, 1.96, 0.16]], 0.17, 0.02, hex(0xb09a86), c, 5 + k, 20, 9), BONE);
  return g;
}
function cage(): THREE.Group {
  const g = new THREE.Group();
  const r = rng(29);
  add(g, limb([[0, -0.05, 0], [0.04, 1.2, 0], [-0.04, 2.6, 0]], 0.09, 0.07, hex(0x6a4a42), hex(0x3f2b2c), 3, 16, 8), WOOD);
  add(g, limb([[-0.02, 2.45, 0], [0.5, 2.56, 0], [0.95, 2.5, 0]], 0.06, 0.05, hex(0x6a4a42), hex(0x3f2b2c), 4, 10, 8), WOOD);
  add(g, tube([[0.82, 2.5, 0], [0.82, 2.2, 0]], 0.022, 6), iron);
  add(g, lathe([[0, 2.24], [0.12, 2.2], [0.34, 2.02], [0.38, 1.98], [0.34, 1.96], [0, 1.98]], 20).translate(0.82, 0, 0), iron);
  add(g, lathe([[0, 1.02], [0.36, 1.02], [0.38, 1.06], [0.36, 1.1], [0, 1.1]], 20).translate(0.82, 0, 0), iron);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.283;
    add(g, new THREE.CylinderGeometry(0.016, 0.016, 0.92, 6).translate(0.82 + Math.cos(a) * 0.34, 1.54, Math.sin(a) * 0.34), iron);
  }
  g.add(at(skull(1.1), 0.82, 1.2, 0.05, -0.2, 0.5, 0.3));
  g.add(at(rocks(8, 0.4, 0x5a4f62, null, ROCK), 0, 0, 0));
  void r;
  return g;
}

// ---------- Kamp ve ilgi noktalari ----------
function camp(): THREE.Group {
  const g = new THREE.Group();
  const r = rng(47);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 6.283;
    const b = rough(new THREE.IcosahedronGeometry(0.13 + r() * 0.04, 1), 0.18, 5, i).scale(1, 0.75, 1).translate(Math.cos(a) * 0.52, 0.07, Math.sin(a) * 0.52);
    add(g, paint(b, hex(0xa9aab6), 0.2, r), STONE);
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 6.283 + 0.3;
    add(g, limb([[Math.cos(a) * 0.42, 0.06, Math.sin(a) * 0.42], [Math.cos(a) * 0.2, 0.2, Math.sin(a) * 0.2], [Math.cos(a) * -0.05, 0.36, Math.sin(a) * -0.05]], 0.07, 0.055, hex(0x8a5a40), hex(0x4a2c26), i, 8, 8), WOOD);
  }
  add(g, new THREE.CircleGeometry(0.5, 24).rotateX(-Math.PI / 2).translate(0, 0.02, 0), toon({ color: 0x2c2430, rim: 0, line: 0 }));
  const coal = toon({ color: 0xff7a1c, emi: [1.1, 0.42, 0.08], rim: 0, line: 0.6, ink: [0.5, 0.1, 0.02] });
  for (let i = 0; i < 16; i++) {
    const a = r() * 6.28;
    const q = Math.sqrt(r()) * 0.3;
    add(g, new THREE.DodecahedronGeometry(0.05 + r() * 0.03, 0).translate(Math.cos(a) * q, 0.06 + r() * 0.05, Math.sin(a) * q), coal);
  }
  return g;
}
/** Diyar kapisi: run oyulu tas halka. Icindeki girdap oyunda doner. */
function gate(c: number, d: number): THREE.Group {
  const g = new THREE.Group();
  const r = rng(59);
  const n = 18;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + Math.PI / 2;
    const y = 1.72 + Math.sin(a) * 1.42;
    if (y < 0.24) continue;
    const big = i % 3 === 0;
    const b = brick(big ? 0.5 : 0.42, 0.52, big ? 0.56 : 0.44);
    b.rotateZ(a);
    b.translate(Math.cos(a) * 1.42, y, 0);
    add(g, paint(b, mixc(hex(c), [1, 1, 1], big ? 0.12 : 0), 0.14, r), STONE);
    if (big) add(g, new THREE.OctahedronGeometry(0.1).scale(1, 1, 0.5).translate(Math.cos(a) * 1.42, y, 0.29), toon({ color: d, emi: hex(d).map((x) => x * 0.8) as N3, rim: 0, line: 0.8, ink: [0.04, 0.12, 0.22] }));
  }
  add(g, paint(brick(3.4, 0.24, 1.0).translate(0, 0.12, 0.1), hex(c), 0.12, r), STONE);
  add(g, paint(brick(2.8, 0.2, 0.86).translate(0, 0.32, 0.02), mixc(hex(c), [1, 1, 1], 0.1), 0.12, r), STONE);
  return g;
}
function chest(open: boolean): THREE.Group {
  const g = new THREE.Group();
  const r = rng(67);
  const w = hex(0x9a5a34);
  for (let i = 0; i < 4; i++) add(g, paint(brick(0.96, 0.13, 0.62).translate(0, 0.08 + i * 0.125, 0), mixc(w, hex(0x6a3a24), r() * 0.6), 0.1, r), WOOD);
  for (const x of [-0.44, 0, 0.44]) add(g, new RoundedBoxGeometry(0.1, 0.54, 0.68, 2, 0.02).translate(x, 0.28, 0), gold);
  const lid = new THREE.Group();
  const q = new THREE.CylinderGeometry(0.31, 0.31, 0.96, 24, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(0);
  q.rotateX(-Math.PI / 2);
  add(lid, paint(q.scale(1, 0.86, 1), w, 0.1, r, undefined, false), mat([0.66, 0.56, 0.66], [0.42, 0.33, 0.46], [0.09, 0.05, 0.07], 1.6, { side: THREE.DoubleSide }));
  for (const x of [-0.44, 0, 0.44]) add(lid, new THREE.TorusGeometry(0.315, 0.035, 8, 24, Math.PI).rotateY(Math.PI / 2).scale(1.5, 0.86, 1).translate(x, 0, 0), gold);
  lid.position.set(0, 0.55, open ? -0.3 : 0);
  if (open) {
    lid.rotation.x = -1.15;
    lid.position.y = 0.72;
  }
  g.add(lid);
  add(g, new RoundedBoxGeometry(0.2, 0.24, 0.08, 2, 0.02).translate(0, open ? 0.42 : 0.52, 0.34), gold);
  if (!open) add(g, new THREE.OctahedronGeometry(0.06).translate(0, 0.52, 0.4), toon({ color: 0x4fe0f5, emi: [0.1, 0.5, 0.6], rim: 0, line: 0.8, ink: [0.02, 0.1, 0.2] }));
  else {
    add(g, new THREE.BoxGeometry(0.84, 0.04, 0.5).translate(0, 0.5, 0), toon({ color: 0xffd45a, emi: [0.7, 0.45, 0.06], rim: 0, line: 0 }));
    for (let i = 0; i < 16; i++) add(g, new THREE.CylinderGeometry(0.06, 0.06, 0.02, 12).rotateX(r() * 1.2).rotateZ(r() * 1.2).translate((r() - 0.5) * 0.7, 0.54 + r() * 0.05, (r() - 0.5) * 0.4), SHINY);
  }
  return g;
}
function spring(): THREE.Group {
  const g = new THREE.Group();
  const r = rng(73);
  add(g, paint(lathe([[0, 0], [0.86, 0], [0.88, 0.12], [0.78, 0.2], [0.74, 0.34], [0.84, 0.44], [0.82, 0.52], [0.7, 0.52], [0.66, 0.38], [0, 0.36]], 8), hex(0xc4c8d6), 0.1, r, undefined, true), STONE);
  add(g, new THREE.CircleGeometry(0.68, 32).rotateX(-Math.PI / 2).translate(0, 0.44, 0), toon({ color: 0x62e8f2, emi: [0.12, 0.5, 0.56], rim: 0, line: 0 }));
  add(g, paint(lathe([[0, 0.4], [0.16, 0.4], [0.1, 0.56], [0.08, 0.86], [0.14, 0.94], [0.3, 1.02], [0.32, 1.08], [0.26, 1.08], [0, 1.02]], 20), hex(0xd2d6e2), 0.05, r, undefined, false), STONE);
  add(g, new THREE.CircleGeometry(0.25, 24).rotateX(-Math.PI / 2).translate(0, 1.07, 0), toon({ color: 0x9ff6ff, emi: [0.2, 0.6, 0.66], rim: 0, line: 0 }));
  const w = toon({ color: 0xc8fbff, emi: [0.3, 0.6, 0.66], rim: 0, line: 0 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.283 + 0.5;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    add(g, tube([[c * 0.26, 1.08, s * 0.26], [c * 0.38, 1.0, s * 0.38], [c * 0.46, 0.7, s * 0.46], [c * 0.5, 0.45, s * 0.5]], 0.026, 12), w);
  }
  add(g, new THREE.OctahedronGeometry(0.13).scale(0.8, 1.5, 0.8).translate(0, 1.36, 0), toon({ color: 0x7df3ff, emi: [0.2, 0.6, 0.66], rim: 0.4, line: 1.2, ink: [0.04, 0.2, 0.3] }));
  return g;
}
function altar(on: boolean): THREE.Group {
  const g = new THREE.Group();
  const r = rng(79);
  const c = hex(0x5b5876);
  add(g, paint(brick(1.3, 0.2, 1.1).translate(0, 0.1, 0), c, 0.12, r), NIGHT);
  add(g, paint(brick(0.98, 0.2, 0.84).translate(0, 0.3, 0), c, 0.12, r), NIGHT);
  const o = new THREE.CylinderGeometry(0.2, 0.36, 1.9, 4, 1).rotateY(Math.PI / 4).translate(0, 1.33, 0);
  add(g, paint(o, hex(0x4a4768), 0.1, r), NIGHT);
  add(g, paint(new THREE.ConeGeometry(0.2, 0.32, 4).rotateY(Math.PI / 4).translate(0, 2.44, 0), hex(0x4a4768), 0.1, r), NIGHT);
  const k = on ? toon({ color: 0xff5a8a, emi: [1.2, 0.25, 0.5], rim: 0, line: 0 }) : toon({ color: 0x8f7ad8, emi: [0.2, 0.14, 0.5], rim: 0, line: 0 });
  for (let i = 0; i < 4; i++) {
    const y = 0.72 + i * 0.36;
    const z = 0.255 - i * 0.032;
    add(g, new THREE.TorusGeometry(0.085 - i * 0.008, 0.016, 6, i % 2 ? 4 : 18).rotateX(-0.085).translate(0, y, z), k);
    add(g, new THREE.BoxGeometry(0.016, 0.14, 0.016).rotateX(-0.085).translate(0, y + 0.02, z), k);
  }
  add(g, new THREE.OctahedronGeometry(0.15).scale(0.8, 1.4, 0.8).translate(0, 2.86, 0), k);
  return g;
}
function tent(): THREE.Group {
  const g = new THREE.Group();
  const r = rng(89);
  const m = mat([0.62, 0.62, 0.84], [0.4, 0.38, 0.66], [0.05, 0.06, 0.16], 1.7, { side: THREE.DoubleSide });
  const N = 48;
  const [P, C, I]: [number[], number[], number[]] = [[], [], []];
  // Konik cadir: on yuzu aralik
  for (let j = 0; j <= 8; j++) for (let i = 0; i <= N; i++) {
    const a = 0.42 + (i / N) * (6.283 - 0.84);
    const t = j / 8;
    const w = 1.35 * Math.pow(1 - t, 0.86) + 0.05;
    const f = 1 + 0.05 * Math.cos(a * 8) * (1 - t);
    P.push(Math.sin(a) * w * f, t * 2.2, Math.cos(a) * w * f);
    C.push(...(Math.floor((i / N) * 8) % 2 ? hex(0x3f63b4) : hex(0xeaf0fb)));
  }
  for (let j = 0; j < 8; j++) for (let i = 0; i < N; i++) {
    const [a, b] = [j * (N + 1) + i, j * (N + 1) + i + 1];
    I.push(a, b, a + N + 1, b, b + N + 1, a + N + 1);
  }
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  b.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  b.setIndex(I);
  b.computeVertexNormals();
  // Serit renkleri keskin: her yuz tek renk
  const q = b.toNonIndexed();
  const cl = q.getAttribute('color');
  for (let f = 0; f < I.length / 6; f++) {
    const c = Math.floor(((f % N) / N) * 12) % 2 ? hex(0x3a5fb6) : hex(0xeaf0fb);
    for (let k = 0; k < 6; k++) cl.setXYZ(f * 6 + k, c[0], c[1], c[2]);
  }
  add(g, q, m);
  add(g, new THREE.CylinderGeometry(0.03, 0.03, 2.6, 8).translate(0, 1.3, 0), WOOD.clone());
  add(g, new THREE.SphereGeometry(0.07, 12, 10).translate(0, 2.62, 0), SHINY);
  add(g, new THREE.CircleGeometry(1.2, 24).rotateX(-Math.PI / 2).translate(0, 0.02, 0), toon({ color: 0x2a2440, rim: 0, line: 0 }));
  void r;
  return g;
}

/** Yola dizilen yassi taslar; `glow` catlagi, `trim` altin kenari */
function slabs(sd: number, c: number, m: THREE.ShaderMaterial, kind: 'round' | 'flag' | 'disc' | 'basalt'): THREE.Group {
  const g = new THREE.Group();
  const r = rng(sd * 43 + 17);
  const list: number[][] = [[-0.36, 0.1, 0.36], [0.34, -0.12, 0.4], [0.02, 0.62, 0.26], [-0.1, -0.56, 0.28], [0.72, 0.42, 0.2], [-0.78, -0.36, 0.2]];
  for (const [x, z, q] of list) {
    const n = kind === 'round' || kind === 'disc' ? 22 : kind === 'flag' ? 5 : 7;
    const s = new THREE.Shape();
    const o = r() * 6;
    for (let i = 0; i < n; i++) {
      const a = o + (i / n) * 6.283 + (kind === 'round' || kind === 'disc' ? 0 : (r() - 0.5) * 0.5);
      const k = q * (kind === 'disc' ? 1 : kind === 'round' ? 1 + 0.09 * Math.sin(a * 2 + sd + x * 5) + 0.05 * Math.sin(a * 3 + z * 7) : 0.86 + 0.24 * r());
      if (i) s.lineTo(Math.cos(a) * k * 1.12, Math.sin(a) * k);
      else s.moveTo(Math.cos(a) * k * 1.12, Math.sin(a) * k);
    }
    const e = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 });
    e.rotateX(-Math.PI / 2).translate(x, -0.03, z);
    add(g, paint(e, mixc(hex(c), [1, 1, 1], r() * 0.12), 0.1, r), m);
    if (kind === 'disc') add(g, new THREE.TorusGeometry(q * 0.74, 0.018, 6, 30).rotateX(-Math.PI / 2).scale(1.12, 1, 1).translate(x, 0.052, z), SHINY);
    if (kind === 'basalt' && r() < 0.6) add(g, tube([[x - q * 0.6, 0.05, z + q * 0.2], [x, 0.055, z - q * 0.12], [x + q * 0.55, 0.05, z + q * 0.16]], 0.014, 8), toon({ color: 0xff7a22, emi: [1.4, 0.45, 0.06], rim: 0, line: 0 }));
  }
  return g;
}
const SLAB = mat([0.8, 0.82, 0.9], [0.6, 0.62, 0.78], [0.1, 0.12, 0.16], 1.1);

Object.assign(SETS, {
  path_g1: () => slabs(3, 0x9fa79a, SLAB, 'round'),
  path_g2: () => slabs(8, 0x97a092, SLAB, 'round'),
  path_k1: () => slabs(4, 0x6d6f9c, SLAB, 'flag'),
  path_k2: () => slabs(9, 0x64668f, SLAB, 'flag'),
  path_s1: () => slabs(5, 0xe6ecf8, SLAB, 'disc'),
  path_s2: () => slabs(12, 0xdde6f6, SLAB, 'disc'),
  path_a1: () => slabs(6, 0x3a3340, SLAB, 'basalt'),
  path_a2: () => slabs(13, 0x342e3a, SLAB, 'basalt'),

  sakura1: () => tree(4, 3.9, 1.5, PALS.sakura),
  sakura2: () => tree(9, 3.2, 1.25, PALS.sakura, BARK, 0.35),
  green1: () => tree(14, 3.5, 1.35, PALS.green),
  bush1: () => bush(3, 1.0, PALS.bush),
  bush2: () => bush(8, 0.7, PALS.sakura),
  bamboo,
  rock1: () => rocks(2, 0.95, 0xb4b6bc, 0x86b45c),
  rock2: () => rocks(7, 0.6, 0xaeb0ba, 0x86b45c),
  torii,
  pillar1: () => pillar(1, 3.3, false, 0x8f94bc, NIGHT, null),
  pillar2: () => pillar(2, 1.7, true, 0x8a90b8, NIGHT, null),
  ruin1: () => ruin(3, 3.1, 1.9, true, 0x8287b0, 0x4f8a78),
  ruin2: () => ruin(8, 2.5, 1.25, false, 0x7c82ac, 0x4f8a78),
  graves,
  statue1: () => statue(0x9298c0, NIGHT, false),
  dead1: () => deadtree(3, hex(0x6c6488), hex(0x3c3658), false),
  night1: () => tree(21, 3.4, 1.3, PALS.night, [hex(0x5a5078), hex(0x352e52)]),
  banner1: () => banner(0x5a2a8c, 0xe9b64f),
  column1: () => pillar(3, 3.5, false, 0xf0f3fb, MARBLE, SHINY),
  column2: () => pillar(4, 1.6, true, 0xeef2fb, MARBLE, SHINY),
  arch1: arch,
  crystal1: () => crystals(0x7fd8ff, 0x3aa8ff, 3),
  crystal2: () => crystals(0xb89aff, 0x7a5aff, 6, 0.75),
  statue2: () => statue(0xf0f3fb, MARBLE, true),
  white1: () => tree(27, 3.6, 1.4, PALS.gold, [hex(0xd8dcf0), hex(0x9aa4d0)]),
  spire1: () => spire(2),
  rock3: () => rocks(4, 0.9, 0x5a5066, null, ROCK, true),
  dead2: () => deadtree(6, hex(0x4a3c44), hex(0x241c26), true),
  ribs1: giantRibs,
  skull1: giantSkull,
  cage1: cage,
  red1: () => tree(33, 3.5, 1.35, PALS.red, [hex(0x5a3a3c), hex(0x34202a)]),
  banner2: () => banner(0x9a1c2c, 0xffb84a),
  camp1: camp,
  gate1: () => gate(0xaab0c8, 0x5fe0f5),
  chest1: () => chest(false),
  chest1_x: () => chest(true),
  spring1: spring,
  altar1: () => altar(false),
  altar1_x: () => altar(true),
  tent1: tent,
});
