// Esya simgeleri: 4 yuva x 3 esya, uc boyutlu kurulur ve tek sayfaya basilir.
import * as THREE from 'three';
import { add, lathe, tube } from './build';
import { hornGeo } from './fiend';
import { G, ShadowPass, toon } from './toon';

type N3 = [number, number, number];
const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): T => {
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  return o;
};
const metal = (a: N3, b: N3, c: N3, d: N3, ink: N3, line = 2.1): THREE.ShaderMaterial => toon({ metal: [a, b, c, d], rim: 0.35, side: THREE.DoubleSide, line, ink });
const GOLD = metal([0.5, 0.28, 0.1], [0.84, 0.56, 0.2], [1, 0.85, 0.42], [1.15, 1.1, 0.85], [0.2, 0.09, 0.04], 1.9);
const STEEL = metal([0.3, 0.38, 0.6], [0.56, 0.66, 0.88], [0.86, 0.93, 1.05], [1.25, 1.3, 1.35], [0.07, 0.1, 0.24]);
const DARK = metal([0.09, 0.07, 0.15], [0.19, 0.15, 0.28], [0.36, 0.3, 0.48], [0.8, 0.7, 0.95], [0.03, 0.02, 0.06]);
const WHITE = toon({ color: 0xf3f6ff, s1: [0.72, 0.78, 0.96], s2: [0.5, 0.58, 0.84], rim: 0.4, line: 2.1, side: THREE.DoubleSide, ink: [0.12, 0.16, 0.34] });
const BONE = toon({ color: 0xf0e2c6, s1: [0.74, 0.62, 0.64], s2: [0.5, 0.38, 0.46], rim: 0.4, line: 2.1, side: THREE.DoubleSide, ink: [0.16, 0.08, 0.1] });
const LEATHER = toon({ color: 0x8a5030, s1: [0.66, 0.54, 0.62], s2: [0.42, 0.32, 0.42], rim: 0.3, line: 2.1, side: THREE.DoubleSide, ink: [0.12, 0.05, 0.04] });
const NAVY = toon({ color: 0x2c4a9a, s1: [0.6, 0.6, 0.8], s2: [0.36, 0.36, 0.6], rim: 0.5, line: 2.1, side: THREE.DoubleSide, ink: [0.04, 0.06, 0.18] });
const FUR = toon({ color: 0xf2e6d2, s1: [0.76, 0.68, 0.72], s2: [0.54, 0.46, 0.54], rim: 0.4, line: 1.8, side: THREE.DoubleSide, ink: [0.2, 0.12, 0.12] });
const gem = (c: number, e: N3): THREE.ShaderMaterial => toon({ color: c, s1: [0.7, 0.6, 0.8], s2: [0.45, 0.35, 0.6], emi: e, rim: 0.8, line: 1.6, side: THREE.DoubleSide, ink: [0.05, 0.03, 0.1] });
const CYAN = gem(0x59e6ff, [0.12, 0.5, 0.62]);
const RED = gem(0xff3b46, [0.6, 0.06, 0.08]);
const VIO = gem(0xa45cff, [0.34, 0.1, 0.62]);
const GREEN = gem(0x5af0a0, [0.1, 0.5, 0.25]);
const AMBER = gem(0xffb02a, [0.6, 0.28, 0.03]);
const flat = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
  const q = g.index ? g.toNonIndexed() : g;
  q.computeVertexNormals();
  return q;
};
const cut = (r: number, h = 1.35, d = 0.7): THREE.BufferGeometry => flat(new THREE.OctahedronGeometry(r, 1).scale(1, h, d));
const ex = (s: THREE.Shape, depth: number, b = 0.012, seg = 2): THREE.BufferGeometry => {
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: seg, curveSegments: 20 });
  g.translate(0, 0, -depth / 2);
  return g;
};
const shape = (f: (s: THREE.Shape) => void): THREE.Shape => {
  const s = new THREE.Shape();
  f(s);
  s.closePath();
  return s;
};
/** Ortasi kabarik, kenarlari keskin namlu: yandan cizilen iki egri arasi. */
function edge(L: (t: number) => [number, number], R: (t: number) => [number, number], th: number, n = 34, ridge = 0.45): THREE.BufferGeometry {
  const P: number[] = [];
  const I: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const [a, b] = [L(t), R(t)];
    const w = Math.hypot(a[0] - b[0], a[1] - b[1]);
    const k = th * Math.min(1, w / 0.06);
    const m = [a[0] + (b[0] - a[0]) * ridge, a[1] + (b[1] - a[1]) * ridge];
    P.push(a[0], a[1], 0, m[0], m[1], k, b[0], b[1], 0, m[0], m[1], -k);
  }
  for (let i = 0; i < n; i++)
    for (let k = 0; k < 4; k++) {
      const a = i * 4 + k;
      const b = i * 4 + ((k + 1) % 4);
      I.push(a, b, a + 4, b, b + 4, a + 4);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  return flat(g);
}
const grip = (g: THREE.Group, m: THREE.ShaderMaterial, len = 0.24): void => {
  add(g, new THREE.CylinderGeometry(0.024, 0.028, len, 12).translate(0, -len / 2, 0), m);
  for (let i = 0; i < 4; i++) add(g, new THREE.TorusGeometry(0.028, 0.007, 6, 16).rotateX(Math.PI / 2 + 0.35).translate(0, -0.035 - i * (len / 4.6), 0), GOLD);
};

