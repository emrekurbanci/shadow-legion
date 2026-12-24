import * as THREE from 'three';
import { both, DARKGOLD, IRON } from './fiend';
import { hornGeo } from './fiend';
import { outline, toon } from './toon';

type N3 = [number, number, number];
const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const INK: N3 = [0.03, 0.02, 0.05];
const keep = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
  const n = g.getAttribute('position').count;
  g.setAttribute('aKeep', new THREE.BufferAttribute(new Float32Array(n), 1));
  if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  return g;
};
export const iron = toon({ color: 0xa8a8c0, metal: IRON, rim: 0.5, side: THREE.DoubleSide, line: 1.7, ink: INK });
export const gold = toon({ metal: DARKGOLD, rim: 0.25, side: THREE.DoubleSide, line: 1.4, ink: INK });
const bone = toon({ color: 0xd8ccb4, s1: [0.62, 0.54, 0.62], s2: [0.36, 0.3, 0.42], rim: 0.5, line: 1.6, ink: INK, side: THREE.DoubleSide });
const wood = toon({ color: 0x4a2c20, s1: [0.6, 0.5, 0.6], s2: [0.36, 0.28, 0.4], rim: 0.4, line: 1.6, ink: INK });
export const add = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.ShaderMaterial): THREE.Mesh => {
  const o = new THREE.Mesh(keep(g), m);
  o.frustumCulled = false;
  p.add(o);
  if (m.userData.line > 0) outline(o);
  return o;
};
export const lathe = (p: number[][], n = 28): THREE.BufferGeometry => new THREE.LatheGeometry(p.map(([a, b]) => new THREE.Vector2(a, b)), n);
export const tube = (pts: number[][], r: number, k = 20): THREE.BufferGeometry => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => V(q[0], q[1], q[2]))), k, r, 8);

export function brazier(lit: boolean): THREE.Group {
  const g = new THREE.Group();
  add(g, lathe([[0, 0.5], [0.05, 0.5], [0.16, 0.55], [0.25, 0.64], [0.29, 0.74], [0.3, 0.8], [0.265, 0.8], [0.24, 0.73], [0, 0.7]]), iron);
  add(g, lathe([[0.285, 0.775], [0.325, 0.785], [0.33, 0.815], [0.29, 0.825], [0.262, 0.8]]), gold);
  add(g, lathe([[0.03, 0.12], [0.055, 0.16], [0.03, 0.24], [0.035, 0.36], [0.07, 0.42], [0.04, 0.5], [0, 0.5]], 14), iron);
  for (let i = 0; i < 3; i++) {
    const a = 0.5 + (i / 3) * Math.PI * 2;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    add(g, tube([[s * 0.02, 0.27, c * 0.02], [s * 0.1, 0.24, c * 0.1], [s * 0.17, 0.09, c * 0.17], [s * 0.25, 0.015, c * 0.25]], 0.024), iron);
    add(g, tube([[s * 0.25, 0.03, c * 0.25], [s * 0.285, 0.05, c * 0.285], [s * 0.27, 0.09, c * 0.27]], 0.018, 10), gold);
    add(g, tube([[s * 0.29, 0.78, c * 0.29], [s * 0.35, 0.84, c * 0.35], [s * 0.34, 0.94, c * 0.34], [s * 0.3, 0.98, c * 0.3]], 0.018, 12), iron);
  }
  const coal = toon({ color: lit ? 0xff7a1c : 0x1c1822, emi: lit ? [1.1, 0.42, 0.08] : [0, 0, 0], rim: 0, line: 0.8, ink: lit ? [0.5, 0.1, 0.02] : INK });
  let s = 5;
  const r = (): number => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26; i++) {
    const a = r() * 6.28;
    const q = Math.sqrt(r()) * 0.21;
    const c = new THREE.DodecahedronGeometry(0.035 + r() * 0.03, 0);
    c.rotateX(r() * 3);
    c.rotateY(r() * 3);
    c.translate(Math.sin(a) * q, 0.735 + 0.035 * (1 - q * 4) + r() * 0.02, Math.cos(a) * q);
    add(g, c, coal);
  }
  return g;
}

