import * as THREE from 'three';
import { both, hornGeo, keep, path, type Paint } from './fiend';
import { outline, toon } from './toon';

export type N3 = [number, number, number];
export const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const vec = (a: number[]): THREE.Vector3 => V(a[0], a[1], a[2]);

/**
 * Kemik: `a`dan `b`ye uzanan, uclari `r0` ve `r1` kalinliginda et. `on` verilirse kemik degil, o kemige yapisik
 * et parcasidir (kas, sirt kamburu). `s` ezikligi: [x, y, z] carpanlari.
 */
export interface Limb {
  n: string;
  up?: string;
  on?: string;
  a: N3;
  b: N3;
  r0: number;
  r1: number;
  s?: N3;
}
const frame = (d: THREE.Vector3, p: THREE.Vector3): THREE.Matrix4 => {
  const x = d.clone().normalize();
  const y = p.clone().addScaledVector(x, -p.dot(x));
  if (y.lengthSq() < 1e-7) y.set(-x.y, x.x, 0.13).addScaledVector(x, -y.dot(x));
  y.normalize();
  return new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y));
};
/** (a1, b1) eksenlerini (a2, b2) uzerine getiren donus */
export const turnTo = (a1: THREE.Vector3, b1: THREE.Vector3, a2: THREE.Vector3, b2: THREE.Vector3): THREE.Quaternion =>
  new THREE.Quaternion().setFromRotationMatrix(frame(a2, b2).multiply(frame(a1, b1).transpose()));

/**
 * Kemiklerin etrafina yumusakca birlesen tek parca et orer (isaretli uzaklik alani + yuzey agi) ve kemiklere
 * baglar. Boylece dort ayakli, orumcek gibi govdelerin eklemlerinde dikis gorunmez, murekkep cizgisi butun kalir.
 */
export class Beast {
  readonly root = new THREE.Group();
  readonly body = new THREE.Group();
  readonly bones = new Map<string, THREE.Bone>();
  readonly rest = new Map<string, Limb>();
  readonly wp = new Map<string, THREE.Vector3>();
  readonly wq = new Map<string, THREE.Quaternion>();
  private readonly order: string[] = [];
  mesh!: THREE.SkinnedMesh;
  live: ((u: number, a: string) => void)[] = [];
  /** Poz: hareketin adi ve evresi */
  act: (a: string, u: number) => void = () => undefined;

  constructor() {
    this.root.add(this.body);
  }

