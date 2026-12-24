import * as THREE from 'three';
import { GOLD, METAL } from './hero';
import { outline, toon } from './toon';

const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v));
const ss = (a: number, b: number, v: number): number => {
  const k = clamp((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};

/** Ayrinti: 1 film, dusuk deger oyun ici model. */
export const DETAIL = { k: 1 };

export interface Vert {
  p: THREE.Vector3;
  n: THREE.Vector3;
  w: Map<number, number>;
}
export interface Patch {
  v: Vert[];
  t: number[];
  loops: number[][];
}

const top4 = (w: Map<number, number>): [number[], number[]] => {
  const l = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const s = l.reduce((a, x) => a + x[1], 0) || 1;
  while (l.length < 4) l.push([0, 0]);
  return [l.map((x) => x[0]), l.map((x) => x[1] / s)];
};

/** Govde aginin f>=0 kalan parcasini duzgun kenarla keser, disari kaydirir. */
export class Smith {
  private readonly uv: Vert[] = [];
  private readonly tri: number[] = [];
  readonly meshes: THREE.SkinnedMesh[] = [];
  steel = toon({ color: 0xffffff, metal: METAL, rim: 0.55, side: THREE.DoubleSide, line: 1.7, ink: [0.09, 0.09, 0.2] });
  gold = toon({ color: 0xffffff, metal: GOLD, rim: 0.12, side: THREE.DoubleSide, line: 1.2, ink: [0.2, 0.09, 0.05] });
  gem = toon({ color: 0x66f0ff, t1: 0.45, t2: 0.2, s1: [0.4, 0.7, 0.95], s2: [0.2, 0.4, 0.8], emi: [0.1, 0.42, 0.5], rim: 0.4, line: 0, side: THREE.DoubleSide });

  private readonly body: THREE.SkinnedMesh;
  constructor(
    parts: THREE.SkinnedMesh[],
    private readonly host: THREE.Object3D,
  ) {
    const body = (this.body = parts[0]);
    const g = body.geometry;
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    const si = g.getAttribute('skinIndex');
    const sw = g.getAttribute('skinWeight');
    const key = new Map<string, number>();
    const id: number[] = [];
    const ix: number[] = parts.flatMap((o) => Array.from(o.geometry.index!.array as ArrayLike<number>));
    const used = new Set<number>(ix);
    for (let i = 0; i < p.count; i++) {
      if (!used.has(i)) {
        id.push(-1);
        continue;
      }
      const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 5e4)).join();
      let q = key.get(k);
      if (q === undefined) {
        q = this.uv.length;
        key.set(k, q);
        const w = new Map<number, number>();
        for (let c = 0; c < 4; c++) if (sw.getComponent(i, c) > 0) w.set(si.getComponent(i, c), sw.getComponent(i, c));
        this.uv.push({ p: V(p.getX(i), p.getY(i), p.getZ(i)), n: V(), w });
      }
      this.uv[q].n.add(V(n.getX(i), n.getY(i), n.getZ(i)));
      id.push(q);
    }
    for (const v of this.uv) v.n.normalize();
    for (let i = 0; i < ix.length; i += 3) this.tri.push(id[ix[i]], id[ix[i + 1]], id[ix[i + 2]]);
  }

  boneId(name: string): number {
    const i = this.body.skeleton.bones.findIndex((b) => b.name === name);
    if (i < 0) throw new Error('kemik yok: ' + name);
    return i;
  }

  cut(f: (p: THREE.Vector3, v: Vert) => number, smooth = 0, only?: (v: Vert) => boolean): Patch {
    const val = this.uv.map((v) => (only && !only(v) ? -1 : f(v.p, v)));
    const out: Vert[] = [];
    const map = new Map<string, number>();
    const vert = (a: number): number => {
      const k = 'v' + a;
      let i = map.get(k);
      if (i === undefined) {
        i = out.length;
        map.set(k, i);
        const v = this.uv[a];
        out.push({ p: v.p.clone(), n: v.n.clone(), w: new Map(v.w) });
      }
      return i;
    };
    const mid = (a: number, b: number): number => {
      const k = a < b ? `${a}_${b}` : `${b}_${a}`;
      let i = map.get(k);
      if (i === undefined) {
        i = out.length;
        map.set(k, i);
        const t = clamp(val[a] / (val[a] - val[b]), 0.02, 0.98);
        const A = this.uv[a];
        const B = this.uv[b];
        const w = new Map<number, number>();
        for (const [q, x] of A.w) w.set(q, (w.get(q) ?? 0) + x * (1 - t));
        for (const [q, x] of B.w) w.set(q, (w.get(q) ?? 0) + x * t);
        out.push({ p: A.p.clone().lerp(B.p, t), n: A.n.clone().lerp(B.n, t).normalize(), w });
      }
      return i;
    };
    const t: number[] = [];
    for (let i = 0; i < this.tri.length; i += 3) {
      const T = [this.tri[i], this.tri[i + 1], this.tri[i + 2]];
      const poly: number[] = [];
      for (let k = 0; k < 3; k++) {
        const a = T[k];
        const b = T[(k + 1) % 3];
        if (val[a] >= 0) poly.push(vert(a));
        if (val[a] >= 0 !== val[b] >= 0) poly.push(mid(a, b));
      }
      for (let k = 2; k < poly.length; k++) t.push(poly[0], poly[k - 1], poly[k]);
    }
    const pa: Patch = { v: out, t, loops: [] };
    this.findLoops(pa);
    this.relax(pa, smooth);
    return pa;
  }

  private findLoops(pa: Patch): void {
    const edge = new Map<string, [number, number, number]>();
    for (let i = 0; i < pa.t.length; i += 3)
      for (let k = 0; k < 3; k++) {
        const a = pa.t[i + k];
        const b = pa.t[i + ((k + 1) % 3)];
        const q = a < b ? `${a}_${b}` : `${b}_${a}`;
        const e = edge.get(q);
        if (e) e[2]++;
        else edge.set(q, [a, b, 1]);
      }
    const nx = new Map<number, number>();
    for (const [a, b, c] of edge.values()) if (c === 1) nx.set(a, b);
    const seen = new Set<number>();
    for (const s of nx.keys()) {
      if (seen.has(s)) continue;
      const l: number[] = [];
      let c: number | undefined = s;
      while (c !== undefined && !seen.has(c)) {
        seen.add(c);
        l.push(c);
        c = nx.get(c);
      }
      if (l.length > 5) pa.loops.push(l);
    }
  }

  private relax(pa: Patch, n: number): void {
    const nb: Set<number>[] = pa.v.map(() => new Set<number>());
    for (let i = 0; i < pa.t.length; i += 3)
      for (let k = 0; k < 3; k++) {
        nb[pa.t[i + k]].add(pa.t[i + ((k + 1) % 3)]);
        nb[pa.t[i + k]].add(pa.t[i + ((k + 2) % 3)]);
      }
    const edge = new Map<number, [number, number]>();
    for (const l of pa.loops) l.forEach((a, i) => edge.set(a, [l[(i + l.length - 1) % l.length], l[(i + 1) % l.length]]));
    for (let it = 0; it < Math.max(n, 3); it++) {
      const q = pa.v.map((v, i) => {
        const e = edge.get(i);
        if (e) return v.p.clone().multiplyScalar(0.5).addScaledVector(pa.v[e[0]].p, 0.25).addScaledVector(pa.v[e[1]].p, 0.25);
        if (it >= n) return v.p;
        const c = V();
        for (const j of nb[i]) c.add(pa.v[j].p);
        return v.p.clone().lerp(c.multiplyScalar(1 / Math.max(1, nb[i].size)), 0.6);
      });
      q.forEach((x, i) => pa.v[i].p.copy(x));
    }
    this.normals(pa);
  }

  private normals(pa: Patch): void {
    for (const v of pa.v) v.n.set(0, 0, 0);
    const a = V();
    const b = V();
    for (let i = 0; i < pa.t.length; i += 3) {
      const [x, y, z] = [pa.v[pa.t[i]], pa.v[pa.t[i + 1]], pa.v[pa.t[i + 2]]];
      a.subVectors(y.p, x.p);
      b.subVectors(z.p, x.p);
      a.cross(b);
      x.n.add(a);
      y.n.add(a);
      z.n.add(a);
    }
    for (const v of pa.v) v.n.normalize();
  }

  /** Parcayi disari sisirir, kalinlik ve altin kenar ekler. */
  plate(pa: Patch, off: (p: THREE.Vector3, n: THREE.Vector3) => number, trim = 0.0042, mat: THREE.ShaderMaterial = this.steel): THREE.SkinnedMesh {
    const o = pa.v.map((v) => v.p.clone().addScaledVector(v.n, off(v.p, v.n)));
    pa.v.forEach((v, i) => v.p.copy(o[i]));
    this.normals(pa);
    const vs = [...pa.v];
    const t = [...pa.t];
    for (const l of pa.loops) {
      const base = vs.length;
      for (const i of l) {
        const v = pa.v[i];
        vs.push({ p: v.p.clone(), n: v.n.clone(), w: v.w }, { p: v.p.clone().addScaledVector(v.n, -0.008), n: v.n.clone(), w: v.w });
      }
      for (let i = 0; i < l.length; i++) {
        const a = base + i * 2;
        const b = base + ((i + 1) % l.length) * 2;
        t.push(a, a + 1, b, b, a + 1, b + 1);
      }
      if (trim > 0) this.tube(l.map((i) => pa.v[i]), trim, true);
    }
    return this.mesh(vs, t, mat);
  }

  /** Cizgi boyunca boru: altin kenarlar. */
  tube(line: { p: THREE.Vector3; n: THREE.Vector3; w: Map<number, number> }[], r: number, closed: boolean, mat: THREE.ShaderMaterial = this.gold): THREE.SkinnedMesh {
    // Esit araliklarla yeniden ornekle: duz ve puruzsuz
    line = line.filter((x, i) => i === 0 || x.p.distanceTo(line[i - 1].p) > 1e-4);
    if (closed && line.length > 2 && line[0].p.distanceTo(line[line.length - 1].p) < 1e-4) line = line.slice(0, -1);
    const src = line.map((x) => x.p);
    const curve = new THREE.CatmullRomCurve3(src, closed, 'centripetal');
    const n = Math.max(DETAIL.k < 1 ? 5 : 12, Math.min(140, Math.round((curve.getLength() / 0.006) * DETAIL.k)));
    const vs: Vert[] = [];
    const t: number[] = [];
    const S = DETAIL.k < 1 ? 4 : 6;
    const cnt = closed ? n : n + 1;
    for (let i = 0; i < cnt; i++) {
      const u = i / n;
      const p = curve.getPointAt(Math.min(1, u));
      const tg = curve.getTangentAt(Math.min(1, u));
      let best = 0;
      let bd = 1e9;
      line.forEach((x, k) => {
        const d = x.p.distanceToSquared(p);
        if (d < bd) {
          bd = d;
          best = k;
        }
      });
      const N = line[best].n.clone().addScaledVector(tg, -line[best].n.dot(tg)).normalize();
      const B = tg.clone().cross(N);
      const rr = closed ? r : r * (0.35 + 0.65 * Math.sin(Math.min(1, u) * Math.PI));
      for (let s = 0; s < S; s++) {
        const a = (s / S) * Math.PI * 2;
        const d = N.clone().multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a) * 1.25);
        vs.push({ p: p.clone().addScaledVector(d, rr), n: d.clone().normalize(), w: line[best].w });
      }
    }
    for (let i = 0; i < (closed ? n : n); i++)
      for (let s = 0; s < S; s++) {
        const a = i * S + s;
        const b = i * S + ((s + 1) % S);
        const c = ((i + 1) % cnt) * S + s;
        const d = ((i + 1) % cnt) * S + ((s + 1) % S);
        t.push(a, c, b, b, c, d);
      }
    return this.mesh(vs, t, mat);
  }

  /** Serbest yuzey: P(u,v) 0..1. Agirliklar sabit ya da v'ye bagli. */
  sheet(
    P: (u: number, v: number) => THREE.Vector3,
    nu: number,
    nv: number,
    w: (u: number, v: number) => [string, number][],
    opt: { mat?: THREE.ShaderMaterial; trim?: number; thick?: number; closed?: boolean; edges?: ('u0' | 'u1' | 'v0' | 'v1')[] } = {},
  ): THREE.SkinnedMesh {
    if (DETAIL.k < 1) {
      nu = Math.max(3, Math.round(nu * 0.45));
      nv = Math.max(3, Math.round(nv * 0.45));
    }
    const pa: Patch = { v: [], t: [], loops: [] };
    const id = new Map<string, number>();
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const m = new Map<number, number>();
        for (const [b, x] of w(i / nu, j / nv)) {
          if (!id.has(b)) id.set(b, this.boneId(b));
          m.set(id.get(b)!, x);
        }
        pa.v.push({ p: P(i / nu, j / nv), n: V(), w: m });
      }
    const at = (i: number, j: number): number => j * (nu + 1) + i;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) pa.t.push(at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
    this.normals(pa);
    // Normaller disari baksin
    const c = V();
    for (const v of pa.v) c.add(v.p);
    c.multiplyScalar(1 / pa.v.length);
    const th = opt.thick ?? 0.006;
    const r = opt.trim ?? 0.0042;
    if (r > 0)
      for (const e of opt.edges ?? (['u0', 'u1', 'v0', 'v1'] as const)) {
        const l: number[] = [];
        if (e === 'v0' || e === 'v1') for (let i = 0; i <= nu; i++) l.push(at(i, e === 'v0' ? 0 : nv));
        else for (let j = 0; j <= nv; j++) l.push(at(e === 'u0' ? 0 : nu, j));
        this.tube(l.map((i) => pa.v[i]), r, false);
      }
    const vs = [...pa.v];
    const t = [...pa.t];
    if (th > 0) {
      const o = vs.length;
      for (const v of pa.v) vs.push({ p: v.p.clone().addScaledVector(v.n, -th), n: v.n.clone().negate(), w: v.w });
      for (let i = 0; i < pa.t.length; i += 3) t.push(o + pa.t[i], o + pa.t[i + 2], o + pa.t[i + 1]);
      const ring: number[] = [];
      for (let i = 0; i <= nu; i++) ring.push(at(i, 0));
      for (let j = 1; j <= nv; j++) ring.push(at(nu, j));
      for (let i = nu - 1; i >= 0; i--) ring.push(at(i, nv));
      for (let j = nv - 1; j > 0; j--) ring.push(at(0, j));
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i];
        const b = ring[(i + 1) % ring.length];
        t.push(a, o + a, b, b, o + a, o + b);
      }
    }
    return this.mesh(vs, t, opt.mat ?? this.steel);
  }

  /** Eskenar dortgen kesim tas; altin yuva. */
  jewel(p: THREE.Vector3, n: THREE.Vector3, r: number, bone: string, tall = 1.5, mat: THREE.ShaderMaterial = this.gem): void {
    const up = Math.abs(n.y) > 0.9 ? V(0, 0, 1) : V(0, 1, 0);
    const X = up.clone().cross(n).normalize();
    const Y = n.clone().cross(X).normalize();
    const w = new Map([[this.boneId(bone), 1]]);
    const mk = (k: number, h: number, m: THREE.ShaderMaterial, base: number): void => {
      const c: Vert[] = [];
      const t: number[] = [];
      const ring = [
        [0, tall],
        [0.72, tall * 0.42],
        [1, 0],
        [0.72, -tall * 0.42],
        [0, -tall],
        [-0.72, -tall * 0.42],
        [-1, 0],
        [-0.72, tall * 0.42],
      ];
      ring.forEach(([a, b], i) => {
        const [a2, b2] = ring[(i + 1) % 8];
        const A = p.clone().addScaledVector(X, a * r * k).addScaledVector(Y, b * r * k).addScaledVector(n, base);
        const B = p.clone().addScaledVector(X, a2 * r * k).addScaledVector(Y, b2 * r * k).addScaledVector(n, base);
        const T = p.clone().addScaledVector(n, base + h);
        const N = B.clone().sub(A).cross(T.clone().sub(A)).normalize();
        if (N.dot(n) < 0) N.negate();
        const s = c.length;
        c.push({ p: A, n: N, w }, { p: B, n: N, w }, { p: T, n: N, w });
        t.push(s, s + 1, s + 2);
      });
      this.mesh(c, t, m);
    };
    mk(1.42, r * 0.3, this.gold, 0);
    mk(1, r * 0.75, mat, r * 0.18);
  }

  mesh(vs: Vert[], t: number[], mat: THREE.ShaderMaterial): THREE.SkinnedMesh {
    const g = new THREE.BufferGeometry();
    const n = vs.length;
    const P = new Float32Array(n * 3);
    const N = new Float32Array(n * 3);
    const I = new Uint16Array(n * 4);
    const W = new Float32Array(n * 4);
    vs.forEach((v, i) => {
      P.set([v.p.x, v.p.y, v.p.z], i * 3);
      N.set([v.n.x, v.n.y, v.n.z], i * 3);
      const [a, b] = top4(v.w);
      I.set(a, i * 4);
      W.set(b, i * 4);
    });
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
    g.setAttribute('aKeep', new THREE.BufferAttribute(new Float32Array(n), 1));
    g.setIndex(t);
    const m = new THREE.SkinnedMesh(g, mat);
    m.bind(this.body.skeleton, this.body.bindMatrix);
    m.frustumCulled = false;
    this.host.add(m);
    if (mat.userData.line > 0) outline(m);
    this.meshes.push(m);
    return m;
  }
}