export function skull(k = 1): THREE.Group {
  const g = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d')!;
  x.fillStyle = '#fff';
  x.fillRect(0, 0, 256, 256);
  x.translate(128, 128);
  x.fillStyle = '#1a0f1c';
  both(x, () => {
    x.beginPath();
    x.ellipse(27, 6, 19, 22, 0.2, 0, 7);
    x.fill();
    for (let i = 0; i < 3; i++) x.fillRect(3 + i * 12, 78, 3, 18);
  });
  x.beginPath();
  x.moveTo(0, 28);
  x.lineTo(9, 48);
  x.lineTo(-9, 48);
  x.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  const q = new THREE.SphereGeometry(0.1, 28, 22);
  const p = q.getAttribute('position');
  const uv = q.getAttribute('uv');
  for (let i = 0; i < p.count; i++) {
    let [a, b, d] = [p.getX(i), p.getY(i), p.getZ(i)];
    const f = Math.max(0, d * 10);
    const dn = Math.max(0, -b * 10);
    uv.setXY(i, 0.5 + a * 4.6, 0.5 + b * 4.6);
    if (d < 0) uv.setXY(i, 0.02, 0.98);
    a *= 0.86 - 0.28 * dn;
    d = d * 1.08 + 0.014 * f * dn;
    b *= 1 + 0.18 * f * dn;
    p.setXYZ(i, a, b, d);
  }
  q.computeVertexNormals();
  add(g, q, toon({ color: 0xe0d4bc, map: t, s1: [0.62, 0.54, 0.62], s2: [0.36, 0.3, 0.42], rim: 0.5, line: 1.6, ink: INK }));
  g.scale.setScalar(k);
  return g;
}
const at = (o: THREE.Object3D, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Object3D => {
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  return o;
};

export function blade(broken = false): THREE.Group {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(-0.045, 0);
  s.lineTo(0.045, 0);
  if (broken) {
    s.lineTo(0.043, 0.42);
    s.lineTo(0.012, 0.47);
    s.lineTo(-0.01, 0.4);
    s.lineTo(-0.044, 0.5);
  } else {
    s.lineTo(0.036, 0.95);
    s.lineTo(0, 1.06);
    s.lineTo(-0.036, 0.95);
  }
  const e = new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008, bevelSegments: 1 });
  add(g, e, iron);
  add(g, new THREE.BoxGeometry(0.3, 0.035, 0.05).translate(0, -0.01, 0), gold);
  add(g, new THREE.CylinderGeometry(0.017, 0.02, 0.2, 10).translate(0, -0.12, 0), wood);
  add(g, new THREE.SphereGeometry(0.032, 12, 10).translate(0, -0.235, 0), gold);
  return g;
}
function shield(): THREE.Group {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(0, -0.42);
  s.bezierCurveTo(0.26, -0.26, 0.3, 0.02, 0.29, 0.3);
  s.lineTo(0.12, 0.27);
  s.lineTo(0.06, 0.12);
  s.lineTo(-0.02, 0.26);
  s.lineTo(-0.29, 0.3);
  s.bezierCurveTo(-0.3, 0.02, -0.26, -0.26, 0, -0.42);
  add(g, new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 }), toon({ color: 0x34406e, s1: [0.62, 0.56, 0.72], s2: [0.36, 0.3, 0.46], rim: 0.6, line: 1.7, ink: INK }));
  add(g, tube([[0, -0.4, 0.045], [0, -0.1, 0.05], [0, 0.18, 0.045]], 0.018), gold);
  add(g, tube([[-0.27, 0.05, 0.045], [0, 0.07, 0.055], [0.27, 0.05, 0.045]], 0.018), gold);
  return g;
}
const femur = (l: number): THREE.Group => {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.014, 0.014, l, 8), bone);
  for (const s of [-1, 1]) for (const q of [-1, 1]) add(g, new THREE.SphereGeometry(0.022, 10, 8).translate(q * 0.014, (s * l) / 2, 0), bone);
  return g;
};
function ribs(): THREE.Group {
  const g = new THREE.Group();
  add(g, tube([[0, 0.05, -0.3], [0, 0.07, 0], [0, 0.05, 0.3]], 0.02), bone);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
    const z = -0.22 + i * 0.08;
    const w = 0.17 * Math.sin(((i + 1.4) / 7.4) * Math.PI);
    add(g, tube([[0, 0.06, z], [s * w, 0.13, z + 0.01], [s * (w + 0.05), 0.03, z + 0.03], [s * w * 0.7, -0.01, z + 0.05]], 0.0105, 12), bone);
  }
  return g;
}

