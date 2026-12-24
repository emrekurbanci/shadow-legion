import * as THREE from 'three';
import { bracers } from './boss';
import { both, DARKGOLD, Fiend, hornGeo, IRON, keep, path } from './fiend';
import { cuirass, helm, KINDS, robe, spaulder, type Kind } from './horde';
import { run } from './moves';
import { pose, type Pose } from './rig';
import { outline, toon } from './toon';

type N3 = [number, number, number];
const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const sin = Math.sin;
const cos = Math.cos;
const J = 'J_Bip_';
const io = (k: number): number => ((k = Math.min(1, Math.max(0, k))), k * k * (3 - 2 * k));
const out = (k: number): number => 1 - (1 - Math.min(1, Math.max(0, k))) ** 2.4;
const inn = (k: number): number => Math.min(1, Math.max(0, k)) ** 2.2;
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const mixP = (a: Pose, b: Pose, k: number): Pose => {
  const o = {} as any;
  for (const q of Object.keys(a) as (keyof Pose)[]) o[q] = a[q].map((x, i) => x + (b[q][i] - x) * k);
  return o;
};

/** Bacaklari siler: suzulen varliklar icin. */
function legless(f: Fiend, y = 0.86): void {
  for (const q of f.body) {
    const P = q.geometry.getAttribute('position');
    const K = q.geometry.getAttribute('aKeep') as THREE.BufferAttribute;
    for (let i = 0; i < P.count; i++) if (P.getY(i) < y && Math.abs(P.getX(i)) < 0.32) K.setX(i, -1);
    K.needsUpdate = true;
  }
}
/** Elde tutulan silah: `g` boyunca -z yonune uzanir, agzi +x. */
function hold(f: Fiend, g: THREE.BufferGeometry, m: THREE.ShaderMaterial): void {
  g.translate(0.078, -0.03, 0);
  f.add(g, m, 'R_Hand');
}
/** Kesit boyunca kalinlasan yay seklinde agiz. */
function sickle(R: number, a0: number, a1: number, w: number, th: number): THREE.BufferGeometry {
  const N = 22;
  const P: number[] = [];
  const I: number[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const a = a0 + (a1 - a0) * t;
    const q = w * Math.pow(sin(Math.PI * Math.min(1, 0.18 + (1 - t) * 0.82) * 0.5 + 0.0001), 0.9) * (1 - t ** 3);
    const c = V(cos(a) * R, 0, sin(a) * R);
    const n = V(cos(a), 0, sin(a));
    // sirt, iki yan, agiz
    for (const [r, y] of [[q * 0.35, 0], [0, th], [-q, 0], [0, -th]]) P.push(...c.clone().addScaledVector(n, r).setY(y * (1 - t * 0.7)).toArray());
    if (i < N) for (let k = 0; k < 4; k++) {
      const [x, y] = [i * 4 + k, i * 4 + ((k + 1) % 4)];
      I.push(x, y, x + 4, y, y + 4, x + 4);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  const q = g.toNonIndexed();
  q.computeVertexNormals();
  return q;
}
const STEEL = (k = 0.5): THREE.ShaderMaterial => toon({ color: 0xc8ccde, metal: IRON, rim: k, side: THREE.DoubleSide, line: 1.8, ink: [0.03, 0.02, 0.05] });

// ---------- Agitci: tirpanli hayalet ----------
const hover = (u: number, o: Partial<Pose>): Pose => {
  const w = u * TAU;
  return pose({
    hip: [0.02 * sin(w), 1.02 + 0.045 * sin(w), 0],
    hipR: [0.22, 0, 0.03 * sin(w)],
    chest: [0.2, 0.08 * sin(w + 1), 0.04 * sin(w)],
    head: [0.02, 0.06 * sin(w), 0.05 * cos(w)],
    RF: [-0.08, 0.34, -0.34],
    RFr: [1.2, 0, 0],
    LF: [0.08, 0.38, -0.3],
    LFr: [1.2, 0, 0],
    elR: [-1, 0.1, -0.3],
    elL: [1, 0.1, -0.3],
    grip: [0, 0.05, 0.9],
    toe: [0.3, 0.3],
    ...o,
  });
};
const REAP_IDLE: Partial<Pose> = { RH: [-0.2, 1.06, 0.34], LH: [0.26, 1.24, 0.3], blade: [0.62, 0.74, 0.1], edge: [0.3, -0.1, 0.95] };
const REAP_UP = hover(0.25, { hip: [0, 1.12, -0.1], hipR: [0.02, -0.4, 0], chest: [-0.14, -0.6, 0], head: [0.1, 0.5, 0], RH: [-0.44, 1.5, -0.04], LH: [-0.14, 1.36, 0.26], blade: [-0.5, 0.72, -0.5], edge: [0.8, 0.5, 0.2] });
const REAP_MID = hover(0.25, { hip: [0, 0.94, 0.14], hipR: [0.4, 0.2, 0], chest: [0.36, 0.3, 0], head: [-0.1, -0.2, 0], RH: [-0.1, 1.04, 0.52], LH: [0.2, 1.0, 0.44], blade: [-0.32, -0.06, 0.95], edge: [0.95, -0.1, 0.3] });
const REAP_END = hover(0.25, { hip: [0, 0.9, 0.16], hipR: [0.42, 0.6, 0], chest: [0.36, 0.7, 0], head: [-0.1, -0.7, 0], RH: [0.2, 0.98, 0.42], LH: [0.42, 0.96, 0.2], blade: [0.86, -0.1, 0.4], edge: [0.4, -0.1, -0.9] });
const wraith: Kind = {
  id: 'wraith',
  upm: 60,
  make: async () => {
    const f = await new Fiend().init({ color: 0x24403e, dark: [0.03, 0.06, 0.07], crack: [0.3, 1.5, 1.05], cells: 8, bulk: -0.004 });
    f.size({ all: 1.02, head: 1.3, arms: 1.16, hands: 1.5, legs: 1, torso: 1.04 });
    legless(f, 0.9);
    f.head(
      { w: 0.092, h: 0.124, d: 0.094, jaw: 0.02, snout: 0.0, brow: 0.016 },
      '#e8efe2',
      (x, g) => {
        both(x, () => {
          x.fillStyle = '#07110f';
          x.beginPath();
          x.ellipse(72, -26, 50, 46, -0.2, 0, 7);
          x.fill();
          path(x, [[2, 22], [20, 60], [4, 56]]);
          x.fill();
          x.fillStyle = 'rgba(60,110,100,0.4)';
          path(x, [[120, -120], [240, -60], [220, 200], [110, 210], [150, 60]]);
          x.fill();
        });
        for (const c of [x, g])
          both(c, () => {
            c.shadowColor = '#38ffc0';
            c.shadowBlur = 40;
            c.fillStyle = '#5affd0';
            c.beginPath();
            c.ellipse(72, -22, 19, 23, 0, 0, 7);
            c.fill();
            c.fill();
            c.shadowBlur = 0;
            c.fillStyle = '#eafff8';
            c.beginPath();
            c.arc(72, -22, 9, 0, 7);
            c.fill();
          });
        // Dikili agiz
        x.strokeStyle = '#0c1a17';
        x.lineWidth = 9;
        path(x, [[-104, 96], [-40, 112], [40, 112], [104, 96]], false);
        x.stroke();
        x.lineWidth = 6;
        for (let i = -4; i <= 4; i++) {
          path(x, [[i * 24, 92 + 14 * (1 - Math.abs(i) / 5)], [i * 24, 128 + 8 * (1 - Math.abs(i) / 5)]], false);
          x.stroke();
        }
      },
      [0.32, 0.4, 0.38],
      1.4,
    );
    robe(f, 0x1f3b44);
    f.rags(0x1f3b44, 15, 1.12, 5);
    f.rags(0x12262e, 12, 1.24, 31);
    f.claws(0.06, 0.012, [0.2, 0.3, 0.28], [0.9, 1, 0.95]);
    // Tirpan: uzun sap, ay gibi agiz
    const s = new THREE.CylinderGeometry(0.017, 0.022, 1.62, 9);
    s.rotateX(Math.PI / 2);
    s.translate(0, 0, -0.26);
    hold(f, s, toon({ color: 0x4a3a40, rim: 0.5, line: 1.6, ink: [0.04, 0.02, 0.04] }));
    const k = sickle(0.56, -1.42, 0.34, 0.15, 0.022);
    k.translate(0.02, 0, -0.5);
    hold(f, k, STEEL(0.9));
    return f;
  },
  run: (u) => hover(u, REAP_IDLE),
  wind: REAP_UP,
  strike: (u) => (u < 0.4 ? mixP(REAP_UP, REAP_MID, inn(u / 0.4)) : u < 0.62 ? mixP(REAP_MID, REAP_END, out((u - 0.4) / 0.22)) : mixP(REAP_END, hover(0.1, REAP_IDLE), 0.7 * io((u - 0.62) / 0.38))),
};

// ---------- Muhurlu Muhafiz: kalkanli ----------
class Guard extends Fiend {
  readonly shield = new THREE.Group();
  pose(p: Pose & { sh?: number[] }, t: number, x = 0, z = 0, yaw = 0, y = 0): void {
    super.pose(p, t, x, z, yaw, y);
    const [sx, sy, sz, ry, rx] = p.sh ?? [0.16, 0.92, 0.36, 0.12, 0.06];
    this.shield.position.set(sx, sy, sz);
    this.shield.rotation.set(rx, ry, 0, 'YXZ');
    this.root.updateMatrixWorld(true);
  }
}
const march = (u: number): Pose & { sh: number[] } => {
  const w = u * TAU;
  const r = run(u, 0.16);
  const step = (p: number): number[] => {
    p = ((p % 1) + 1) % 1;
    return p < 0.6 ? [0.22 - 0.44 * (p / 0.6), 0.141] : [-0.22 + 0.44 * ((p - 0.6) / 0.4), 0.141 + 0.11 * sin(((p - 0.6) / 0.4) * Math.PI)];
  };
  const [a, b] = [step(u), step(u + 0.5)];
  const by = 0.02 * cos(w * 2);
  return {
    ...pose({
      ...r,
      hip: [0.02 * sin(w), 0.84 + by, 0],
      hipR: [0.1, -0.2 + 0.08 * cos(w), 0.03 * sin(w)],
      chest: [0.16, -0.12, 0],
      head: [-0.12, 0.25, 0],
      RH: [-0.44, 1.02 + by, -0.04],
      blade: [0.1, 0.42, 0.9],
      edge: [0, -0.9, 0.42],
      elR: [-0.9, 0.1, -0.6],
      LH: [0.12, 1.04 + by, 0.3],
      elL: [0.9, -0.2, -0.2],
      RF: [-0.17, a[1], a[0]],
      RFr: [a[0] < -0.12 ? 0.3 : 0, -0.4, 0],
      LF: [0.16, b[1], b[0]],
      LFr: [b[0] < -0.12 ? 0.3 : 0, 0.1, 0],
      grip: [0, 0.05, 1],
      toe: [0, 0],
    }),
    sh: [0.14, 0.88 + by, 0.42, 0.1 + 0.04 * sin(w), 0.05],
  };
};
const guard: Kind = {
  id: 'guard',
  upm: 60,
  make: async () => {
    const f = await new Guard().init({ color: 0x2c3a5c, dark: [0.04, 0.05, 0.1], crack: [0.3, 0.9, 1.6], cells: 7, bulk: 0.018 }) as Guard;
    f.size({ all: 1.06, head: 1.06, arms: 1.2, hands: 1.4, legs: 1.0, feet: 1.3, torso: 1.3 });
    const BLUE: N3[] = [[0.05, 0.07, 0.15], [0.14, 0.19, 0.36], [0.32, 0.42, 0.66], [0.82, 0.9, 1.05]];
    helm(f, 1.02, BLUE);
    cuirass(f, BLUE);
    spaulder(f, 0.115, true, BLUE);
    bracers(f, toon({ color: 0xb4b4c8, metal: BLUE, rim: 0.5, side: THREE.DoubleSide, line: 1.8, ink: [0.03, 0.02, 0.05] }), toon({ metal: DARKGOLD, rim: 0.15, side: THREE.DoubleSide, line: 1.2, ink: [0.1, 0.03, 0.02] }));
    f.rags(0x2a1a4a, 11, 0.56, 15);
    // Tepelik
    const plume = toon({ color: 0x7a2ad0, rim: 0.8, line: 1.5, ink: [0.05, 0.02, 0.08], side: THREE.DoubleSide });
    for (let i = 0; i < 5; i++) {
      const g = hornGeo([[0, 0.2 - i * 0.012, -0.06 + i * 0.035], [0, 0.36 - i * 0.02, 0.0 + i * 0.05], [0, 0.4 - i * 0.05, 0.16 + i * 0.05], [0, 0.26 - i * 0.06, 0.28 + i * 0.03]], 0.034, [1, 1, 1], [1, 1, 1], 0, 0);
      g.deleteAttribute('color');
      f.add(g, plume, 'C_Head');
    }
    // Kisa kilic
    const sh = new THREE.Shape();
    sh.moveTo(-0.034, 0.05);
    sh.lineTo(-0.044, 0.52);
    sh.lineTo(0, 0.68);
    sh.lineTo(0.044, 0.52);
    sh.lineTo(0.034, 0.05);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.009, bevelSize: 0.008, bevelSegments: 1 });
    g.translate(0, 0, -0.005);
    g.rotateX(-Math.PI / 2);
    hold(f, g, STEEL());
    const h = new THREE.CylinderGeometry(0.016, 0.018, 0.16, 8);
    h.rotateX(Math.PI / 2);
    h.translate(0, 0, 0.03);
    hold(f, h, toon({ color: 0x2a1a2a, line: 1.4 }));
    const q = new THREE.BoxGeometry(0.17, 0.03, 0.03);
    q.translate(0, 0, -0.05);
    hold(f, q, toon({ metal: DARKGOLD, line: 1.4 }));
    // Boy kalkani: kavisli, ustunde parlayan muhur
    const W = 0.36;
    const H = 1.06;
    const P: number[] = [];
    const U: number[] = [];
    const I: number[] = [];
    const nu = 14;
    const nv = 18;
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const u = (i / nu) * 2 - 1;
        const v = j / nv;
        const w = v < 0.62 ? 1 - 0.1 * (1 - v / 0.62) * 0 : Math.sqrt(Math.max(0, 1 - ((v - 0.62) / 0.38) ** 1.7));
        const top = v < 0.02 ? 0.05 * (1 - Math.abs(u)) : 0;
        P.push(u * W * w, H / 2 - v * H + top, 0.1 * (1 - u * u * w * w) - 0.02);
        U.push((u * w + 1) / 2, 1 - v);
      }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i;
      I.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2);
    }
    const G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    G.setIndex(I);
    G.computeVertexNormals();
    const mk = (glow: boolean): THREE.Texture => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 768;
      const x = c.getContext('2d')!;
      x.fillStyle = glow ? '#000' : '#5a6a98';
      x.fillRect(0, 0, 512, 768);
      if (!glow) {
        const l = x.createLinearGradient(0, 0, 512, 0);
        l.addColorStop(0, '#33406a');
        l.addColorStop(0.45, '#8494c4');
        l.addColorStop(1, '#36426c');
        x.fillStyle = l;
        x.fillRect(0, 0, 512, 768);
        let s = 9;
        const r = (): number => ((s = (s * 16807) % 2147483647) / 2147483647);
        for (let i = 0; i < 40; i++) {
          x.strokeStyle = r() < 0.5 ? 'rgba(20,24,50,0.4)' : 'rgba(255,255,255,0.4)';
          x.lineWidth = 1 + r() * 3;
          x.beginPath();
          const [a, b] = [r() * 512, r() * 768];
          x.moveTo(a, b);
          x.lineTo(a + (r() - 0.5) * 90, b + (r() - 0.5) * 60);
          x.stroke();
        }
        x.strokeStyle = '#d0a04a';
        x.lineWidth = 34;
        x.strokeRect(0, 0, 512, 768);
        x.beginPath();
        x.moveTo(256, 0);
        x.lineTo(256, 768);
        x.lineWidth = 20;
        x.stroke();
      }
      x.save();
      x.translate(256, 320);
      x.lineCap = x.lineJoin = 'round';
      x.shadowColor = '#5ad8ff';
      x.shadowBlur = 40;
      x.strokeStyle = glow ? '#6ae0ff' : '#c8f6ff';
      x.lineWidth = 17;
      x.beginPath();
      x.arc(0, 0, 132, 0, 7);
      x.stroke();
      x.beginPath();
      x.moveTo(-96, -26);
      x.quadraticCurveTo(0, -96, 96, -26);
      x.quadraticCurveTo(0, 50, -96, -26);
      x.stroke();
      x.beginPath();
      x.arc(0, -26, 24, 0, 7);
      x.stroke();
      x.beginPath();
      x.moveTo(0, 28);
      x.lineTo(0, 128);
      x.stroke();
      x.restore();
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.NoColorSpace;
      t.anisotropy = 8;
      return t;
    };
    const M = new THREE.Mesh(keep(G), toon({ map: mk(false), emiMap: mk(true), emi: [1.1, 1.1, 1.1], s1: [0.68, 0.64, 0.82], s2: [0.42, 0.38, 0.58], rim: 0.5, side: THREE.DoubleSide, line: 2.2, ink: [0.03, 0.03, 0.08] }));
    M.frustumCulled = false;
    f.shield.add(M);
    outline(M);
    f.root.add(f.shield);
    return f;
  },
  run: march,
  wind: { ...march(0.1), hip: [0, 0.78, -0.1], chest: [0.1, -0.5, 0], RH: [-0.46, 1.2, -0.24], blade: [-0.2, 0.7, 0.4], LH: [0.2, 0.98, 0.1], sh: [0.24, 0.94, 0.3, 0.5, -0.1] } as Pose,
  strike: (u) => {
    // Kalkanla omuzlar, ardindan kilici indirir
    const a = { ...march(0.1), hip: [0, 0.78, -0.1], chest: [0.1, -0.5, 0], RH: [-0.46, 1.2, -0.24], blade: [-0.2, 0.7, 0.4], LH: [0.2, 0.98, 0.1], sh: [0.24, 0.94, 0.3, 0.5, -0.1] } as any;
    const b = { ...march(0.1), hip: [0, 0.8, 0.16], hipR: [0.3, 0.3, 0], chest: [0.3, 0.4, 0], RH: [-0.3, 1.2, 0.3], blade: [0.1, 0.5, 0.85], LH: [0.1, 1.06, 0.5], sh: [0.02, 0.96, 0.66, -0.3, 0.12] } as any;
    const c = { ...b, chest: [0.4, 0.55, 0], RH: [0.02, 0.98, 0.5], blade: [0.3, -0.3, 0.9], sh: [0.3, 0.9, 0.42, 0.5, 0.05] } as any;
    return u < 0.36 ? mixP(a, b, inn(u / 0.36)) : u < 0.66 ? mixP(b, c, out((u - 0.36) / 0.3)) : mixP(c, march(0.1) as any, io((u - 0.66) / 0.34));
  },
};