// ---------- kiliclar ----------
function moon(): THREE.Group {
  const g = new THREE.Group();
  // Hilal gibi kivrilan namlu
  const c = (t: number): [number, number] => [0.2 * Math.sin(t * 2.3) * t, 0.03 + t * 0.86];
  add(g, edge((t) => { const [x, y] = c(t); return [x - 0.058 * (1 - Math.pow(t, 3)) , y]; }, (t) => { const [x, y] = c(t); return [x + 0.05 * (1 - Math.pow(t, 2.4)), y - 0.0]; }, 0.02), STEEL);
  // Balcak: ay
  const m = new THREE.Shape();
  m.absarc(0, 0.11, 0.17, Math.PI * 1.06, Math.PI * 1.94, false);
  m.absarc(0, 0.17, 0.185, Math.PI * 1.86, Math.PI * 1.14, true);
  add(g, ex(m, 0.03, 0.012), GOLD);
  add(g, cut(0.045, 1.2, 0.9).translate(0, -0.03, 0.02), CYAN);
  const h = new THREE.Group();
  grip(h, NAVY);
  g.add(at(h, 0, -0.05, 0));
  add(g, cut(0.036, 1.3, 1).translate(0, -0.33, 0), CYAN);
  return g;
}
function fang(): THREE.Group {
  const g = new THREE.Group();
  // Disli kemik namlu
  const s = shape((q) => {
    q.moveTo(-0.075, 0.02);
    q.lineTo(-0.1, 0.16);
    q.lineTo(-0.082, 0.5);
    q.quadraticCurveTo(-0.05, 0.72, 0.1, 0.88);
    q.lineTo(0.092, 0.7);
    for (let i = 0; i < 5; i++) {
      const y = 0.66 - i * 0.115;
      q.lineTo(0.135 - i * 0.004, y - 0.02);
      q.lineTo(0.082, y - 0.085);
    }
    q.lineTo(0.07, 0.02);
  });
  add(g, ex(s, 0.02, 0.018, 1), BONE);
  add(g, edge((t) => [-0.05 + 0.06 * t * t, 0.06 + t * 0.56], (t) => [0.0 + 0.045 * t, 0.06 + t * 0.56], 0.036, 16), DARK);
  // Kurt basi balcak: iki kulak boynuz
  for (const k of [-1, 1]) add(g, hornGeo([[k * 0.03, 0, 0], [k * 0.13, 0.0, 0], [k * 0.19, 0.075, 0], [k * 0.17, 0.15, 0]], 0.034, [0.96, 0.9, 0.78], [0.5, 0.36, 0.34], 0, 0), BONE);
  add(g, new THREE.SphereGeometry(0.058, 18, 14).scale(1.1, 0.85, 0.9), DARK);
  add(g, cut(0.034, 1.1, 0.9).translate(0, 0.0, 0.05), RED);
  const h = new THREE.Group();
  grip(h, LEATHER);
  g.add(at(h, 0, -0.04, 0));
  add(g, new THREE.ConeGeometry(0.035, 0.09, 6).rotateX(Math.PI).translate(0, -0.33, 0), BONE);
  return g;
}
function storm(): THREE.Group {
  const g = new THREE.Group();
  // Genis pala: ucu ikiye ayrilan simsek
  const s = shape((q) => {
    q.moveTo(-0.05, 0.03);
    q.quadraticCurveTo(-0.075, 0.36, -0.15, 0.62);
    q.lineTo(-0.045, 0.6);
    q.lineTo(-0.085, 0.86);
    q.lineTo(0.05, 0.66);
    q.quadraticCurveTo(0.16, 0.42, 0.075, 0.03);
  });
  add(g, ex(s, 0.018, 0.02, 1), STEEL);
  const z = shape((q) => {
    q.moveTo(0.0, 0.08);
    q.lineTo(0.045, 0.26);
    q.lineTo(0.005, 0.28);
    q.lineTo(0.035, 0.47);
    q.lineTo(-0.045, 0.24);
    q.lineTo(-0.005, 0.22);
    q.lineTo(-0.03, 0.08);
  });
  add(g, ex(z, 0.07, 0.004, 1), AMBER);
  for (const k of [-1, 1]) add(g, ex(shape((q) => { q.moveTo(0, 0.035); q.lineTo(k * 0.12, 0.05); q.lineTo(k * 0.2, 0.1); q.lineTo(k * 0.165, 0.0); q.lineTo(k * 0.19, -0.03); q.lineTo(k * 0.05, -0.045); q.lineTo(0, -0.04); }), 0.028, 0.012), GOLD);
  add(g, cut(0.046, 1.1, 0.9).translate(0, 0, 0.03), VIO);
  const h = new THREE.Group();
  grip(h, DARK);
  g.add(at(h, 0, -0.04, 0));
  add(g, cut(0.036, 1.1, 1).translate(0, -0.32, 0), VIO);
  return g;
}