export const SETS: Record<string, () => THREE.Group> = {
  brazier: () => brazier(true),
  brazier_x: () => brazier(false),
  sword1: () => {
    const g = new THREE.Group();
    g.add(at(blade(), 0, 0.72, 0, 0, 0.5, Math.PI + 0.22));
    return g;
  },
  sword2: () => {
    const g = new THREE.Group();
    g.add(at(blade(true), 0, 0.03, 0, Math.PI / 2, 0, 0.9));
    g.add(at(skull(1.1), 0.34, 0.1, 0.12, -0.55, 0.5, 0.25));
    return g;
  },
  shield: () => {
    const g = new THREE.Group();
    g.add(at(shield(), 0, 0.06, 0, -Math.PI / 2 + 0.22, 0, 0.5));
    g.add(at(blade(), 0.42, 0.03, 0.05, Math.PI / 2, 0, -0.45));
    return g;
  },
  bones: () => {
    const g = new THREE.Group();
    g.add(at(ribs(), 0, 0, 0, 0, 0.7, 0));
    g.add(at(skull(1.15), 0.3, 0.1, 0.28, -0.5, 0.7, -0.2));
    g.add(at(femur(0.42), -0.32, 0.025, 0.14, Math.PI / 2, 0, 0.7));
    g.add(at(femur(0.36), -0.2, 0.025, -0.32, Math.PI / 2, 0, -0.9));
    return g;
  },
  spears: () => {
    const g = new THREE.Group();
    for (const [x, z, a, l] of [[0, 0, 0.35, 1.5], [0.14, 0.06, -0.18, 1.3]]) {
      const q = new THREE.Group();
      add(q, new THREE.CylinderGeometry(0.016, 0.016, l, 8).translate(0, l / 2, 0), wood);
      add(q, new THREE.ConeGeometry(0.045, 0.22, 4).scale(1, 1, 0.4).translate(0, l + 0.1, 0), iron);
      add(q, new THREE.TorusGeometry(0.022, 0.012, 6, 12).rotateX(Math.PI / 2).translate(0, l, 0), gold);
      // Yirtik flama
      if (x === 0) {
        const f = new THREE.PlaneGeometry(0.34, 0.5, 6, 8);
        const p = f.getAttribute('position');
        for (let i = 0; i < p.count; i++) {
          const u = p.getX(i) / 0.34 + 0.5;
          const v = 0.5 - p.getY(i) / 0.5;
          p.setXYZ(i, 0.01 + u * 0.34, l - 0.06 - v * 0.5 * (1 - 0.35 * Math.abs(Math.sin(u * 9))) - 0.05 * u, 0.05 * Math.sin(u * 5 + v * 2));
        }
        f.computeVertexNormals();
        add(q, f, toon({ color: 0x7a1626, s1: [0.6, 0.5, 0.66], s2: [0.36, 0.28, 0.44], rim: 0.5, side: THREE.DoubleSide, line: 1.5, ink: INK }));
      }
      g.add(at(q, x, 0, z, -0.12, 0, a));
    }
    return g;
  },
  skulls: () => {
    const g = new THREE.Group();
    for (const [x, y, z, r] of [[-0.13, 0.1, 0.05, 0.3], [0.12, 0.1, 0.08, -0.35], [0.0, 0.1, -0.12, 0.1], [0.0, 0.25, 0.0, 0.15]]) g.add(at(skull(1.1), x, y, z, -0.6, r, 0));
    return g;
  },
};


/** Kizil Kral'in tacinin aynisi, tek basina. Tabani y=0. */
export function crown(): THREE.Group {
  const g = new THREE.Group();
  const horn = toon({ vcol: true, s1: [0.6, 0.52, 0.62], s2: [0.36, 0.28, 0.4], rim: 0.7, line: 1.6, side: THREE.DoubleSide, ink: INK });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const l = i === 0 ? 0.15 : i % 2 ? 0.06 : 0.095;
    const x = Math.sin(a) * 0.112;
    const z = Math.cos(a) * 0.122;
    add(g, hornGeo([[x, 0.02 * Math.cos(a), z], [x * 1.14, l * 0.5, z * 1.12], [x * 1.2, 0.005 + l, z * 1.16]], 0.019, [0.5, 0.26, 0.08], [0.14, 0.04, 0.06], 0, 0), horn);
  }
  const band = new THREE.TorusGeometry(0.116, 0.0125, 8, 48);
  band.rotateX(Math.PI / 2 + 0.16);
  band.scale(1, 1.4, 1.08);
  add(g, band, gold);
  const s = new THREE.OctahedronGeometry(0.022, 0).toNonIndexed();
  s.scale(0.8, 1.3, 0.6);
  s.translate(0, 0.016, 0.134);
  add(g, s, toon({ color: 0xff3a24, emi: [1.2, 0.16, 0.04], rim: 0.3, line: 0, side: THREE.DoubleSide }));
  return g;
}