/** Sovalyenin zirhi. Govde agi dinlenme pozunda: on -z, sol -x, yukari +y (metre). */
export function forge(body: THREE.SkinnedMesh[], host: THREE.Object3D, look?: (S: Smith) => void, wings = true): Smith {
  const S = new Smith(body, host);
  look?.(S);
  const L = ['L', 'R'] as const;
  for (const side of L) {
    const s = side === 'L' ? -1 : 1;
    const B = (n: string): string => `J_Bip_${side}_${n}`;
    const hand = new Set(['Hand', 'LowerArm', 'UpperArm'].map((n) => S.boneId(B(n))));
    const leg = new Set(['UpperLeg', 'LowerLeg', 'Foot'].map((n) => S.boneId(B(n))));
    const has = (set: Set<number>) => (v: { w: Map<number, number> }) => [...v.w].some(([k, x]) => set.has(k) && x > 0.2);

    // Kolluk: dirsekte sivri yukselir ve genisler
    {
      const cy = 1.339;
      const f = (p: THREE.Vector3): number => {
        const t = (s * p.x - 0.327) / 0.214;
        const up = clamp((p.y - cy) / 0.036, -1, 1);
        return Math.min(t - (0.2 - 0.17 * ss(0, 1, up)), 0.955 - 0.05 * ss(0.2, 1, up) - t) * 0.2;
      };
      S.plate(S.cut(f, 2, has(hand)), (p) => {
        const t = (s * p.x - 0.327) / 0.214;
        return 0.0075 + 0.013 * (1 - ss(0.05, 0.5, t)) + 0.004 * ss(0.8, 0.95, t);
      });
      // Ikinci kat: bilek ustu
      const f2 = (p: THREE.Vector3): number => {
        const t = (s * p.x - 0.327) / 0.214;
        const up = clamp((p.y - cy) / 0.036, -1, 1);
        return Math.min(t - (0.62 - 0.12 * ss(0, 1, up)), 0.94 - t) * 0.2;
      };
      S.plate(S.cut(f2, 2, has(hand)), () => 0.0135, 0.003);
      S.jewel(V(s * 0.428, cy + 0.0465, 0.0), V(0, 1, 0), 0.0085, B('LowerArm'));
      // Dirseklik: kabuk ve diken
      S.sheet(
        (u, v) => {
          const a = (u - 0.5) * 2.5;
          const q = (v - 0.5) * 2;
          const r = 0.053 * Math.sqrt(Math.max(0.02, 1 - q * q * 0.7));
          const tip = Math.exp(-(a * a) * 8 - q * q * 5) * 0.034;
          return V(s * (0.33 + q * 0.055), cy + Math.cos(a) * (r + tip) - 0.012, 0.004 + Math.sin(a) * (r + 0.004));
        },
        16,
        12,
        () => [[B('LowerArm'), 0.55], [B('UpperArm'), 0.45]],
        { edges: ['v0', 'v1', 'u0', 'u1'], trim: 0.0034 },
      );
    }
    // Pazubent
    S.plate(
      S.cut(
        (p) => {
          const t = (s * p.x - 0.109) / 0.218;
          return Math.min(t - 0.46, 0.8 - t) * 0.2;
        },
        2,
        has(hand),
      ),
      () => 0.0085,
      0.0034,
    );

    // Omuzluk: ust uste binen uc plaka
    const cx = 0.109;
    const lame = (x0: number, x1: number, r0: number, r1: number, k: number, wide: number, bulge: number): void => {
      S.sheet(
        (u, v) => {
          const a = (u - 0.5) * 2 * wide;
          // Alt kenar ortada sivrilir
          const tip = 0.024 * Math.pow(Math.max(0, Math.cos(a)), 3);
          const x = x0 + (x1 + tip * v - x0) * v;
          const r = r0 + (r1 - r0) * v + bulge * Math.sin(v * Math.PI * 0.9) + 0.006 * Math.pow(v, 6);
          return V(s * x, 1.338 + Math.cos(a) * r, 0.004 + Math.sin(a) * r * 1.02);
        },
        26,
        9,
        () => [[B('UpperArm'), k], [B('Shoulder'), 1 - k]],
        { edges: ['v1', 'u0', 'u1'], trim: 0.0046 },
      );
    };
    lame(cx + 0.078, cx + 0.128, 0.064, 0.068, 0.92, 1.75, 0.004);
    lame(cx + 0.036, cx + 0.09, 0.076, 0.082, 0.74, 1.8, 0.006);
    lame(cx - 0.052, cx + 0.05, 0.03, 0.094, 0.5, 1.85, 0.022);
    S.jewel(V(s * (cx + 0.02), 1.338 + 0.1025, 0.004), V(s * 0.3, 1, 0).normalize(), 0.013, B('UpperArm'));
    // Omuz dikeni: ince kanat
    S.sheet(
      (u, v) => {
        const q = (u - 0.5) * 2;
        const h = 0.062 * v;
        return V(s * (cx - 0.006 + q * 0.03 * (1 - v) + v * v * 0.05), 1.338 + 0.088 + h, 0.012 + v * 0.03);
      },
      6,
      8,
      () => [[B('UpperArm'), 0.5], [B('Shoulder'), 0.5]],
      { mat: S.gold, trim: 0, thick: 0.007 },
    );

    // Baldirlik ve dizlik
    {
      const kx = s * 0.05;
      const front = (p: THREE.Vector3): number => clamp(-(p.z - 0.012) / 0.05, -1, 1);
      S.plate(
        S.cut(
          (p) => {
            const t = (0.571 - p.y) / 0.43;
            const fr = ss(0, 1, front(p));
            return Math.min(t - (0.17 - 0.16 * fr), 0.93 - 0.05 * fr - t) * 0.4;
          },
          3,
          has(leg),
        ),
        (p) => {
          const t = (0.571 - p.y) / 0.43;
          return 0.009 + 0.012 * (1 - ss(0, 0.3, t)) + 0.006 * ss(0.8, 0.95, t);
        },
      );
      S.sheet(
        (u, v) => {
          const a = (u - 0.5) * 2.7;
          const q = (v - 0.5) * 2;
          const r = 0.066 * Math.sqrt(Math.max(0.02, 1 - q * q * 0.62));
          const tip = Math.exp(-(a * a) * 7 - (q - 0.35) * (q - 0.35) * 5) * 0.03;
          return V(kx + Math.sin(a) * r, 0.565 + q * 0.072, 0.014 - Math.cos(a) * (r + tip));
        },
        18,
        12,
        () => [[B('LowerLeg'), 0.5], [B('UpperLeg'), 0.5]],
        { edges: ['v0', 'v1', 'u0', 'u1'], trim: 0.0038 },
      );
      S.jewel(V(kx, 0.58, -0.0805), V(0, 0.1, -1).normalize(), 0.0095, B('LowerLeg'));
      // Uyluk plakasi: on ve dis yuz
      S.plate(
        S.cut(
          (p) => {
            const t = (0.86 - p.y) / 0.25;
            const out = (s * p.x - 0.066) / 0.07;
            const fr = -(p.z + 0.0) / 0.07;
            const a = Math.max(out * 0.8 + fr * 0.7, fr * 0.9);
            return Math.min(Math.min(t - (0.12 - 0.2 * ss(0, 1, out)), 0.9 - 0.12 * ss(0, 1, fr) - t) * 0.25, (a + 0.12) * 0.06);
          },
          3,
          has(leg),
        ),
        () => 0.0095,
        0.0036,
      );
    }

    // Kalca plakalari: yanlardan sarkan uc yaprak
    [
      [0.42, 0.19, 0.6],
      [1.18, 0.225, 0.55],
      [1.95, 0.2, 0.5],
    ].forEach(([ang, len, k], i) => {
      S.sheet(
        (u, v) => {
          const q = (u - 0.5) * 2;
          const w = 0.42 * (1 - 0.18 * v) * (v > 0.72 ? Math.sqrt(Math.max(0, 1 - Math.pow((v - 0.72) / 0.28, 2))) * 0.96 + 0.04 : 1);
          const a = ang + q * w;
          const r = 0.142 + 0.05 * v + 0.012 * Math.sin(v * 3) + (i === 1 ? 0.012 : 0);
          return V(s * Math.sin(a) * r * 1.02, 0.985 - v * len, -0.004 - Math.cos(a) * r * 0.86);
        },
        12,
        14,
        (_, v) => [['J_Bip_C_Hips', 1 - k * ss(0.1, 0.9, v)], [B('UpperLeg'), k * ss(0.1, 0.9, v)]],
        { edges: ['u0', 'u1', 'v0'], trim: 0.0042 },
      );
    });

    // Baslik: kulak ustunde altin kanat
    if (!wings) continue;
    [0, 1, 2].forEach((i) => {
      S.sheet(
        (u, v) => {
          const q = (u - 0.5) * 2;
          const w = 0.015 * Math.sin(Math.PI * Math.min(1, 0.25 + v * 0.75)) * (1 - v * 0.35);
          const a = 0.5 + i * 0.36;
          const l = 0.135 - i * 0.03;
          const y = 1.585 + Math.sin(a) * v * l * 0.8 + q * w * Math.cos(a) - i * 0.012;
          const z = 0.0 + Math.cos(a) * v * l + v * v * 0.02 - q * w * Math.sin(a) + i * 0.004;
          return V(s * (0.124 + 0.012 * Math.sin(v * 2.4) + i * 0.0035), y, z);
        },
        4,
        12,
        () => [['J_Bip_C_Head', 1]],
        { mat: i === 1 ? S.steel : S.gold, trim: 0, thick: 0.004 },
      );
    });
    S.jewel(V(s * 0.131, 1.583, -0.004), V(s, 0.05, -0.1).normalize(), 0.0105, 'J_Bip_C_Head', 1.35);
  }

  // Gogus zirhi
  const torso = new Set(['C_Hips', 'C_Spine', 'C_Chest', 'C_UpperChest', 'L_Shoulder', 'R_Shoulder'].map((n) => S.boneId('J_Bip_' + n)));
  const bust = ['J_Sec_L_Bust1', 'J_Sec_L_Bust2', 'J_Sec_R_Bust1', 'J_Sec_R_Bust2'].map((n) => S.boneId(n));
  bust.forEach((b) => torso.add(b));
  const inT = (v: { p: THREE.Vector3; w: Map<number, number> }): boolean => v.p.y > 0.9 && v.p.y < 1.42 && Math.abs(v.p.x) < 0.2 && [...v.w].some(([k, x]) => torso.has(k) && x > 0.12);
  const chest = S.cut(
    (p) => {
      const ax = Math.abs(p.x);
      const fr = ss(-0.02, 0.05, -p.z);
      const low = wings ? p.y - (1.105 + 0.035 * (1 - fr) - 0.05 * fr * Math.max(0, 1 - ax / 0.08) + 0.1 * ax) : p.y - 1.035;
      const neck = 1.335 - fr * 0.055 * Math.max(0, 1 - ax / 0.075) - p.y + 0.02 * ss(0.06, 0.1, ax);
      const arm = Math.hypot(ax - 0.15, (p.y - 1.315) * 0.9) - 0.052;
      return Math.min(low, neck, arm);
    },
    9,
    inT,
  );
  // Gogus kemigi yok: butun plaka gogse sabit
  for (const v of chest.v) {
    let q = 0;
    for (const b of bust) {
      q += v.w.get(b) ?? 0;
      v.w.delete(b);
    }
    v.w.set(S.boneId('J_Bip_C_UpperChest'), (v.w.get(S.boneId('J_Bip_C_UpperChest')) ?? 0) + q);
  }
  // Kral: gogus one dogru dolu, bele dogru daralir
  S.plate(chest, (p, n) => (wings ? 0.0165 + 0.008 * Math.max(0, -n.z) * ss(1.14, 1.2, p.y) * (1 - ss(1.27, 1.33, p.y)) : 0.024 + 0.026 * Math.max(0, -n.z) * ss(1.08, 1.24, p.y) + 0.012 * ss(1.1, 1.24, p.y)), 0.005);
  if (wings) S.jewel(V(0, 1.262, -0.1385), V(0, 0.12, -1).normalize(), 0.0165, 'J_Bip_C_UpperChest');
  const wc = new Map([[S.boneId('J_Bip_C_UpperChest'), 1]]);
  // Kanat motifi: tastan omuzlara
  const gz = ray(chest.v, 0, 1.25).z;
  if (!wings) {
    S.jewel(V(0, 1.25, gz - 0.006), V(0, 0.12, -1).normalize(), 0.026, 'J_Bip_C_UpperChest');
    // Omuzdan bele inen kaburga cizgileri: ters ucgen
    for (const s of [-1, 1])
      for (const [x0, y0, x1, y1, r] of [
        [0.026, 1.262, 0.13, 1.322, 0.0058],
        [0.024, 1.232, 0.128, 1.276, 0.0042],
        [0.014, 1.205, 0.118, 1.222, 0.0036],
        [0.008, 1.16, 0.108, 1.166, 0.0036],
        [0.006, 1.115, 0.1, 1.112, 0.0036],
        [0.005, 1.072, 0.094, 1.064, 0.0036],
      ])
        S.tube(
          Array.from({ length: 12 }, (_, i) => {
            const u = i / 11;
            return { p: ray(chest.v, s * (x0 + (x1 - x0) * u), y0 + (y1 - y0) * u - 0.012 * Math.sin(u * Math.PI)), n: V(0, 0, -1), w: wc };
          }),
          r,
          false,
        );
  }
  for (const s of wings ? [-1, 1] : [])
    for (const [y0, y1, x1, bow] of [
      [1.255, 1.305, 0.108, 0.02],
      [1.238, 1.262, 0.112, 0.006],
      [1.222, 1.205, 0.098, -0.012],
    ])
      S.tube(
        Array.from({ length: 12 }, (_, i) => {
          const u = i / 11;
          const x = 0.022 + (x1 - 0.022) * u;
          const y = y0 + (y1 - y0) * u + bow * Math.sin(u * Math.PI);
          const p = ray(chest.v, s * x, y);
          return { p, n: V(0, 0, -1), w: wc };
        }),
        0.0036,
        false,
      );

  // Bel: kemer
  S.plate(
    S.cut(
      (p) => {
        const fr = ss(-0.02, 0.06, -p.z);
        return Math.min(p.y - (0.955 - 0.025 * fr * Math.max(0, 1 - Math.abs(p.x) / 0.06)), 1.012 - 0.012 * fr - p.y);
      },
      4,
      inT,
    ),
    () => 0.014,
    0.0046,
  );
  S.jewel(V(0, 0.975, -0.121), V(0, 0, -1), 0.014, 'J_Bip_C_Hips', 1.25);

  // Bogazlik: iki kat yaka
  for (const [r, y, h, k] of [
    [0.083, 1.352, 0.05, 1],
    [0.069, 1.372, 0.052, 0.6],
  ])
    S.sheet(
      (u, v) => {
        const a = (u - 0.5) * Math.PI * 1.94;
        const f = Math.max(0, Math.cos(a));
        const top = y + h * (1 - 0.34 * Math.pow(f, 3)) + 0.012 * (1 - f);
        const bot = y - 0.034 * Math.pow(f, 2) - 0.012;
        const q = r * (1 + 0.24 * (1 - v) * (1 - v) + 0.09 * v * v);
        return V(Math.sin(a) * q * 1.05, bot + (top - bot) * v, 0.014 - Math.cos(a) * q * 0.96);
      },
      36,
      7,
      () => [['J_Bip_C_UpperChest', k], ['J_Bip_C_Neck', 1 - k]],
      { edges: ['v0', 'v1'], trim: 0.0044 },
    );
  S.jewel(V(0, 1.352, -0.0915), V(0, 0.25, -1).normalize(), 0.0105, 'J_Bip_C_UpperChest', 1.4);
  return S;
}

/** Plakanin on yuzunde (x,y) noktasinin derinligi. */
export function ray(vs: Vert[], x: number, y: number): THREE.Vector3 {
  let z = 0;
  let w = 0;
  for (const v of vs) {
    if (v.p.z > 0) continue;
    const d = Math.hypot(v.p.x - x, v.p.y - y);
    if (d > 0.022) continue;
    const k = Math.pow(1 - d / 0.022, 2) + 1e-4;
    z += v.p.z * k;
    w += k;
  }
  return V(x, y, (w > 0 ? z / w : -0.1) - 0.0035);
}