// ---------- Hazine iblisi ----------
const imp = KINDS[0];
const gold: Kind = {
  id: 'gold',
  upm: 64,
  make: async () => {
    const f = await new Fiend().init({ color: 0xd99a1e, dark: [0.42, 0.2, 0.03], crack: [1.7, 1.5, 0.7], cells: 10, bulk: 0.012 });
    f.size({ all: 0.76, head: 1.95, arms: 1.12, hands: 1.55, legs: 0.86, feet: 1.25, torso: 1.02 });
    f.head(
      { w: 0.112, h: 0.108, d: 0.108, jaw: 0.012, snout: 0.006, brow: 0.014 },
      '#e8b030',
      (x, g) => {
        for (const c of [x, g])
          both(c, () => {
            c.shadowColor = '#ffffff';
            c.shadowBlur = 20;
            c.fillStyle = '#fffbe0';
            c.beginPath();
            c.ellipse(86, -40, 40, 34, 0, 0, 7);
            c.fill();
            c.shadowBlur = 0;
            c.fillStyle = c === x ? '#3a1600' : '#000';
            c.beginPath();
            c.arc(80, -36, 13, 0, 7);
            c.fill();
          });
        x.strokeStyle = '#5a2a04';
        x.lineWidth = 11;
        both(x, () => {
          path(x, [[36, -98], [80, -112], [136, -96]], false);
          x.stroke();
        });
        x.fillStyle = '#4a1204';
        path(x, [[-108, 34], [-60, 48], [0, 52], [60, 48], [108, 34], [70, 100], [0, 122], [-70, 100]]);
        x.fill();
        x.fillStyle = '#fff6d8';
        for (let i = 0; i < 8; i++) {
          const u = (i - 3.5) / 4;
          path(x, [[u * 100 - 12, 46 - 8 * u * u], [u * 100 + 12, 46 - 8 * u * u], [u * 100, 76 - 14 * u * u]]);
          x.fill();
        }
      },
      [0.66, 0.5, 0.3],
    );
    for (const s of [-1, 1]) {
      f.horn([[s * 0.062, 0.165, -0.01], [s * 0.115, 0.215, 0.0], [s * 0.135, 0.275, -0.02], [s * 0.112, 0.335, -0.055]], 0.027, 'C_Head', [0.5, 0.24, 0.05], [1.1, 1.0, 0.8]);
      f.horn([[s * 0.1, 0.1, 0.01], [s * 0.18, 0.13, 0.03], [s * 0.27, 0.19, 0.07]], 0.03, 'C_Head', [0.86, 0.56, 0.14], [0.5, 0.24, 0.04], 0, 0);
    }
    f.claws(0.06, 0.0105, [0.5, 0.24, 0.08], [1.1, 1, 0.8]);
    f.rags(0x7a1c2c, 8, 0.3, 5);
    // Sirtinda tasan cuval
    const sack = new THREE.SphereGeometry(1, 26, 20);
    const p = sack.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      const n = y > 0.55 ? 1 - (y - 0.55) * 1.35 : 1 + 0.12 * (1 - y);
      const c = 1 + 0.035 * sin(Math.atan2(z, x) * 7) * (0.5 + y);
      p.setXYZ(i, x * 0.27 * n * c, y * 0.29 + (y > 0.55 ? (y - 0.55) * 0.12 : 0), z * 0.24 * n * c);
    }
    sack.computeVertexNormals();
    sack.translate(0.02, 0.02, 0.27);
    const bag = f.add(sack, toon({ color: 0x9a6a3c, s1: [0.66, 0.56, 0.66], s2: [0.42, 0.32, 0.46], rim: 0.6, line: 1.9, ink: [0.12, 0.05, 0.03] }), 'C_UpperChest');
    const tie = new THREE.TorusGeometry(0.1, 0.022, 8, 20);
    tie.rotateX(Math.PI / 2);
    tie.translate(0.02, 0.26, 0.27);
    f.add(tie, toon({ color: 0xc02a34, line: 1.4 }), 'C_UpperChest');
    const coin = toon({ color: 0xffd048, emi: [0.25, 0.16, 0.0], s1: [0.8, 0.66, 0.5], s2: [0.6, 0.42, 0.3], rim: 0.8, line: 1.3, ink: [0.4, 0.18, 0.02] });
    for (let i = 0; i < 9; i++) {
      const g = new THREE.CylinderGeometry(0.046, 0.046, 0.014, 14);
      g.rotateX(1.1 + i);
      g.rotateZ(i * 1.7);
      const a = (i / 9) * TAU;
      g.translate(0.02 + sin(a) * 0.075, 0.33 + 0.03 * (i % 3), 0.27 + cos(a) * 0.075);
      f.add(g, coin, 'C_UpperChest');
    }
    f.live.push((q) => void (bag.rotation.z = 0.05 * sin((q / 0.6) * TAU)));
    return f;
  },
  run: (q) => {
    // Cuvali kavrayip kacar, arkasina bakar
    const w = q * TAU;
    const r = imp.run(q);
    return { ...r, chest: [0.3, 0.12 * cos(w), 0.1 * sin(w)], head: [-0.2, 0.25 * sin(w), 0.08], RH: [-0.24, 1.34, -0.08], LH: [0.24, 1.34 + 0.02 * sin(w), -0.08], elR: [-1, -0.2, 0.4], elL: [1, -0.2, 0.4], blade: [0.3, 0.4, -0.8], edge: [0, 1, 0], grip: [0, 0.2, 0.9] };
  },
};