const PINK = gem(0xff7fb4, [0.5, 0.12, 0.28]);
const bez = (a: number[], c: number[], b: number[], t: number): [number, number] => {
  const q = 1 - t;
  return [q * q * a[0] + 2 * q * t * c[0] + t * t * b[0], q * q * a[1] + 2 * q * t * c[1] + t * t * b[1]];
};
const hoop = (g: THREE.Group, y: number, r = 0.03, h = 0.034, m = GOLD): void => void add(g, new THREE.CylinderGeometry(r, r, h, 16).translate(0, y, 0), m);
/** Kiraz Katanasi: ince namlu, cicek balcak, savrulan yapraklar */
function petal(): THREE.Group {
  const g = new THREE.Group();
  const x = (t: number): number => 0.17 * t * t;
  const y = (t: number): number => 0.07 + t * 0.98;
  const tip = (t: number): number => 0.07 * Math.pow(Math.max(0, (t - 0.88) / 0.12), 1.5);
  add(g, edge((t) => [x(t) - 0.038, y(t)], (t) => [x(t) + 0.034 - tip(t), y(t)], 0.018, 30, 0.35), STEEL);
  add(g, edge((t) => [x(t) + 0.012 - tip(t) * 0.7, y(t)], (t) => [x(t) + 0.037 - tip(t), y(t)], 0.021, 30), PINK);
  add(g, new THREE.CylinderGeometry(0.04, 0.036, 0.07, 6).scale(1, 1, 0.7).translate(0, 0.075, 0), GOLD);
  const f = new THREE.Shape();
  for (let i = 0; i <= 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const r = 0.095 + 0.045 * Math.pow(Math.abs(Math.cos(a * 2.5)), 0.7);
    if (i) f.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else f.moveTo(r, 0);
  }
  add(g, ex(f, 0.022, 0.012).rotateX(Math.PI / 2 - 0.62).translate(0, 0.02, 0), GOLD);
  add(g, new THREE.CylinderGeometry(0.05, 0.05, 0.05, 20).rotateX(-0.62).translate(0, 0.022, 0.0), PINK);
  const WINE = toon({ color: 0x5a1c40, s1: [0.66, 0.54, 0.7], s2: [0.42, 0.32, 0.5], rim: 0.4, line: 2.1, side: THREE.DoubleSide, ink: [0.1, 0.02, 0.07] });
  add(g, new THREE.CylinderGeometry(0.03, 0.033, 0.34, 14).translate(0, -0.19, 0), WINE);
  for (let i = 0; i < 5; i++) add(g, new THREE.TorusGeometry(0.031, 0.0105, 7, 16).rotateX(Math.PI / 2 + 0.4).translate(0, -0.065 - i * 0.06, 0), PINK);
  hoop(g, -0.365, 0.037, 0.04);
  const leaf = (k: number): THREE.BufferGeometry => ex(shape((q) => { q.moveTo(-k, 0); q.bezierCurveTo(-k * 0.5, -k * 0.75, k * 0.7, -k * 0.75, k, -k * 0.24); q.lineTo(k * 0.72, 0); q.lineTo(k, k * 0.24); q.bezierCurveTo(k * 0.7, k * 0.75, -k * 0.5, k * 0.75, -k, 0); }), 0.006, 0.004);
  for (const [a, b, r, k] of [[-0.28, 0.52, 0.6, 0.075], [-0.2, 0.86, -0.5, 0.055], [0.33, 0.28, 2.2, 0.07], [0.26, 0.04, 0.9, 0.05]]) add(g, leaf(k).rotateZ(r).translate(a, b, 0.04), PINK);
  return g;
}
/** Ruh Tirpani */
function reap(): THREE.Group {
  const g = new THREE.Group();
  add(g, tube([[0, -0.52, 0], [0, -0.05, 0], [0.012, 0.5, 0]], 0.032, 30), DARK);
  add(g, new THREE.ConeGeometry(0.038, 0.13, 6).rotateX(Math.PI).translate(0, -0.59, 0), STEEL);
  for (const y of [-0.5, -0.24, 0.06, 0.28]) hoop(g, y, 0.044, 0.04);
  for (let i = 0; i < 4; i++) hoop(g, -0.18 + i * 0.062, 0.038, 0.03, GREEN);
  add(g, edge((t) => bez([0.1, 0.66], [-0.34, 0.93], [-0.78, 0.33], t), (t) => bez([0.05, 0.4], [-0.26, 0.55], [-0.78, 0.33], t), 0.026, 40, 0.5), STEEL);
  add(g, edge((t) => bez([0.055, 0.46], [-0.268, 0.61], [-0.78, 0.33], t), (t) => bez([0.05, 0.4], [-0.26, 0.535], [-0.78, 0.33], t), 0.031, 40), GREEN);
  add(g, edge((t) => [0.06 + t * 0.24, 0.6 + t * 0.03], (t) => [0.05 + t * 0.25, 0.46 + t * 0.17], 0.022, 10), STEEL);
  add(g, new THREE.CylinderGeometry(0.056, 0.056, 0.26, 10).translate(0.013, 0.53, 0), GOLD);
  add(g, cut(0.058, 1.2, 0.8).translate(0.013, 0.53, 0.056), GREEN);
  return g;
}
/** Dag Cekici: iki yuzu kor gibi isiyan bas */
function maul(): THREE.Group {
  const g = new THREE.Group();
  const STONE = metal([0.2, 0.18, 0.36], [0.42, 0.4, 0.62], [0.68, 0.66, 0.86], [1.05, 1.05, 1.2], [0.06, 0.05, 0.15]);
  add(g, new THREE.CylinderGeometry(0.034, 0.038, 1.0, 14).translate(0, -0.08, 0), LEATHER);
  for (let i = 0; i < 5; i++) hoop(g, -0.46 + i * 0.065, 0.045, 0.03, toon({ color: 0x9a3a2a, s1: [0.64, 0.5, 0.62], s2: [0.4, 0.28, 0.42], rim: 0.4, line: 1.8, side: THREE.DoubleSide, ink: [0.12, 0.03, 0.03] }));
  for (const y of [-0.55, -0.12, 0.12]) hoop(g, y, 0.052, 0.045);
  add(g, cut(0.05, 1.1, 1).translate(0, -0.62, 0), AMBER);
  const oct = (k: number): THREE.Shape => shape((q) => { const [a, b, c] = [0.2 * k, 0.165 * k, 0.07 * k]; q.moveTo(a, b - c); q.lineTo(a - c, b); q.lineTo(-a + c, b); q.lineTo(-a, b - c); q.lineTo(-a, -b + c); q.lineTo(-a + c, -b); q.lineTo(a - c, -b); q.lineTo(a, -b + c); });
  const along = (s: THREE.Shape, d: number, x: number, b = 0.02): THREE.BufferGeometry => flat(ex(s, d, b, 1)).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(x, 0.42, 0);
  add(g, along(oct(0.86), 0.2, 0, 0.004), DARK);
  for (const k of [-1, 1]) {
    add(g, along(oct(1), 0.17, k * 0.185, 0.03), STONE);
    add(g, along(oct(1.1), 0.032, k * 0.195, 0.008), GOLD);
    add(g, along(oct(0.8), 0.02, k * 0.305, 0.004), AMBER);
  }
  add(g, ex(shape((q) => { q.moveTo(0, -0.12); q.lineTo(0.062, 0); q.lineTo(0, 0.12); q.lineTo(-0.062, 0); }), 0.03, 0.006).translate(0, 0.42, 0.16), AMBER);
  add(g, flat(new THREE.ConeGeometry(0.07, 0.16, 4)).translate(0, 0.68, 0), GOLD);
  return g;
}

