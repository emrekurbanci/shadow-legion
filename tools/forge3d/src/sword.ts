import * as THREE from 'three';
import { GOLD, METAL } from './hero';
import { outline, toon } from './toon';

const keep = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
  g.setAttribute('aKeep', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count), 1));
  if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2));
  return g;
};

/** Rünlü yiv dokusu: sol yari renk, ayni duzende parlama haritasi. */
function runes(glow: boolean): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 2048;
  const x = c.getContext('2d')!;
  x.fillStyle = glow ? '#000' : '#16305c';
  x.fillRect(0, 0, 128, 2048);
  if (!glow) {
    x.fillStyle = '#dfe9ff';
    x.fillRect(0, 0, 30, 2048);
    x.fillRect(98, 0, 30, 2048);
    x.fillStyle = '#8fb4e8';
    x.fillRect(28, 0, 5, 2048);
    x.fillRect(95, 0, 5, 2048);
  }
  const R: [number, number][][][] = [
    [[[-1, -1], [0.8, 0], [-1, 1]], [[-1, -1], [-1, 1]]],
    [[[0, -1], [0, 1]], [[-0.8, -0.3], [0, -1], [0.8, -0.3]]],
    [[[-0.8, -1], [0.8, 1]], [[0.8, -1], [-0.8, 1]]],
    [[[-0.8, 1], [-0.8, -1], [0.8, -0.2], [-0.8, 0.4]]],
    [[[-0.8, -1], [-0.8, 1]], [[0.8, -1], [0.8, 1]], [[-0.8, -0.3], [0.8, 0.3]]],
    [[[0, -1], [0.9, 0], [0, 1], [-0.9, 0], [0, -1]]],
  ];
  x.lineCap = 'round';
  x.lineJoin = 'round';
  for (let i = 0; i < 13; i++) {
    const y = 130 + i * 138;
    for (const [w, col] of glow
      ? ([
          [20, 'rgba(0,120,200,0.45)'],
          [12, '#19c8ff'],
          [6, '#d8fcff'],
        ] as [number, string][])
      : ([[9, '#4fe0ff']] as [number, string][])) {
      x.strokeStyle = col;
      x.lineWidth = w;
      for (const l of R[i % 6]) {
        x.beginPath();
        l.forEach(([a, b], k) => (k ? x.lineTo(64 + a * 19, y + b * 40) : x.moveTo(64 + a * 19, y + b * 40)));
        x.stroke();
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Ula: kabza merkezde, namlu −z (elde oldugu gibi), keskin yuz +x. Boy ~1.3 m. */
export class Ula {
  readonly root = new THREE.Group();
  readonly blade: THREE.ShaderMaterial;
  readonly L = 1.08;
  readonly BASE = 0.115;

  constructor() {
    const steel = toon({ map: null, metal: METAL, rim: 0.6, side: THREE.DoubleSide, line: 1.7 });
    const gold = toon({ metal: GOLD, rim: 0.2, side: THREE.DoubleSide, line: 1.5, ink: [0.2, 0.09, 0.05] });
    const leather = toon({ color: 0x7a452a, s1: [0.62, 0.55, 0.62], s2: [0.4, 0.32, 0.42], line: 1.3, ink: [0.1, 0.04, 0.03] });
    this.blade = toon({ map: runes(false), metal: METAL, rim: 0.9, emi: [1.1, 1.1, 1.1], emiMap: runes(true), side: THREE.DoubleSide, line: 1.8, ink: [0.07, 0.13, 0.3] });
    void steel;

    // Namlu: kesiti yassi altigen
    const P: number[] = [];
    const U: number[] = [];
    const I: number[] = [];
    const n = 40;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const z = -this.BASE - t * this.L;
      const tip = t > 0.84 ? Math.max(0, 1 - Math.pow((t - 0.84) / 0.16, 1.15)) : 1;
      const w = (0.052 - 0.008 * t + 0.004 * Math.sin(t * Math.PI)) * tip;
      const h = 0.0105 * (1 - 0.35 * t) * Math.pow(tip, 0.6);
      const f = 0.34;
      const pts: [number, number, number][] = [
        [-w, 0, 0],
        [-w * f, h, 0.25],
        [w * f, h, 0.75],
        [w, 0, 1],
        [w * f, -h, 0.75],
        [-w * f, -h, 0.25],
      ];
      for (const [x, y, u] of pts) {
        P.push(x, y, z);
        U.push(u, 1 - t * 0.98);
      }
    }
    for (let i = 0; i < n; i++)
      for (let k = 0; k < 6; k++) {
        const a = i * 6 + k;
        const b = i * 6 + ((k + 1) % 6);
        I.push(a, a + 6, b, b, a + 6, b + 6);
      }
    let g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    g.setIndex(I);
    // Yuzler arasi keskin: yuz basina normal
    g = g.toNonIndexed();
    g.computeVertexNormals();
    this.add(g, this.blade);

    // Balcak: iki ejder kanadi
    for (const s of [-1, 1]) {
      const sh = new THREE.Shape();
      sh.moveTo(0.012, 0.022);
      sh.bezierCurveTo(0.06, 0.02, 0.09, 0.05, 0.158, 0.098);
      sh.lineTo(0.148, 0.052);
      sh.lineTo(0.182, 0.05);
      sh.lineTo(0.14, 0.016);
      sh.lineTo(0.15, -0.006);
      sh.bezierCurveTo(0.1, -0.012, 0.06, -0.03, 0.012, -0.026);
      sh.closePath();
      const e = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.007, bevelSize: 0.006, bevelSegments: 3, curveSegments: 14 });
      e.translate(0, 0, -0.006);
      e.rotateX(-Math.PI / 2);
      e.scale(s * 0.8, 0.9, 0.85);
      e.translate(0, 0, -0.098);
      this.add(e, gold);
    }
    const hub = new THREE.OctahedronGeometry(0.032, 0);
    hub.scale(1, 0.72, 1.25);
    hub.translate(0, 0, -0.098);
    this.add(hub.toNonIndexed(), gold);
    const ruby = toon({ color: 0xff4a5a, s1: [0.8, 0.4, 0.55], s2: [0.5, 0.2, 0.4], t1: 0.5, emi: [0.5, 0.06, 0.08], rim: 0.5, line: 0, side: THREE.DoubleSide });
    for (const y of [-1, 1]) {
      const r = new THREE.OctahedronGeometry(0.017, 0);
      r.scale(0.8, 0.8, 1.3);
      r.translate(0, y * 0.017, -0.098);
      this.add(r.toNonIndexed(), ruby);
    }
    const cy = toon({ color: 0x9ff4ff, emi: [0.2, 0.7, 0.8], line: 0, side: THREE.DoubleSide });
    for (const s of [-1, 1]) {
      const r = new THREE.OctahedronGeometry(0.0095, 0);
      r.scale(1, 1.5, 1);
      r.translate(s * 0.07, 0, -0.119);
      this.add(r.toNonIndexed(), cy);
    }
    // Kabza: deri sargi (bogumlu)
    const pr: THREE.Vector2[] = [];
    for (let i = 0; i <= 44; i++) {
      const t = i / 44;
      pr.push(new THREE.Vector2(0.0145 + 0.0022 * Math.abs(Math.sin(t * Math.PI * 8)) - 0.002 * t, -0.085 + t * 0.2));
    }
    const lg = new THREE.LatheGeometry(pr, 14);
    lg.rotateX(Math.PI / 2);
    this.add(lg, leather);
    for (const z of [-0.078, 0.112]) {
      const t = new THREE.TorusGeometry(0.0165, 0.005, 8, 18);
      t.translate(0, 0, z);
      this.add(t, gold);
    }
    // Ejder basi
    const d = new THREE.Shape();
    d.moveTo(-0.016, 0);
    d.lineTo(0.017, 0);
    d.bezierCurveTo(0.03, 0.016, 0.036, 0.022, 0.056, 0.031);
    d.lineTo(0.06, 0.042);
    d.lineTo(0.03, 0.046);
    d.lineTo(0.052, 0.053);
    d.lineTo(0.03, 0.06);
    d.bezierCurveTo(0.006, 0.066, -0.014, 0.058, -0.02, 0.05);
    d.lineTo(-0.048, 0.054);
    d.lineTo(-0.024, 0.034);
    d.lineTo(-0.044, 0.026);
    d.lineTo(-0.02, 0.016);
    d.closePath();
    const de = new THREE.ExtrudeGeometry(d, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.005, bevelSegments: 3, curveSegments: 10 });
    de.translate(0, 0, -0.006);
    de.rotateX(Math.PI / 2);
    de.scale(0.82, 0.82, 0.82);
    de.translate(0, 0, 0.115);
    this.add(de, gold);
    for (const y of [-1, 1]) {
      const e = new THREE.SphereGeometry(0.0062, 10, 8);
      e.translate(0.011, y * 0.013, 0.137);
      this.add(e, ruby);
    }
  }

  private add(g: THREE.BufferGeometry, m: THREE.ShaderMaterial): void {
    const o = new THREE.Mesh(keep(g), m);
    o.frustumCulled = false;
    this.root.add(o);
    if (m.userData.line > 0) outline(o);
  }

  /** Namlu uzerinde nokta (dunya). 0 dip, 1 uc. */
  at(t: number, out = new THREE.Vector3()): THREE.Vector3 {
    return this.root.localToWorld(out.set(0, 0, -this.BASE - this.L * t));
  }
}