// ---------- Kan Cadisi ----------
const drift = (u: number, o: Partial<Pose>): Pose => {
  const w = u * TAU;
  return pose({
    hip: [0.02 * sin(w), 1.16 + 0.05 * sin(w), 0],
    hipR: [0.08, 0.05 * sin(w), 0.03 * sin(w)],
    chest: [0.02, 0.08 * sin(w + 1), 0.03 * sin(w)],
    head: [0.08, 0.08 * sin(w), 0.05 * cos(w)],
    RF: [-0.07, 0.4, -0.16],
    RFr: [0.9, 0, 0],
    LF: [0.07, 0.46, -0.1],
    LFr: [0.9, 0, 0],
    elR: [-1, -0.1, -0.3],
    elL: [1, -0.1, -0.3],
    grip: [0, 0.05, 0.1],
    toe: [0.4, 0.4],
    ...o,
  });
};
const witch: Kind = {
  id: 'witch',
  upm: 92,
  make: async () => {
    const f = await new Fiend().init({ color: 0xe2c6cf, dark: [0.4, 0.06, 0.14], crack: [1.3, 0.1, 0.2], cells: 5, bulk: -0.004 });
    f.size({ all: 1.0, head: 1.3, arms: 1.04, hands: 1.3, legs: 1.0, torso: 0.98 });
    legless(f, 0.9);
    const T = toon({ color: 0xffffff, rim: 0 });
    void T;
    f.head(
      { w: 0.084, h: 0.114, d: 0.088, jaw: 0.008, snout: 0.002, brow: 0.003 },
      '#f6ecee',
      (x, g) => {
        for (const c of [x, g])
          both(c, () => {
            c.shadowColor = '#ff1838';
            c.shadowBlur = 30;
            c.fillStyle = '#ff2444';
            c.beginPath();
            c.ellipse(74, -24, 44, 19, -0.2, 0, 7);
            c.fill();
            c.shadowBlur = 0;
            c.fillStyle = '#fff0f2';
            c.beginPath();
            c.ellipse(74, -24, 13, 13, 0, 0, 7);
            c.fill();
          });
        both(x, () => {
          x.strokeStyle = '#2a0410';
          x.lineWidth = 9;
          path(x, [[24, -28], [62, -46], [126, -38]], false);
          x.stroke();
          // Kan gozyasi
          x.strokeStyle = '#c0102c';
          x.lineWidth = 8;
          path(x, [[72, 0], [76, 70], [70, 130]], false);
          x.stroke();
          x.fillStyle = '#c0102c';
          x.beginPath();
          x.arc(70, 134, 9, 0, 7);
          x.fill();
        });
        x.fillStyle = '#a00a26';
        path(x, [[-30, 74], [-10, 64], [0, 70], [10, 64], [30, 74], [12, 88], [-12, 88]]);
        x.fill();
      },
      [0.1, 0.05, 0.09],
      1.3,
    );
    const black = toon({ color: 0x24101e, s1: [0.6, 0.5, 0.68], s2: [0.36, 0.28, 0.44], rim: 1.0, side: THREE.DoubleSide, line: 1.8, ink: [0.03, 0.01, 0.03] });
    const red = toon({ color: 0xa30f2e, s1: [0.6, 0.46, 0.6], s2: [0.32, 0.2, 0.36], rim: 0.8, side: THREE.DoubleSide, line: 1.8, ink: [0.06, 0.0, 0.02] });
    const goldM = toon({ metal: DARKGOLD, rim: 0.2, line: 1.2, side: THREE.DoubleSide, ink: [0.1, 0.03, 0.02] });
    // Sac: uzun, uclari kizil
    const lock = (pts: number[][], r: number): void => {
      f.add(hornGeo(pts, r, [0.18, 0.07, 0.14], [0.85, 0.08, 0.16], 0, 0), toon({ vcol: true, s1: [0.62, 0.52, 0.7], s2: [0.38, 0.3, 0.48], rim: 0.9, line: 1.6, ink: [0.04, 0.0, 0.03], side: THREE.DoubleSide }), 'C_Head');
    };
    for (let i = 0; i < 11; i++) {
      const a = -1.7 + (i / 10) * 3.4;
      const l = 0.78 + 0.16 * cos(a);
      const [x, z] = [sin(a) * 0.092, cos(a) * 0.084];
      lock([[x * 0.9, 0.13, z], [x * 1.4, -0.06, z * 1.4 + 0.01], [x * 1.9, -l * 0.6, z * 1.9 + 0.05], [x * 2.1 + 0.03 * sin(i * 2), -l, z * 2.2 + 0.13]], 0.044);
    }
    for (const [x, l, w] of [[-0.05, 0.12, 0.034], [0.0, 0.08, 0.03], [0.05, 0.12, 0.034], [-0.09, 0.36, 0.03], [0.09, 0.36, 0.03]]) lock([[x * 0.7, 0.18, -0.04], [x * 1.1, 0.16, -0.095], [x * 1.3, 0.18 - l, -0.08]], w);
    // Sapka: genis kenar, bukuk uc
    const brim: THREE.Vector2[] = [];
    for (let i = 0; i <= 10; i++) brim.push(new THREE.Vector2(0.09 + 0.19 * (i / 10), 0.012 * sin((i / 10) * 3) - 0.03 * (i / 10) ** 2));
    for (let i = 10; i >= 0; i--) brim.push(new THREE.Vector2(0.09 + 0.19 * (i / 10), 0.018 + 0.012 * sin((i / 10) * 3) - 0.03 * (i / 10) ** 2));
    const bg = new THREE.LatheGeometry(brim, 40);
    bg.rotateX(0.6);
    bg.translate(0, 0.185, 0.02);
    f.add(bg, black, 'C_Head');
    const cone = hornGeo([[0, 0.17, 0.01], [0.0, 0.32, 0.09], [0.03, 0.45, 0.2], [0.12, 0.5, 0.32], [0.2, 0.44, 0.4]], 0.122, [1, 1, 1], [1, 1, 1], 5, 0.07);
    cone.deleteAttribute('color');
    f.add(cone, black, 'C_Head');
    const band = new THREE.TorusGeometry(0.117, 0.017, 8, 34);
    band.rotateX(Math.PI / 2 + 0.6);
    band.translate(0, 0.215, 0.036);
    f.add(band, red, 'C_Head');
    const gem = new THREE.OctahedronGeometry(0.034, 0);
    gem.translate(0, 0.288, -0.07);
    f.add(gem, toon({ color: 0xff2040, emi: [0.7, 0.06, 0.12], rim: 0.6, line: 1.2, ink: [0.3, 0, 0.04] }), 'C_Head');
    for (const s of [-1, 1]) f.horn([[s * 0.1, 0.2, 0.0], [s * 0.22, 0.27, -0.02], [s * 0.27, 0.4, -0.07], [s * 0.22, 0.5, -0.1]], 0.034, 'C_Head', [0.22, 0.06, 0.1], [0.95, 0.82, 0.74], 10, 0.15);
    // Korse ve kat kat etek
    cuirass(f, [[0.08, 0.02, 0.05], [0.26, 0.05, 0.12], [0.55, 0.14, 0.24], [1.05, 0.66, 0.62]]);
    const skirt = (r0: number, r1: number, y0: number, y1: number, waves: number, amp: number, m: THREE.ShaderMaterial): void =>
      void f.S.sheet(
        (u, v) => {
          const a = u * TAU;
          const r = r0 + (r1 - r0) * v ** 1.25 + amp * v * Math.abs(sin(a * waves));
          return V(sin(a) * r * 1.02, y0 + (y1 - y0) * v - amp * 0.7 * v * Math.abs(sin(a * waves)), 0.004 - cos(a) * r * 0.94 + 0.13 * v * v);
        },
        64,
        10,
        (_, v) => [[J + 'C_Hips', 1 - 0.3 * v], [J + 'C_Spine', 0.3 * v]],
        { mat: m, trim: 0, thick: 0.006 },
      );
    skirt(0.11, 0.38, 1.06, 0.2, 6, 0.05, red);
    skirt(0.12, 0.34, 1.07, 0.5, 5, 0.045, black);
    skirt(0.125, 0.27, 1.075, 0.78, 7, 0.03, red);
    const belt = new THREE.TorusGeometry(0.122, 0.014, 8, 36);
    belt.rotateX(Math.PI / 2);
    belt.scale(1.06, 1, 0.94);
    belt.translate(0, 0.08, 0);
    f.add(belt, goldM, 'C_Hips');
    // Bol yenler
    for (const [s, n] of [[-1, 'L'], [1, 'R']] as const)
      f.S.sheet(
        (u, v) => {
          const a = u * TAU;
          const r = 0.05 + 0.12 * v ** 1.6;
          return V(s * (0.2 + 0.33 * v), 1.34 + cos(a) * r - 0.09 * v * v, 0.004 + sin(a) * r * 0.8);
        },
        22,
        9,
        (_, v) => [[`${J}${n}_UpperArm`, Math.max(0, 1 - v * 2.4)], [`${J}${n}_LowerArm`, Math.min(1, v * 2.4)]],
        { mat: black, trim: 0.005, thick: 0.006, edges: ['v1'] },
      );
    spaulder(f, 0.075, false, [[0.08, 0.02, 0.05], [0.26, 0.05, 0.12], [0.55, 0.14, 0.24], [1.05, 0.66, 0.62]]);
    f.claws(0.12, 0.011, [0.3, 0.03, 0.08], [1, 0.3, 0.35]);
    // Ardinda donen kan muhru
    const halo = new THREE.Group();
    const hm = toon({ color: 0x8a0a20, emi: [1.0, 0.12, 0.2], rim: 0, line: 0, side: THREE.DoubleSide });
    const ringG = (r: number, w: number): void => {
      const o = new THREE.Mesh(keep(new THREE.RingGeometry(r, r + w, 60)), hm);
      halo.add(o);
    };
    ringG(0.52, 0.022);
    ringG(0.4, 0.012);
    ringG(0.2, 0.016);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const g = new THREE.CircleGeometry(i % 3 ? 0.03 : 0.055, i % 3 ? 4 : 3);
      g.rotateZ(a + (i % 3 ? 0 : -Math.PI / 6));
      g.translate(cos(a) * (i % 3 ? 0.465 : 0.6), sin(a) * (i % 3 ? 0.465 : 0.6), 0);
      halo.add(new THREE.Mesh(keep(g), hm));
    }
    for (let i = 0; i < 1; i++) {
      const g = new THREE.BufferGeometry();
      const P: number[] = [];
      for (let k = 0; k < 3; k++) {
        const [a, b] = [(k / 3) * TAU + i * Math.PI, ((k + 1) / 3) * TAU + i * Math.PI];
        const n = 0.011;
        const [p, q] = [V(cos(a) * 0.4, sin(a) * 0.4), V(cos(b) * 0.4, sin(b) * 0.4)];
        const d = q.clone().sub(p).normalize();
        const m = V(-d.y, d.x).multiplyScalar(n);
        for (const c of [p.clone().add(m), p.clone().sub(m), q.clone().sub(m), p.clone().add(m), q.clone().sub(m), q.clone().add(m)]) P.push(c.x, c.y, 0);
      }
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.computeVertexNormals();
      halo.add(new THREE.Mesh(keep(g), hm));
    }
    halo.traverse((o) => ((o.userData.noShadow = true), (o.frustumCulled = false)));
    halo.position.set(0, 0.06, 0.3);
    f.raw('C_UpperChest').add(halo);
    // Cevresinde uc kan kuresi
    const orbs: THREE.Object3D[] = [];
    for (let i = 0; i < 3; i++) {
      const o = new THREE.Mesh(keep(new THREE.SphereGeometry(0.072, 18, 14)), toon({ color: 0xc00a28, emi: [0.5, 0.03, 0.08], rim: 1.2, line: 1.7, ink: [0.25, 0, 0.03] }));
      o.frustumCulled = false;
      f.root.add(o);
      orbs.push(o, outline(o));
    }
    f.live.push((t) => {
      const u = t / 0.6;
      halo.rotation.z = (u * TAU) / 6;
      orbs.forEach((o, i) => {
        const a = (u + Math.floor(i / 2) / 3) * TAU;
        o.position.set(cos(a) * 0.62, 1.15 + 0.12 * sin(a * 2 + Math.floor(i / 2)), sin(a) * 0.62);
      });
    });
    return f;
  },
  run: (u) => drift(u, { RH: [-0.42, 1.12 + 0.03 * sin(u * TAU), 0.2], LH: [0.42, 1.12 + 0.03 * sin(u * TAU + 1), 0.2], blade: [0.5, 0.1, 0.5], edge: [-0.2, -0.3, 0.9] }),
  wind: drift(0.25, { hip: [0, 1.26, -0.08], chest: [-0.26, 0, 0], head: [-0.12, 0, 0], RH: [-0.34, 1.72, 0.06], LH: [0.34, 1.72, 0.06], blade: [0.4, 0.5, 0.4], edge: [0.2, 0.9, 0.3] }),
  hit: () => drift(0.25, { hip: [0, 1.06, 0.12], hipR: [0.3, 0, 0], chest: [0.42, 0, 0], head: [-0.1, 0, 0], RH: [-0.14, 1.06, 0.58], LH: [0.14, 1.06, 0.58], blade: [0.6, 0.3, 0.1], edge: [0.1, 0.1, 1] }),
  extra: {
    dash: [8, (u) => drift(u, { hip: [0, 1.0, 0.1], hipR: [0.85, 0, 0], chest: [0.3, 0, 0], head: [-0.5, 0, 0], RH: [-0.4, 0.98, -0.34], LH: [0.4, 0.98, -0.34], blade: [0.2, 0.1, -0.9], edge: [0, -1, 0] })],
    cast: [8, (u) => { const b = sin(u * TAU); return drift(u, { chest: [-0.2, 0.06 * b, 0], head: [-0.2, 0, 0.05 * b], RH: [-0.52, 1.5 + 0.05 * b, 0.12], LH: [0.52, 1.5 - 0.05 * b, 0.12], blade: [0.4, 0.4, 0.5], edge: [0.2, 0.8, 0.5] }); }],
  },
};
void mix;
export const KINDS2: Kind[] = [wraith, guard, gold, witch];