// ---------- zirhlar ----------
/** Govde: oval kesitli zirh, belde incelir. */
function cuirass(): THREE.BufferGeometry {
  const g = lathe([[0.2, -0.36], [0.245, -0.3], [0.215, -0.2], [0.235, -0.08], [0.29, 0.08], [0.305, 0.2], [0.25, 0.3], [0.15, 0.345], [0.13, 0.36]], 48);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    let [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    // Gogus kabarir, ortada kaburga cizgisi
    const f = Math.max(0, z / 0.3);
    const b = Math.exp(-((y - 0.12) ** 2) / 0.018) * f;
    z = z * 0.72 + b * 0.05 + f * 0.03 * Math.exp(-(x * x) / 0.0016);
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}
function pauldron(k: number, m: THREE.ShaderMaterial, trim: THREE.ShaderMaterial, n = 3): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const r = 0.135 - i * 0.008;
    const q = new THREE.SphereGeometry(r, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.42).scale(1.15, 0.9, 1);
    add(g, q.rotateZ(-k * (0.35 + i * 0.42)).translate(k * (0.03 + i * 0.045), 0.04 - i * 0.075, 0), m);
    add(g, new THREE.TorusGeometry(r * 0.99, 0.011, 8, 36).rotateX(Math.PI / 2).scale(1.13, 1, 1).translate(0, r * 0.25, 0).rotateZ(-k * (0.35 + i * 0.42)).translate(k * (0.03 + i * 0.045), 0.04 - i * 0.075, 0), trim);
  }
  return g;
}
const collar = (g: THREE.Group, m: THREE.ShaderMaterial): void => void add(g, new THREE.TorusGeometry(0.15, 0.03, 10, 40).rotateX(Math.PI / 2).scale(1, 1, 0.82).translate(0, 0.34, 0.01), m);
function bastion(): THREE.Group {
  const g = new THREE.Group();
  add(g, cuirass(), STEEL);
  collar(g, GOLD);
  add(g, tube([[-0.24, 0.02, 0.17], [-0.1, -0.03, 0.27], [0, -0.09, 0.29], [0.1, -0.03, 0.27], [0.24, 0.02, 0.17]], 0.016), GOLD);
  add(g, new THREE.TorusGeometry(0.222, 0.02, 8, 44).rotateX(Math.PI / 2).scale(1, 1, 0.74).translate(0, -0.2, 0), GOLD);
  add(g, ex(shape((q) => { q.moveTo(0, -0.13); q.lineTo(0.1, -0.02); q.lineTo(0.1, 0.09); q.lineTo(0.05, 0.09); q.lineTo(0.05, 0.05); q.lineTo(-0.05, 0.05); q.lineTo(-0.05, 0.09); q.lineTo(-0.1, 0.09); q.lineTo(-0.1, -0.02); }), 0.03, 0.01).translate(0, 0.13, 0.285), GOLD);
  add(g, cut(0.05, 1.2, 0.8).translate(0, 0.1, 0.315), CYAN);
  for (const k of [-1, 1]) g.add(at(pauldron(k, STEEL, GOLD), k * 0.29, 0.2, 0.0));
  for (let i = -1; i <= 1; i++) add(g, ex(shape((q) => { q.moveTo(-0.07, 0); q.lineTo(0.07, 0); q.lineTo(0.055, -0.13); q.lineTo(0, -0.17); q.lineTo(-0.055, -0.13); }), 0.018, 0.01).translate(0, -0.3, 0.19).rotateY(i * 0.75), i ? STEEL : NAVY);
  return g;
}
function thorn(): THREE.Group {
  const g = new THREE.Group();
  add(g, cuirass(), DARK);
  collar(g, DARK);
  const CR = toon({ color: 0x9a1c2c, s1: [0.62, 0.46, 0.62], s2: [0.36, 0.24, 0.42], rim: 0.6, line: 2.0, side: THREE.DoubleSide, ink: [0.1, 0.02, 0.05] });
  for (let i = 0; i < 4; i++) add(g, tube([[-0.22 + i * 0.012, 0.13 - i * 0.1, 0.16], [-0.09, 0.07 - i * 0.1, 0.275 - i * 0.012], [0, 0.03 - i * 0.1, 0.285 - i * 0.012], [0.09, 0.07 - i * 0.1, 0.275 - i * 0.012], [0.22 - i * 0.012, 0.13 - i * 0.1, 0.16]], 0.014), CR);
  add(g, cut(0.06, 1.25, 0.8).translate(0, 0.17, 0.3), RED);
  for (const k of [-1, 1]) {
    g.add(at(pauldron(k, DARK, CR), k * 0.29, 0.2, 0.0));
    for (const [a, b, l] of [[0.05, 0.17, 0.26], [0.15, 0.1, 0.2], [0.19, -0.02, 0.14]]) add(g, hornGeo([[k * (0.29 + a), 0.2 + b, 0], [k * (0.29 + a + l * 0.35), 0.2 + b + l * 0.62, 0], [k * (0.29 + a + l * 0.34), 0.2 + b + l * 1.1, 0]], 0.036, [0.62, 0.12, 0.16], [0.95, 0.75, 0.66], 0, 0), BONE);
  }
  for (let i = -1; i <= 1; i++) add(g, ex(shape((q) => { q.moveTo(-0.07, 0); q.lineTo(0.07, 0); q.lineTo(0.0, -0.22); }), 0.018, 0.01).translate(0, -0.3, 0.19).rotateY(i * 0.75), i ? DARK : CR);
  return g;
}
function spirit(): THREE.Group {
  const g = new THREE.Group();
  add(g, cuirass(), WHITE);
  collar(g, GOLD);
  const TEAL = toon({ color: 0x2aa6a0, s1: [0.6, 0.66, 0.84], s2: [0.36, 0.42, 0.66], rim: 0.5, line: 2.0, side: THREE.DoubleSide, ink: [0.03, 0.12, 0.18] });
  add(g, ex(shape((q) => { q.moveTo(0, -0.2); q.bezierCurveTo(0.13, -0.08, 0.14, 0.06, 0.11, 0.17); q.lineTo(0, 0.1); q.lineTo(-0.11, 0.17); q.bezierCurveTo(-0.14, 0.06, -0.13, -0.08, 0, -0.2); }), 0.02, 0.012).translate(0, 0.08, 0.275), TEAL);
  add(g, cut(0.062, 1.3, 0.8).translate(0, 0.1, 0.315), GREEN);
  add(g, new THREE.TorusGeometry(0.222, 0.018, 8, 44).rotateX(Math.PI / 2).scale(1, 1, 0.74).translate(0, -0.2, 0), GOLD);
  // Omuzda kanatlar
  for (const k of [-1, 1]) {
    g.add(at(pauldron(k, WHITE, GOLD, 2), k * 0.28, 0.2, 0));
    for (let i = 0; i < 4; i++) {
      const L = 0.34 - i * 0.055;
      const f = ex(shape((q) => { q.moveTo(0, -0.022); q.quadraticCurveTo(L * 0.6, -0.055, L, 0.0); q.quadraticCurveTo(L * 0.5, 0.045, 0, 0.03); }), 0.01, 0.006);
      if (k < 0) f.scale(-1, 1, 1);
      add(g, f.rotateZ(k * (1.0 - i * 0.36)).translate(k * 0.35, 0.23 - i * 0.03, -0.02 + i * 0.012), i % 2 ? TEAL : WHITE);
    }
  }
  for (let i = -1; i <= 1; i++) add(g, ex(shape((q) => { q.moveTo(-0.075, 0); q.lineTo(0.075, 0); q.quadraticCurveTo(0.08, -0.16, 0, -0.24); q.quadraticCurveTo(-0.08, -0.16, -0.075, 0); }), 0.012, 0.008).translate(0, -0.3, 0.19).rotateY(i * 0.75), i ? WHITE : TEAL);
  return g;
}