  grow(L: Limb[], mat: THREE.ShaderMaterial, o: { h: number; k: number; soft?: number; paint?: (p: THREE.Vector3, bone: string) => N3; uv?: (p: THREE.Vector3, n: THREE.Vector3) => [number, number] }): this {
    for (const l of L) {
      if (l.on) continue;
      const b = new THREE.Bone();
      b.name = l.n;
      this.bones.set(l.n, b);
      this.rest.set(l.n, l);
      this.order.push(l.n);
      const p = l.up ? this.rest.get(l.up)!.a : [0, 0, 0];
      b.position.set(l.a[0] - p[0], l.a[1] - p[1], l.a[2] - p[2]);
      (l.up ? this.bones.get(l.up)! : this.body).add(b);
    }
    const { h, k } = o;
    // Alan: her kemik yalniz cevresindeki hucrelere yazilir
    const lo = V(1e9, 1e9, 1e9);
    const hi = V(-1e9, -1e9, -1e9);
    for (const l of L) for (const [q, r] of [[l.a, l.r0], [l.b, l.r1]] as [N3, number][]) {
      const m = r * Math.max(...(l.s ?? [1])) + 0.06;
      lo.min(V(q[0] - m, q[1] - m, q[2] - m));
      hi.max(V(q[0] + m, q[1] + m, q[2] + m));
    }
    const N = [0, 1, 2].map((i) => Math.ceil((hi.getComponent(i) - lo.getComponent(i)) / h) + 2);
    const S = new Float32Array(N[0] * N[1] * N[2]);
    const D = L.map((l) => {
      const a = vec(l.a);
      const ab = vec(l.b).sub(a);
      const q = ab.lengthSq() || 1e-9;
      const s = l.s ?? [1, 1, 1];
      return (x: number, y: number, z: number): number => {
        const [px, py, pz] = [x - a.x, y - a.y, z - a.z];
        const t = Math.max(0, Math.min(1, (px * ab.x + py * ab.y + pz * ab.z) / q));
        const [dx, dy, dz] = [(px - ab.x * t) / s[0], (py - ab.y * t) / s[1], (pz - ab.z * t) / s[2]];
        return (Math.sqrt(dx * dx + dy * dy + dz * dz) - (l.r0 + (l.r1 - l.r0) * t)) * Math.min(s[0], s[1], s[2]);
      };
    });
    const at = (i: number, j: number, m: number): number => i + N[0] * (j + N[1] * m);
    L.forEach((l, n) => {
      const pad = Math.max(l.r0, l.r1) * Math.max(...(l.s ?? [1])) + k * 7;
      const c0 = [0, 1, 2].map((i) => Math.max(0, Math.floor((Math.min(l.a[i], l.b[i]) - pad - lo.getComponent(i)) / h)));
      const c1 = [0, 1, 2].map((i) => Math.min(N[i] - 1, Math.ceil((Math.max(l.a[i], l.b[i]) + pad - lo.getComponent(i)) / h)));
      for (let m = c0[2]; m <= c1[2]; m++) for (let j = c0[1]; j <= c1[1]; j++) for (let i = c0[0]; i <= c1[0]; i++)
        S[at(i, j, m)] += Math.exp(-D[n](lo.x + i * h, lo.y + j * h, lo.z + m * h) / k);
    });
    const f = (x: number, y: number, z: number): number => {
      let s = 0;
      for (const d of D) s += Math.exp(-d(x, y, z) / k);
      return -k * Math.log(s + 1e-30);
    };
    // Yuzey agi: isaret degisen her hucreye bir nokta
    const id = new Int32Array(S.length).fill(-1);
    const P: number[] = [];
    const inside = (q: number): boolean => S[q] > 1;
    const val = (q: number): number => -k * Math.log(S[q] + 1e-30);
    for (let m = 0; m < N[2] - 1; m++) for (let j = 0; j < N[1] - 1; j++) for (let i = 0; i < N[0] - 1; i++) {
      let c = 0;
      const p = [0, 0, 0];
      for (const [d, e] of EDGES) {
        const qa = at(i + d[0], j + d[1], m + d[2]);
        const qb = at(i + e[0], j + e[1], m + e[2]);
        if (inside(qa) === inside(qb)) continue;
        const [va, vb] = [val(qa), val(qb)];
        const t = va / (va - vb);
        for (let q = 0; q < 3; q++) p[q] += d[q] + (e[q] - d[q]) * t;
        c++;
      }
      if (!c) continue;
      id[at(i, j, m)] = P.length / 3;
      P.push(lo.x + (i + p[0] / c) * h, lo.y + (j + p[1] / c) * h, lo.z + (m + p[2] / c) * h);
    }
    const I: number[] = [];
    const AX = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    for (let m = 1; m < N[2] - 1; m++) for (let j = 1; j < N[1] - 1; j++) for (let i = 1; i < N[0] - 1; i++) {
      const q = at(i, j, m);
      for (let a = 0; a < 3; a++) {
        const e = at(i + AX[a][0], j + AX[a][1], m + AX[a][2]);
        if (inside(q) === inside(e)) continue;
        const [u, v] = [AX[(a + 1) % 3], AX[(a + 2) % 3]];
        const c = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([s, t]) => id[at(i - s * u[0] - t * v[0], j - s * u[1] - t * v[1], m - s * u[2] - t * v[2])]);
        if (c.some((x) => x < 0)) continue;
        if (inside(q)) I.push(c[0], c[1], c[2], c[0], c[2], c[3]);
        else I.push(c[0], c[2], c[1], c[0], c[3], c[2]);
      }
    }
    // Noktalar yuzeye oturur; normal alanin egimi
    const n = P.length / 3;
    const nor = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const uvs = new Float32Array(n * 2);
    const si = new Uint16Array(n * 4);
    const sw = new Float32Array(n * 4);
    const own = L.map((l) => this.order.indexOf(l.on ?? l.n));
    const e = 0.004;
    const g = V();
    const soft = o.soft ?? 0.035;
    for (let i = 0; i < n; i++) {
      let [x, y, z] = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
      for (let r = 0; r < 2; r++) {
        g.set(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).multiplyScalar(1 / (2 * e));
        const l2 = g.lengthSq() || 1;
        const d = f(x, y, z) / l2;
        x -= g.x * d;
        y -= g.y * d;
        z -= g.z * d;
      }
      g.normalize();
      P[i * 3] = x;
      P[i * 3 + 1] = y;
      P[i * 3 + 2] = z;
      nor.set([g.x, g.y, g.z], i * 3);
      const w = new Map<number, number>();
      let best = 0;
      let top = 0;
      D.forEach((d, q) => {
        const s = Math.exp(-d(x, y, z) / soft);
        w.set(own[q], (w.get(own[q]) ?? 0) + s);
        if (s > top) [top, best] = [s, q];
      });
      const l = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4);
      const t = l.reduce((a, b) => a + b[1], 0);
      l.forEach(([b, s], q) => {
        si[i * 4 + q] = b;
        sw[i * 4 + q] = s / t;
      });
      const c = o.paint?.(V(x, y, z), L[best].n) ?? [1, 1, 1];
      col.set(c, i * 3);
      if (o.uv) uvs.set(o.uv(V(x, y, z), g), i * 2);
    }
    const G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    G.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    G.setAttribute('color', new THREE.BufferAttribute(col, 3));
    G.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    G.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    G.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    G.setIndex(I);
    const M = new THREE.SkinnedMesh(keep(G), mat);
    M.frustumCulled = false;
    this.body.updateMatrixWorld(true);
    M.bind(new THREE.Skeleton(this.order.map((q) => this.bones.get(q)!)), new THREE.Matrix4());
    this.body.add(M);
    outline(M);
    this.mesh = M;
    this.begin();
    return this;
  }

  /** Dinlenme uzayinda verilen parcayi kemige takar. */
  add(g: THREE.BufferGeometry, m: THREE.ShaderMaterial, bone: string): THREE.Mesh {
    const a = this.rest.get(bone)!.a;
    g.translate(-a[0], -a[1], -a[2]);
    const o = new THREE.Mesh(keep(g), m);
    o.frustumCulled = false;
    this.bones.get(bone)!.add(o);
    if (m.userData.line > 0) outline(o);
    return o;
  }
  horn(pts: number[][], r0: number, bone: string, base: N3, tip: N3, rings = 9, bump = 0.12): THREE.Mesh {
    return this.add(hornGeo(pts, r0, base, tip, rings, bump), HORN(), bone);
  }

  // ---------- poz ----------
  begin(at: number[] = [0, 0, 0]): void {
    this.body.position.set(at[0], at[1], at[2]);
    for (const n of this.order) {
      this.bones.get(n)!.quaternion.identity();
      this.wq.set(n, new THREE.Quaternion());
      this.wp.set(n, vec(this.rest.get(n)!.a));
    }
  }
  private fk(n: string): void {
    const up = this.rest.get(n)!.up;
    if (!up) {
      this.wp.set(n, vec(this.rest.get(n)!.a));
      return;
    }
    const q = this.wq.get(up)!;
    this.wp.set(n, vec(this.rest.get(n)!.a).sub(vec(this.rest.get(up)!.a)).applyQuaternion(q).add(this.wp.get(up)!));
  }
  /** Kemigin dunyadaki donusunu yazar (ustten alta sirayla cagrilir). */
  world(n: string, q: THREE.Quaternion): void {
    this.fk(n);
    const up = this.rest.get(n)!.up;
    const p = up ? this.wq.get(up)! : new THREE.Quaternion();
    this.wq.set(n, q.clone());
    this.bones.get(n)!.quaternion.copy(p.clone().invert().multiply(q));
  }
  /** Ust kemige gore donus: [one egilme, sola donme, yana yatma] */
  rot(n: string, x: number, y = 0, z = 0): void {
    const up = this.rest.get(n)!.up;
    const p = up ? this.wq.get(up)! : new THREE.Quaternion();
    this.world(n, p.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'))));
  }
  /** Kemigin ucunu verilen yone cevirir. */
  aim(n: string, d: THREE.Vector3, pole = V(0, 0, 1)): void {
    const l = this.rest.get(n)!;
    this.world(n, turnTo(vec(l.b).sub(vec(l.a)), pole, d, pole));
  }
  /** Iki kemikli bacak: ucu `t`ye deger, dizi `pole` yonune kirilir. */
  ik(hi: string, lo: string, t: THREE.Vector3, pole: THREE.Vector3): void {
    this.fk(hi);
    const [A, B] = [this.rest.get(hi)!, this.rest.get(lo)!];
    const o = this.wp.get(hi)!;
    const [a0, k0, e0] = [vec(A.a), vec(B.a), vec(B.b)];
    const [L1, L2] = [a0.distanceTo(k0), k0.distanceTo(e0)];
    const d = t.clone().sub(o);
    const l = Math.max(Math.abs(L1 - L2) + 0.01, Math.min((L1 + L2) * 0.995, d.length()));
    d.normalize();
    const a = (L1 * L1 - L2 * L2 + l * l) / (2 * l);
    const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    const p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
    const kn = o.clone().addScaledVector(d, a).addScaledVector(p, h);
    const en = o.clone().addScaledVector(d, l);
    // Dinlenme pozundaki diz yonu
    const r = e0.clone().sub(a0).normalize();
    const rp = k0.clone().sub(a0);
    rp.addScaledVector(r, -rp.dot(r));
    if (rp.lengthSq() < 1e-6) rp.copy(pole);
    this.world(hi, turnTo(k0.clone().sub(a0), rp, kn.clone().sub(o), p));
    this.world(lo, turnTo(e0.clone().sub(k0), rp, en.clone().sub(kn), p));
  }

  pose(p: { a: string; u: number }, _t: number, x = 0, z = 0, yaw = 0, y = 0): void {
    this.act(p.a, p.u);
    this.root.position.set(x, y, z);
    this.root.rotation.y = yaw;
    for (const f of this.live) f(p.u, p.a);
    this.root.updateMatrixWorld(true);
  }
}
const EDGES: [number[], number[]][] = [];
for (let c = 0; c < 8; c++) for (let a = 0; a < 3; a++) if (!(c & (1 << a))) EDGES.push([[c & 1, (c >> 1) & 1, (c >> 2) & 1], [(c | (1 << a)) & 1, ((c | (1 << a)) >> 1) & 1, ((c | (1 << a)) >> 2) & 1]]);