// ---------- botlar ----------
/** Yandan bot: baldir, bilek, burun; kalinligi yuvarlatilir. */
function boot(m: THREE.ShaderMaterial, sole: THREE.ShaderMaterial): THREE.Group {
  const g = new THREE.Group();
  // Baldir
  const c = lathe([[0.095, -0.2], [0.1, -0.12], [0.125, 0.02], [0.15, 0.18], [0.165, 0.34], [0.15, 0.345]], 36);
  c.scale(1, 1, 0.9);
  add(g, c, m);
  // Ayak
  const f = new THREE.SphereGeometry(0.5, 36, 24);
  const p = f.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    let [x, y, z] = [p.getX(i) * 2, p.getY(i) * 2, p.getZ(i) * 2];
    const t = (x + 1) / 2; // 0 topuk, 1 burun
    const h = 0.17 * (1 - 0.55 * Math.pow(t, 1.4));
    const w = 0.105 * (0.85 + 0.35 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.75));
    y = y < 0 ? Math.max(-0.42, y) : y;
    p.setXYZ(i, -0.11 + t * 0.46, -0.27 + y * h, z * w);
  }
  f.computeVertexNormals();
  add(g, f, m);
  // Taban
  const s = shape((q) => { q.absellipse(0, 0, 0.245, 0.115, 0, Math.PI * 2, false, 0); });
  add(g, new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2, curveSegments: 30 }).rotateX(Math.PI / 2).translate(0.12, -0.33, 0), sole);
  return g;
}
const cuff = (g: THREE.Group, m: THREE.ShaderMaterial, r = 0.165, y = 0.33, t = 0.026): void => void add(g, new THREE.TorusGeometry(r, t, 10, 40).rotateX(Math.PI / 2).scale(1, 1, 0.9).translate(0, y, 0), m);
function gale(): THREE.Group {
  const g = boot(WHITE, NAVY);
  cuff(g, GOLD);
  cuff(g, GOLD, 0.105, -0.13, 0.018);
  add(g, tube([[0.1, 0.24, 0.1], [0.13, 0.1, 0.075], [0.1, -0.04, 0.06], [0.14, -0.17, 0.06], [0.27, -0.24, 0.05]], 0.012), GOLD);
  add(g, cut(0.045, 1.2, 0.8).rotateY(0.6).translate(0.115, 0.2, 0.1), CYAN);
  for (let i = 0; i < 4; i++) {
    const L = 0.42 - i * 0.075;
    const f = ex(shape((q) => { q.moveTo(0, -0.026); q.quadraticCurveTo(-L * 0.6, -0.06, -L, 0.02); q.quadraticCurveTo(-L * 0.5, 0.05, 0, 0.034); }), 0.012, 0.007);
    add(g, f.rotateZ(-1.02 + i * 0.36).translate(-0.05, -0.08 - i * 0.03, 0.11 + i * 0.008), i % 2 ? CYAN : WHITE);
  }
  return g;
}
function hunter(): THREE.Group {
  const g = boot(LEATHER, DARK);
  let sd = 7;
  const r = (): number => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    add(g, flat(new THREE.ConeGeometry(0.05, 0.15, 5)).rotateX(Math.PI).rotateZ(0.5 * Math.cos(a) * -1).translate(Math.cos(a) * 0.175, 0.29 + r() * 0.03, Math.sin(a) * 0.155), FUR);
  }
  cuff(g, FUR, 0.16, 0.35, 0.036);
  for (const [y, q] of [[0.09, 0.142], [-0.07, 0.12]]) {
    add(g, new THREE.TorusGeometry(q, 0.017, 8, 40).rotateX(Math.PI / 2).scale(1, 1.5, 0.92).translate(0, y, 0), DARK);
    add(g, new THREE.TorusGeometry(0.034, 0.01, 8, 4).rotateZ(Math.PI / 4).rotateY(0.5).translate(q * 0.55, y, q * 0.86), GOLD);
  }
  add(g, tube([[0.02, -0.17, 0.105], [0.12, -0.2, 0.11], [0.24, -0.25, 0.09]], 0.011), GOLD);
  add(g, cut(0.034, 1.1, 0.8).translate(0.02, -0.17, 0.115), GREEN);
  return g;
}
function shade(): THREE.Group {
  const g = boot(DARK, DARK);
  const PL = metal([0.2, 0.1, 0.36], [0.36, 0.2, 0.62], [0.6, 0.4, 0.95], [1.1, 0.95, 1.3], [0.05, 0.02, 0.12], 2);
  // Kat kat baldir plakalari
  for (let i = 0; i < 4; i++) add(g, ex(shape((q) => { q.moveTo(-0.1 + i * 0.008, 0.07); q.lineTo(0.0, 0.1); q.lineTo(0.1 - i * 0.008, 0.07); q.lineTo(0.075 - i * 0.006, -0.05); q.lineTo(0, -0.1); q.lineTo(-0.075 + i * 0.006, -0.05); }), 0.014, 0.01).translate(0, 0.27 - i * 0.12, 0.15 - i * 0.013).rotateY(0.85), i % 2 ? DARK : PL);
  cuff(g, PL);
  for (const [x, y, l] of [[-0.13, 0.26, 0.2], [-0.115, 0.1, 0.17], [-0.105, -0.06, 0.14]]) add(g, hornGeo([[x, y, 0], [x - l * 0.6, y + l * 0.35, 0], [x - l * 0.75, y + l, 0]], 0.032, [0.3, 0.16, 0.5], [0.85, 0.65, 1], 0, 0), BONE);
  add(g, cut(0.042, 1.3, 0.8).rotateY(0.7).translate(0.125, 0.26, 0.115), VIO);
  add(g, hornGeo([[0.25, -0.27, 0], [0.38, -0.27, 0], [0.45, -0.2, 0]], 0.05, [0.3, 0.16, 0.5], [0.85, 0.65, 1], 0, 0), BONE);
  return g;
}

// ---------- tilsimlar ----------
/** Zincir: ucu tilsima degen yarim ilmek (orta y, yaricaplar). */
const chain = (g: THREE.Group, m: THREE.ShaderMaterial, y: number, rx: number, ry: number): void => {
  const n = Math.round((rx + ry) * 42);
  for (let i = 0; i <= n; i++) {
    const a = Math.PI * (i / n);
    const [x, yy] = [Math.cos(a) * rx, y + Math.sin(a) * ry];
    const d = Math.atan2(ry * Math.cos(a), -rx * Math.sin(a));
    add(g, new THREE.TorusGeometry(0.026, 0.0085, 6, 14).scale(1.4, 1, 1).rotateX(i % 2 ? Math.PI / 2 : 0).rotateZ(d).translate(x, yy, -0.02), m);
  }
};
function eye(): THREE.Group {
  const g = new THREE.Group();
  chain(g, GOLD, 0.02, 0.17, 0.27);
  add(g, ex(shape((q) => { q.moveTo(-0.33, 0); q.quadraticCurveTo(0, 0.31, 0.33, 0); q.quadraticCurveTo(0, -0.31, -0.33, 0); }), 0.04, 0.02).translate(0, -0.08, 0), GOLD);
  add(g, ex(shape((q) => { q.moveTo(-0.24, 0); q.quadraticCurveTo(0, 0.21, 0.24, 0); q.quadraticCurveTo(0, -0.21, -0.24, 0); }), 0.05, 0.01).translate(0, -0.08, 0.012), WHITE);
  add(g, new THREE.SphereGeometry(0.105, 28, 20).scale(1, 1, 0.6).translate(0, -0.08, 0.05), RED);
  add(g, new THREE.SphereGeometry(0.04, 20, 14).scale(0.55, 1.6, 0.6).translate(0, -0.08, 0.098), toon({ color: 0x14060c, rim: 0, line: 0 }));
  add(g, new THREE.SphereGeometry(0.018, 12, 10).translate(-0.035, -0.035, 0.112), toon({ color: 0xffffff, emi: [1, 1, 1], rim: 0, line: 0 }));
  for (let i = -2; i <= 2; i++) add(g, cut(0.032 - Math.abs(i) * 0.004, 1.7, 0.8).translate(i * 0.1, -0.31 + Math.abs(i) * 0.045, 0), i % 2 ? GOLD : RED);
  return g;
}
function coin(): THREE.Group {
  const g = new THREE.Group();
  chain(g, GOLD, 0.1, 0.13, 0.24);
  add(g, new THREE.TorusGeometry(0.036, 0.014, 8, 20).translate(0, 0.17, 0.0), GOLD);
  add(g, new THREE.CylinderGeometry(0.25, 0.25, 0.05, 48).rotateX(Math.PI / 2).translate(0, -0.1, 0), GOLD);
  add(g, new THREE.TorusGeometry(0.235, 0.024, 10, 52).translate(0, -0.1, 0.022), GOLD);
  const DK = metal([0.4, 0.2, 0.06], [0.66, 0.4, 0.14], [0.88, 0.62, 0.26], [1, 0.86, 0.5], [0.2, 0.09, 0.04], 1.6);
  add(g, new THREE.CylinderGeometry(0.2, 0.2, 0.02, 48).rotateX(Math.PI / 2).translate(0, -0.1, 0.024), DK);
  // Kabartma: tac
  add(g, ex(shape((q) => { q.moveTo(-0.12, -0.075); q.lineTo(-0.135, 0.075); q.lineTo(-0.066, 0.015); q.lineTo(0, 0.12); q.lineTo(0.066, 0.015); q.lineTo(0.135, 0.075); q.lineTo(0.12, -0.075); }), 0.03, 0.01).translate(0, -0.105, 0.045), GOLD);
  add(g, cut(0.032, 1.2, 0.8).translate(0, -0.12, 0.08), RED);
  for (const k of [-1, 1]) add(g, cut(0.02, 1.2, 0.8).translate(k * 0.07, -0.13, 0.075), GREEN);
  return g;
}
function tear(): THREE.Group {
  const g = new THREE.Group();
  chain(g, STEEL, 0.17, 0.1, 0.22);
  const t = lathe([[0, -0.2], [0.09, -0.175], [0.142, -0.1], [0.145, -0.02], [0.1, 0.09], [0.045, 0.19], [0, 0.28]], 10);
  add(g, flat(t).translate(0, -0.1, 0.02), CYAN);
  add(g, flat(lathe([[0, -0.1], [0.05, -0.07], [0.06, 0], [0.03, 0.08], [0, 0.13]], 8)).translate(-0.045, -0.08, 0.1), toon({ color: 0xe4fbff, emi: [0.6, 0.8, 0.85], rim: 0, line: 0 }));
  for (const k of [-1, 1]) {
    add(g, tube([[k * 0.02, 0.17, 0.03], [k * 0.15, 0.06, 0.06], [k * 0.18, -0.12, 0.07], [k * 0.08, -0.27, 0.06], [0, -0.32, 0.04]], 0.017), STEEL);
    for (let i = 0; i < 3; i++) {
      const L = 0.27 - i * 0.06;
      const f = ex(shape((q) => { q.moveTo(0, -0.02); q.quadraticCurveTo(L * 0.6, -0.05, L, 0.02); q.quadraticCurveTo(L * 0.5, 0.045, 0, 0.026); }), 0.01, 0.006);
      if (k < 0) f.scale(-1, 1, 1);
      add(g, f.rotateZ(k * (0.75 - i * 0.42)).translate(k * 0.15, 0.03 - i * 0.05, 0), WHITE);
    }
  }
  add(g, cut(0.036, 1.1, 1).translate(0, 0.19, 0.03), VIO);
  return g;
}