let horn$: THREE.ShaderMaterial | null = null;
export const HORN = (): THREE.ShaderMaterial => (horn$ ??= toon({ vcol: true, s1: [0.6, 0.52, 0.62], s2: [0.36, 0.28, 0.4], rim: 0.6, line: 1.6, side: THREE.DoubleSide, ink: [0.07, 0.03, 0.05] }));

/** Boyali yuzlu kure: `at` merkez, `s` yari olculer; on +z. */
export function mask(at: N3, s: N3, skin: string, side: N3, glow: number, f: Paint, warp?: (p: THREE.Vector3, d: THREE.Vector3) => void): [THREE.BufferGeometry, THREE.ShaderMaterial] {
  const g = new THREE.SphereGeometry(1, 48, 36);
  const p = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  const col = new Float32Array(p.count * 3);
  const d = V();
  for (let i = 0; i < p.count; i++) {
    d.fromBufferAttribute(p as THREE.BufferAttribute, i);
    // Arka yarida resim yok: duz ten
    if (d.z < -0.08) uv.setXY(i, 0.02, 0.02);
    else uv.setXY(i, 0.5 + d.x * 0.5, 0.5 + d.y * 0.5);
    const q = V(d.x * s[0], d.y * s[1], d.z * s[2]);
    warp?.(q, d);
    p.setXYZ(i, q.x + at[0], q.y + at[1], q.z + at[2]);
    const k = Math.max(0, Math.min(1, (0.35 - d.z) / 0.5));
    [0, 1, 2].forEach((c) => (col[i * 3 + c] = 1 + (side[c] - 1) * k));
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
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
  const [b, e] = mk();
  x.fillStyle = skin;
  x.fillRect(-256, -256, 512, 512);
  e.fillStyle = '#000';
  e.fillRect(-256, -256, 512, 512);
  f(x, e);
  const [m1, m2] = [a, b].map((c) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = 8;
    return t;
  });
  return [g, toon({ map: m1, emiMap: m2, emi: [glow, glow, glow], vcol: true, s1: [0.6, 0.5, 0.66], s2: [0.34, 0.25, 0.44], t1: 0.54, t2: 0.32, rim: 0.9, line: 1.8, ink: [0.05, 0.02, 0.05] })];
}
/** Parlayan boncuk goz. */
export function bead(at: N3, r: number, c: number, emi: N3): [THREE.BufferGeometry, THREE.ShaderMaterial] {
  const g = new THREE.SphereGeometry(r, 14, 10);
  g.translate(at[0], at[1], at[2]);
  return [g, toon({ color: c, emi, rim: 0, line: 1.1, ink: [0.1, 0.0, 0.02] })];
}
/** Yontulmus kaya: kosesi kirik kutu, yuzleri duz. */
export function rock(w: number, h: number, d: number, seed: number, rough = 0.16, seg = 3): THREE.BufferGeometry {
  const b = new THREE.BoxGeometry(1, 1, 1, seg, seg, seg);
  const p = b.getAttribute('position');
  const hash = (x: number, y: number, z: number, k: number): number => {
    const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 53.3 + k * 19.19) * 43758.5453;
    return s - Math.floor(s) - 0.5;
  };
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const e = [x, y, z].filter((q) => Math.abs(q) > 0.49).length;
    // Koseler ve ayritlar icerlek
    const c = e === 3 ? 0.78 : e === 2 ? 0.9 : 1.02;
    const n = [0, 1, 2].map((k) => hash(Math.round(x * 90), Math.round(y * 90), Math.round(z * 90), k) * rough);
    p.setXYZ(i, (x * c + n[0]) * w, (y * c + n[1]) * h, (z * c + n[2]) * d);
  }
  const g = b.toNonIndexed();
  g.computeVertexNormals();
  return g;
}
export { both, hornGeo, keep, path };