// ---------- menu simgeleri ----------
/** Sirt cantasi: kabarik deri govde, kapak, altin toka, rulo battaniye. */
function bag(): THREE.Group {
  const g = new THREE.Group();
  const puff = (w: number, h: number, d: number, k: number): THREE.BufferGeometry => {
    const q = new THREE.SphereGeometry(1, 40, 28);
    const p = q.getAttribute('position');
    const f = (v: number): number => Math.sign(v) * Math.pow(Math.abs(v), k);
    for (let i = 0; i < p.count; i++) p.setXYZ(i, f(p.getX(i)) * w, f(p.getY(i)) * h, f(p.getZ(i)) * d);
    q.computeVertexNormals();
    return q;
  };
  add(g, puff(0.29, 0.27, 0.17, 0.62).translate(0, -0.06, 0), LEATHER);
  const FL = toon({ color: 0xa4643c, s1: [0.68, 0.56, 0.62], s2: [0.44, 0.34, 0.42], rim: 0.3, line: 2.1, side: THREE.DoubleSide, ink: [0.12, 0.05, 0.04] });
  add(g, ex(shape((q) => { q.moveTo(-0.3, 0.2); q.quadraticCurveTo(0, 0.27, 0.3, 0.2); q.bezierCurveTo(0.33, 0.06, 0.24, -0.06, 0, -0.1); q.bezierCurveTo(-0.24, -0.06, -0.33, 0.06, -0.3, 0.2); }), 0.03, 0.016).translate(0, 0, 0.18), FL);
  add(g, puff(0.3, 0.06, 0.17, 0.6).translate(0, 0.2, 0.01), FL);
  for (const k of [-1, 1]) {
    add(g, puff(0.09, 0.12, 0.09, 0.6).translate(k * 0.31, -0.14, 0.04), FL);
    add(g, new THREE.BoxGeometry(0.045, 0.34, 0.02).translate(k * 0.16, 0.0, 0.212), DARK);
    add(g, new THREE.TorusGeometry(0.036, 0.011, 8, 4).rotateZ(Math.PI / 4).translate(k * 0.16, -0.1, 0.226), GOLD);
  }
  add(g, cut(0.05, 1.1, 0.8).translate(0, -0.05, 0.225), CYAN);
  add(g, new THREE.TorusGeometry(0.06, 0.014, 8, 24).translate(0, -0.05, 0.21), GOLD);
  // Rulo battaniye ve sap
  add(g, new THREE.CylinderGeometry(0.075, 0.075, 0.6, 28).rotateZ(Math.PI / 2).translate(0, 0.3, 0), NAVY);
  for (const k of [-1, 1]) {
    add(g, new THREE.TorusGeometry(0.077, 0.013, 8, 28).rotateY(Math.PI / 2).translate(k * 0.16, 0.3, 0), GOLD);
    add(g, new THREE.TorusGeometry(0.04, 0.011, 8, 28).rotateY(Math.PI / 2).translate(k * 0.302, 0.3, 0), GOLD);
  }
  add(g, tube([[-0.09, 0.36, 0], [-0.07, 0.45, 0], [0.07, 0.45, 0], [0.09, 0.36, 0]], 0.02), LEATHER);
  return g;
}
/** Birlestirme: uc kucuk tas buyuk bir kristale akar. */
function fuse(): THREE.Group {
  const g = new THREE.Group();
  add(g, flat(lathe([[0, -0.3], [0.17, -0.1], [0.2, 0.02], [0.12, 0.2], [0, 0.34]], 6)).translate(0, 0.08, 0), AMBER);
  add(g, flat(lathe([[0, -0.13], [0.06, -0.04], [0.07, 0.03], [0.04, 0.1], [0, 0.17]], 6)).translate(-0.05, 0.12, 0.12), toon({ color: 0xfff2c4, emi: [0.8, 0.7, 0.4], rim: 0, line: 0 }));
  for (const [x, y, r] of [[-0.31, -0.18, 0.5], [0, -0.36, 0], [0.31, -0.18, -0.5]]) add(g, flat(lathe([[0, -0.1], [0.065, -0.02], [0.05, 0.05], [0, 0.12]], 6)).rotateZ(r).translate(x, y, 0.06), VIO);
  for (const k of [-1, 1]) add(g, tube([[k * 0.36, -0.02, 0], [k * 0.38, 0.16, 0], [k * 0.27, 0.32, 0]], 0.014), CYAN);
  return g;
}

/** Kiyafet: altin yakali, dalgali pelerin. */
function cape(): THREE.Group {
  const g = new THREE.Group();
  const [N, M] = [44, 30];
  const P: number[] = [];
  const C: number[] = [];
  const I: number[] = [];
  const at2 = (u: number, w: number): [number, number, number] => {
    const wide = 0.13 + 0.27 * Math.pow(w, 0.8);
    const fold = Math.sin(u * 8.2 + w * 1.4) * 0.05 * Math.pow(w, 0.7);
    return [u * wide + 0.05 * w * w, 0.36 - 0.82 * w - 0.035 * Math.abs(Math.sin(u * 5.5)) * w, 0.1 * Math.cos(u * 1.4) + fold];
  };
  for (let j = 0; j <= M; j++)
    for (let i = 0; i <= N; i++) {
      const [u, w] = [(i / N) * 2 - 1, j / M];
      P.push(...at2(u, w));
      const k = 0.75 + 0.45 * w;
      C.push(0.12 * k, 0.34 * k, 0.86 * k);
    }
  for (let j = 0; j < M; j++)
    for (let i = 0; i < N; i++) {
      const q = j * (N + 1) + i;
      I.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2);
    }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  m.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  m.setIndex(I);
  m.computeVertexNormals();
  add(g, m, toon({ vcol: true, s1: [0.6, 0.6, 0.82], s2: [0.34, 0.34, 0.6], rim: 0.5, line: 2.1, side: THREE.DoubleSide, ink: [0.03, 0.05, 0.18] }));
  for (const u of [-1, 1]) add(g, tube(Array.from({ length: 9 }, (_, i) => { const q = at2(u, i / 8); return [q[0], q[1], q[2] + 0.004]; }), 0.017, 30), GOLD);
  add(g, tube(Array.from({ length: 23 }, (_, i) => at2((i / 22) * 2 - 1, 1)), 0.015, 60), GOLD);
  // Yaka ve toka
  add(g, new THREE.TorusGeometry(0.13, 0.04, 12, 40).rotateX(Math.PI / 2).scale(1.05, 1, 0.8).translate(0, 0.37, 0.02), GOLD);
  for (const k of [-1, 1]) add(g, ex(shape((q) => { q.moveTo(0, -0.03); q.quadraticCurveTo(k * 0.12, -0.05, k * 0.2, 0.09); q.quadraticCurveTo(k * 0.1, 0.05, 0, 0.05); }), 0.03, 0.012).translate(k * 0.05, 0.36, 0.13), GOLD);
  add(g, cut(0.055, 1.15, 0.9).translate(0, 0.36, 0.16), CYAN);
  // Rün halkasi
  add(g, new THREE.TorusGeometry(0.1, 0.011, 8, 40).translate(0.03, -0.1, 0.165), CYAN);
  add(g, new THREE.TorusGeometry(0.075, 0.009, 6, 4).translate(0.03, -0.1, 0.168), CYAN);
  return g;
}
/** Kilit */
function lock(): THREE.Group {
  const g = new THREE.Group();
  add(g, tube([[-0.15, 0.02, 0], [-0.15, 0.2, 0], [-0.1, 0.33, 0], [0, 0.38, 0], [0.1, 0.33, 0], [0.15, 0.2, 0], [0.15, 0.02, 0]], 0.042, 40), STEEL);
  add(g, ex(shape((q) => { q.moveTo(-0.24, 0.06); q.quadraticCurveTo(0, 0.1, 0.24, 0.06); q.lineTo(0.22, -0.24); q.quadraticCurveTo(0, -0.42, -0.22, -0.24); }), 0.13, 0.03, 3), GOLD);
  add(g, new THREE.CylinderGeometry(0.05, 0.05, 0.04, 24).rotateX(Math.PI / 2).translate(0, -0.08, 0.09), DARK);
  add(g, ex(shape((q) => { q.moveTo(-0.022, 0); q.lineTo(0.022, 0); q.lineTo(0.035, -0.12); q.lineTo(-0.035, -0.12); }), 0.02, 0.004).translate(0, -0.1, 0.095), DARK);
  return g;
}

/** Goktasi: kayalarin arasindan fiskiran isikli kristaller. */
function star(): THREE.Group {
  const g = new THREE.Group();
  const ROCK = toon({ color: 0x4a4460, s1: [0.6, 0.56, 0.76], s2: [0.36, 0.32, 0.5], rim: 0.5, line: 2, side: THREE.DoubleSide, ink: [0.04, 0.03, 0.09] });
  const ICE = toon({ color: 0x8af0ff, s1: [0.6, 0.72, 0.98], s2: [0.34, 0.46, 0.9], emi: [0.16, 0.5, 0.62], rim: 0.9, line: 1.9, side: THREE.DoubleSide, ink: [0.03, 0.1, 0.26] });
  const HOT = toon({ color: 0xfff6c8, s1: [1, 0.86, 0.6], s2: [1, 0.66, 0.3], emi: [0.9, 0.7, 0.2], rim: 0.5, line: 1.6, side: THREE.DoubleSide, ink: [0.4, 0.16, 0.02] });
  const spike = (l: number, r: number): THREE.BufferGeometry => flat(lathe([[0, -0.05], [r, 0.04], [r * 0.92, l * 0.62], [0, l]], 6));
  for (const [x, z, a, b, l, r] of [[0, 0, 0, 0, 0.66, 0.1], [-0.14, 0.03, 0.42, 0.1, 0.5, 0.078], [0.15, 0.02, -0.4, 0.05, 0.54, 0.08], [-0.06, 0.12, 0.2, 0.55, 0.34, 0.064], [0.09, 0.12, -0.22, 0.5, 0.36, 0.066], [-0.24, 0.02, 0.8, 0.1, 0.32, 0.056], [0.26, 0.01, -0.82, 0.1, 0.33, 0.056]])
    add(g, spike(l, r).rotateX(b).rotateZ(a).translate(x, -0.24, z), ICE);
  add(g, spike(0.42, 0.045).translate(0, -0.2, 0.1), HOT);
  for (const [x, y, z, r] of [[-0.27, -0.27, 0.12, 0.12], [0.26, -0.27, 0.13, 0.13], [0, -0.3, 0.2, 0.14], [-0.14, -0.31, 0.2, 0.1], [0.15, -0.31, 0.21, 0.1], [-0.38, -0.31, 0.04, 0.08], [0.38, -0.31, 0.04, 0.08]])
    add(g, flat(new THREE.IcosahedronGeometry(r, 0).scale(1.25, 0.72, 1).rotateY(x * 9)).translate(x, y, z), ROCK);
  return g;
}

/** ad: kurulus, donus (y, x, z) */
const ITEMS: Record<string, [() => THREE.Group, number, number, number]> = {
  moon: [moon, 0.25, 0.1, -0.72],
  fang: [fang, 0.3, 0.1, -0.72],
  storm: [storm, 0.3, 0.1, -0.72],
  petal: [petal, 0.25, 0.1, -0.72],
  reap: [reap, 0.2, 0.1, -0.62],
  maul: [maul, 0.55, 0.16, -0.6],
  bastion: [bastion, 0.32, 0.12, 0],
  thorn: [thorn, 0.32, 0.12, 0],
  spirit: [spirit, 0.32, 0.12, 0],
  gale: [gale, -0.4, 0.25, 0],
  hunter: [hunter, -0.4, 0.25, 0],
  shade: [shade, -0.4, 0.25, 0],
  eye: [eye, 0.22, 0.1, 0],
  coin: [coin, 0.3, 0.1, 0],
  tear: [tear, 0.2, 0.1, 0],
  bag: [bag, 0.34, 0.2, 0],
  fuse: [fuse, 0.2, 0.1, 0],
  cape: [cape, 0.3, 0.08, 0],
  lock: [lock, 0.35, 0.15, 0],
  star: [star, 0.2, 0.22, 0],
};

const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
r.outputColorSpace = THREE.LinearSRGBColorSpace;
const shadow = new ShadowPass(2048);
G.uL.value.set(-0.45, 0.7, 0.62).normalize();
G.uR1.value.set(0.85, 0.35, -0.5).normalize();
G.uR1C.value.setRGB(1, 0.62, 0.36, THREE.LinearSRGBColorSpace);
G.uR2.value.set(-0.85, 0.2, -0.5).normalize();
G.uR2C.value.setRGB(0.35, 0.6, 1.1, THREE.LinearSRGBColorSpace);
const W = window as any;
/** Butun sayfa: satirda dokuz kare, kare kenari `px` */
W.sheet = (px: number, ss = 3, line = 1, only = ''): string => {
  const names = Object.keys(ITEMS).filter((k) => !only || only.split(',').includes(k));
  const cols = 9;
  const c = document.createElement('canvas');
  c.width = cols * px;
  c.height = Math.ceil(names.length / cols) * px;
  const x = c.getContext('2d')!;
  x.imageSmoothingQuality = 'high';
  r.setPixelRatio(1);
  r.setSize(px * ss, px * ss, false);
  G.uRes.value.set(px * ss, px * ss);
  G.uLine.value = ss * line * (px / 128);
  names.forEach((n, i) => {
    const [make, ry, rx, rz] = ITEMS[n];
    const scene = new THREE.Scene();
    const tilt = new THREE.Group();
    const g = make();
    tilt.add(g);
    g.rotation.set(rx, ry, 0);
    tilt.rotation.z = rz;
    const box = new THREE.Group();
    box.add(tilt);
    scene.add(box);
    scene.updateMatrixWorld(true);
    // Cizilen parcanin ortasi karenin ortasina gelir
    const b = new THREE.Box3().setFromObject(box);
    const m = b.getCenter(V());
    const s = b.getSize(V());
    const R = (Math.max(s.x, s.y) / 2) * 1.09;
    shadow.cam.left = shadow.cam.bottom = -0.8;
    shadow.cam.right = shadow.cam.top = 0.8;
    shadow.cam.updateProjectionMatrix();
    shadow.render(r, scene, m);
    const cam = new THREE.OrthographicCamera(m.x - R, m.x + R, m.y + R, m.y - R, -10, 10);
    cam.position.set(0, 0, 5);
    r.setClearColor(0, 0);
    r.render(scene, cam);
    x.drawImage(r.domElement, (i % cols) * px, Math.floor(i / cols) * px, px, px);
  });
  return c.toDataURL('image/png');
};
W.ready = true;
