import { Euler } from 'three/src/math/Euler.js';
import { Matrix4 } from 'three/src/math/Matrix4.js';
import { Quaternion } from 'three/src/math/Quaternion.js';
import { Vector3 } from 'three/src/math/Vector3.js';

type V = Vector3;
type Q = Quaternion;
const v3 = (x = 0, y = 0, z = 0): V => new Vector3(x, y, z);

/**
 * Poz: sahne birimi metre. Kahraman uzayi: x = karakterin solu, y yukari, z ileri.
 * Donusler radyan: [one egilme, sola donme, saga yatma].
 */
export interface Pose {
  hip: number[];
  hipR: number[];
  chest: number[];
  head: number[];
  RH: number[];
  blade: number[];
  edge: number[];
  elR: number[];
  LH: number[];
  elL: number[];
  RF: number[];
  RFr: number[];
  LF: number[];
  LFr: number[];
  /** Sol el kabzada mi (0/1), omuzlarin kalkmasi, sol yumruk */
  grip: number[];
  toe: number[];
}
export const GUARD: Pose = {
  hip: [0, 0.94, 0],
  hipR: [0, -0.25, 0],
  chest: [0.02, 0.1, 0],
  head: [0.02, 0, 0],
  RH: [-0.33, 0.9, 0.06],
  blade: [-0.28, -0.72, 0.62],
  edge: [-0.2, -0.6, -0.75],
  elR: [-0.8, -0.1, -0.8],
  LH: [0.3, 0.92, 0.02],
  elL: [0.8, -0.1, -0.8],
  RF: [-0.13, 0.141, -0.1],
  RFr: [0, -0.5, 0],
  LF: [0.12, 0.141, 0.1],
  LFr: [0, 0.15, 0],
  grip: [0, 0, 0.35],
  toe: [0, 0],
};
export const pose = (o: Partial<Pose>, base: Pose = GUARD): Pose => ({ ...base, ...o });

const clamp = (k: number): number => Math.max(0, Math.min(1, k));
export const E = {
  lin: (k: number): number => clamp(k),
  io: (k: number): number => ((k = clamp(k)), k * k * (3 - 2 * k)),
  in: (k: number): number => Math.pow(clamp(k), 2.6),
  out: (k: number): number => 1 - Math.pow(1 - clamp(k), 3),
  snap: (k: number): number => 1 - Math.pow(1 - clamp(k), 5),
  /** Hedefi hafif asip oturur */
  over: (k: number): number => ((k = clamp(k) - 1), k * k * (2.4 * k + 1.4) + 1),
};
export type Ease = keyof typeof E;

export function blend(a: Pose, b: Pose, k: number): Pose {
  const o = {} as Record<string, number[]>;
  for (const key of Object.keys(a) as (keyof Pose)[]) o[key] = a[key].map((x, i) => x + (b[key][i] - x) * k);
  return o as unknown as Pose;
}

/** [zaman, poz, bu poza varis yumusatmasi] dizisinden ara poz. */
export type Track = [number, Pose, Ease?][];
export function sample(tr: Track, t: number): Pose {
  if (t <= tr[0][0]) return tr[0][1];
  for (let i = 1; i < tr.length; i++) {
    if (t > tr[i][0]) continue;
    const k = (t - tr[i - 1][0]) / (tr[i][0] - tr[i - 1][0]);
    return blend(tr[i - 1][1], tr[i][1], E[tr[i][2] ?? 'io'](k));
  }
  return tr[tr.length - 1][1];
}

const M = (a: number[]): V => v3(-a[0], a[1], -a[2]);
const eul = (a: number[]): Q => {
  const q = new Quaternion().setFromEuler(new Euler(a[0], a[1], a[2], 'YXZ'));
  return new Quaternion(-q.x, q.y, -q.z, q.w);
};
/** Iki eksen ciftinden donus. */
function basis(a1: V, b1: V, a2: V, b2: V): Q {
  const f = (a: V, b: V): Matrix4 => {
    const x = a.clone().normalize();
    const y = b.clone().addScaledVector(x, -b.dot(x));
    if (y.lengthSq() < 1e-6) y.set(-x.y, x.x, 0.1).addScaledVector(x, -y.dot(x));
    y.normalize();
    return new Matrix4().makeBasis(x, y, x.clone().cross(y));
  };
  return new Quaternion().setFromRotationMatrix(f(a2, b2).multiply(f(a1, b1).transpose()));
}

const REST: Record<string, number[]> = {
  hips: [0, 0.983, -0.007],
  spine: [0, 1.036, -0.017],
  chest: [0, 1.15, -0.031],
  upperChest: [0, 1.277, -0.017],
  neck: [0, 1.392, 0.016],
  head: [0, 1.466, 0.007],
};
for (const [n, s] of [
  ['left', -1],
  ['right', 1],
] as const) {
  REST[n + 'Shoulder'] = [s * 0.022, 1.364, 0.01];
  REST[n + 'UpperArm'] = [s * 0.108, 1.35, 0.005];
  REST[n + 'LowerArm'] = [s * 0.327, 1.339, 0.003];
  REST[n + 'Hand'] = [s * 0.541, 1.339, -0.015];
  REST[n + 'UpperLeg'] = [s * 0.077, 0.943, -0.002];
  REST[n + 'LowerLeg'] = [s * 0.055, 0.571, 0.006];
  REST[n + 'Foot'] = [s * 0.045, 0.141, 0.028];
}
const off = (a: string, b: string): V =>
  v3(...(REST[a].map((x, i) => x - REST[b][i]) as [number, number, number]));

/** Zirhli govdenin sekli: [kemik, merkez, yari eksenler] (metre, kemik yerelinde, on = -z). */
const TORSO = [
  ['upperChest', [0, 0.005, -0.012], [0.128, 0.15, 0.138]],
  ['chest', [0, 0.0, -0.014], [0.106, 0.14, 0.108]],
  ['hips', [0, -0.05, -0.02], [0.2, 0.17, 0.142]],
] as const;
/** Dirsek bir karede en cok bu kadar doner (radyan) */
const STEP = 0.55;
/** Kolun kalinligi: dirsek ustu, on kol, el */
const THICK = [0.05, 0.05, 0.045];

interface Lump {
  p: V;
  q: Q;
  iq: Q;
  c: readonly number[];
  r: readonly number[];
}
const L0 = v3();
/** Noktayi govdenin disina iten vektoru `out`a ekler; derinligi doner. */
function push(body: Lump[], p: V, pad: number, out: V, k = 1): number {
  let deep = 0;
  for (const b of body) {
    L0.copy(p).sub(b.p).applyQuaternion(b.iq);
    const x = (L0.x - b.c[0]) / (b.r[0] + pad);
    const y = (L0.y - b.c[1]) / (b.r[1] + pad);
    const z = (L0.z - b.c[2]) / (b.r[2] + pad);
    const d = Math.sqrt(x * x + y * y + z * z);
    if (d >= 1) continue;
    // Elipsin normali yonunde, yuzeye kadar
    L0.set(x / (b.r[0] + pad), (y / (b.r[1] + pad)) * 0.45, z / (b.r[2] + pad));
    const n = L0.length() || 1e-6;
    const m = (1 - d) * Math.min(b.r[0], b.r[2]) + (1 - d) * pad;
    deep = Math.max(deep, m);
    out.addScaledVector(L0.applyQuaternion(b.q), (m * k) / n);
  }
  return deep;
}

/** Göğsün yeri ve dönüşü (poz uzayında). */
export function torso(k: Pick<Pose, 'hip' | 'hipR' | 'chest'>): { p: Vector3; q: Quaternion } {
  const qh = eul(k.hipR);
  const third = new Quaternion().slerp(eul(k.chest), 1 / 3);
  const q1 = qh.clone().multiply(third);
  const q2 = q1.clone().multiply(third);
  const p = M(k.hip)
    .add(off('spine', 'hips').applyQuaternion(qh))
    .add(off('chest', 'spine').applyQuaternion(q1))
    .add(off('upperChest', 'chest').applyQuaternion(q2));
  return { p, q: q2.multiply(third) };
}
/** Eli bir gövdeden ötekine taşır: kol göğse göre aynı yerde kalır. */
export function carry(h: number[], a: ReturnType<typeof torso>, b: ReturnType<typeof torso>): number[] {
  const v = M(h).sub(a.p).applyQuaternion(a.q.clone().invert()).applyQuaternion(b.q).add(b.p);
  return [-v.x, v.y, -v.z];
}

type Chest = ReturnType<typeof torso>;
/** Göğse göre verilen yön (+x sol, y yukarı, z ileri) kök uzayında. */
export function facing(t: Chest, v: number[]): number[] {
  const u = M(v).applyQuaternion(t.q);
  return [-u.x, u.y, -u.z];
}
/**
 * Kabzayı iki elle tutar: iki yumruğun ortası göğse göre `at` noktasındadır. Sağ bileğin yerini verir;
 * sol el (`grip[0]` 1) kabzada onu izler. `blade` ve `edge` kök uzayında.
 */
export function grab(t: Chest, at: number[], blade: number[], edge: number[]): number[] {
  const d = M(blade).normalize();
  const e = M(edge);
  e.addScaledVector(d, -e.dot(d)).normalize();
  const h = M(at)
    .applyQuaternion(t.q)
    .add(t.p)
    .addScaledVector(d, 0.052)
    .addScaledVector(e, -0.078)
    .addScaledVector(d.cross(e), -0.03);
  return [-h.x, h.y, -h.z];
}

/** Ust kol ve on kol boyu (metre) */
const [ARM, FORE] = [0.2195, 0.2148];
/**
 * Omuzdan sallanan kol: `swing` ust kolun, `swing + bend` on kolun gogse gore one acisi (radyan); `out` dirsegin,
 * `inn` elin yana payi. Kol gogusle birlikte egilip doner. Elin yerini ve dirsegin yonunu verir (+1 sol kol).
 */
export function limb(
  t: ReturnType<typeof torso>,
  side: 1 | -1,
  swing: number,
  bend: number,
  out = 0.16,
  inn = 0.12,
): { hand: number[]; pole: number[] } {
  const seg = (a: number, x: number, l: number): V =>
    v3(-side * x, -Math.cos(a), -Math.sin(a))
      .normalize()
      .multiplyScalar(l);
  const s = v3(-side * 0.122, 0.07, 0.01);
  const u = seg(swing, out, ARM);
  const f = seg(swing + bend, -inn, FORE);
  const h = s.clone().add(u).add(f);
  // Dirsek omuz-el cizgisinin neresinde
  const pole = u.clone().addScaledVector(f, -1).applyQuaternion(t.q);
  h.applyQuaternion(t.q).add(t.p);
  return { hand: [-h.x, h.y, -h.z], pole: [-pole.x, pole.y, -pole.z] };
}

/** Pozu iskelete uygular; el/ayak hedefleri iki kemikli IK ile cozulur. `set` kemigin yerel donusunu yazar. */
export class Rig {
  constructor(
    private readonly set: (bone: string, q: Quaternion) => void,
    private readonly hips: (p: Vector3, q: Quaternion) => void,
    /** Parmaklar modelde sabitse atlanir */
    private readonly fingers = false,
  ) {}

  /** Dirseklerin son yönü: gövdeden kaçarken bir yandan ötekine atlamasın, dönerek geçsin */
  private readonly elbow: Partial<Record<'left' | 'right', Vector3>> = {};
  reset(): void {
    this.elbow.left = this.elbow.right = undefined;
  }

  apply(k: Pose): void {
    const inv = (q: Q): Q => q.clone().invert();
    const qh = eul(k.hipR);
    const ph = M(k.hip);
    this.hips(ph, qh);
    const c = eul(k.chest);
    const third = new Quaternion().slerp(c, 1 / 3);
    for (const n of ['spine', 'chest', 'upperChest'] as const) this.set(n, third);
    const at = (p: V, q: Q, d: V): V => p.clone().add(d.applyQuaternion(q));
    const q1 = qh.clone().multiply(third);
    const q2 = q1.clone().multiply(third);
    const qu = q2.clone().multiply(third);
    const p1 = at(ph, qh, off('spine', 'hips'));
    const p2 = at(p1, q1, off('chest', 'spine'));
    const pu = at(p2, q2, off('upperChest', 'chest'));
    const qhd = eul(k.head);
    const qn = qu.clone().slerp(qhd, 0.5);
    this.set('neck', inv(qu).multiply(qn));
    this.set('head', inv(qn).multiply(qhd));

    // Kollar govdenin disindan dolanir
    const at3 = { upperChest: [pu, qu], chest: [p2, q2], hips: [ph, qh] } as const;
    const body: Lump[] = TORSO.map(([n, c, r]) => ({ p: at3[n][0], q: at3[n][1], iq: inv(at3[n][1]), c, r }));

    const arm = (side: 'left' | 'right', T: V, pole: V, hand: Q | null, lift: number, curl: number): V => {
      const s = side === 'left' ? -1 : 1;
      const shift = v3();
      for (let i = 0; i < 3; i++) {
        shift.set(0, 0, 0);
        if (!push(body, T, THICK[2], shift)) break;
        T.add(shift);
      }
      const ps = at(pu, qu, off(`${side}Shoulder`, 'upperChest'));
      // Omuz hedefe dogru biraz doner
      const to = T.clone().sub(ps).normalize().applyQuaternion(inv(qu));
      const qsl = new Quaternion().setFromUnitVectors(v3(s, 0, 0), to);
      const qs0 = new Quaternion().slerp(qsl, 0.13);
      qs0.premultiply(new Quaternion().setFromAxisAngle(v3(0, 0, 1), s * lift));
      this.set(`${side}Shoulder`, qs0);
      const qs = qu.clone().multiply(qs0);
      const pa = at(ps, qs, off(`${side}UpperArm`, `${side}Shoulder`));
      const [L1, L2] = [ARM, FORE];
      const dir = v3();
      const pp = pole.clone();
      const el = v3();
      const wr = v3();
      const m = v3();
      const hs = v3();
      for (let i = 0; ; i++) {
        dir.copy(T).sub(pa);
        // Tam gerilen kol gogsu keser: hep biraz kirik kalir
        const d = Math.max(0.06, Math.min((L1 + L2) * 0.985, dir.length()));
        dir.normalize();
        const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
        const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
        pp.addScaledVector(dir, -pp.dot(dir)).normalize();
        el.copy(pa).addScaledVector(dir, a).addScaledVector(pp, h);
        wr.copy(pa).addScaledVector(dir, d);
        if (i >= 6) break;
        // Dirsegi disari it; yetmezse eli de cek
        shift.set(0, 0, 0);
        push(body, m.copy(pa).lerp(el, 0.62), THICK[0], shift, 1.2);
        push(body, el, THICK[0], shift, 1.2);
        push(body, m.copy(el).lerp(wr, 0.45), THICK[1], shift, 1);
        hs.set(0, 0, 0);
        const sunk = push(body, wr, THICK[2], hs) > 0;
        if (shift.lengthSq() < 1e-7 && !sunk) break;
        pp.addScaledVector(shift, 1 / Math.max(0.05, h));
        T.addScaledVector(shift, 0.35)
          .addScaledVector(dir, -0.25 * shift.length())
          .add(hs);
      }
      const was = this.elbow[side];
      if (was) {
        was.addScaledVector(dir, -was.dot(dir));
        if (was.lengthSq() > 0.04) {
          was.normalize();
          const turn = Math.atan2(m.crossVectors(was, pp).dot(dir), was.dot(pp));
          if (Math.abs(turn) > STEP) {
            const h = el.sub(pa).dot(pp);
            const a = el.dot(dir);
            pp.copy(was).applyAxisAngle(dir, Math.sign(turn) * STEP);
            el.copy(pa).addScaledVector(dir, a).addScaledVector(pp, h);
          }
        }
      }
      this.elbow[side] = pp.clone();
      T.copy(wr);
      const R = v3(s, 0, 0);
      const Z = v3(0, 0, 1);
      const qua = basis(R, Z, el.clone().sub(pa), pp);
      let qla = basis(R, Z, wr.clone().sub(el), pp);
      this.set(`${side}UpperArm`, inv(qs).multiply(qua));
      if (hand) {
        // On kol elin donusunun bir kismini tasir: bilek burulmasin
        const rel = inv(qla).multiply(hand);
        const tw = new Quaternion(rel.x, 0, 0, rel.w).normalize();
        qla = qla.multiply(new Quaternion().slerp(tw, 0.55));
      }
      this.set(`${side}LowerArm`, inv(qua).multiply(qla));
      this.set(`${side}Hand`, hand ? inv(qla).multiply(hand) : new Quaternion());
      if (!this.fingers) return T;
      for (const f of ['Index', 'Middle', 'Ring', 'Little'] as const)
        for (const [j, z] of [
          ['Proximal', 1.35],
          ['Intermediate', 1.5],
          ['Distal', 0.9],
        ] as const)
          this.set(`${side}${f}${j}`, new Quaternion().setFromAxisAngle(v3(0, 0, 1), -s * z * curl));
      this.set(
        `${side}ThumbProximal`,
        new Quaternion().setFromEuler(new Euler(0.35 * curl, s * 0.55 * curl, -s * 0.5 * curl)),
      );
      this.set(`${side}ThumbDistal`, new Quaternion().setFromEuler(new Euler(0, s * 0.9 * curl, 0)));
      return T;
    };
    const d = M(k.blade).normalize();
    const e = M(k.edge);
    const qr = basis(v3(0, 0, -1), v3(1, 0, 0), d, e);
    const RH = M(k.RH);
    arm('right', RH, M(k.elR), qr, k.grip[1], 1);
    const g = k.grip[0];
    const ql = basis(v3(0, 0, -1), v3(-1, 0, 0), d, e);
    // Kabzada sag elin altinda durur
    const pal = v3(0.078, -0.03, 0).applyQuaternion(qr).add(RH);
    const LG = pal.addScaledVector(d, -0.105).sub(v3(-0.078, -0.03, 0).applyQuaternion(ql));
    arm('left', M(k.LH).lerp(LG, g), M(k.elL), g > 0.5 ? ql : null, k.grip[1], g > 0.5 ? 1 : k.grip[2]);

    const leg = (side: 'left' | 'right', T: V, r: number[], toe: number): void => {
      const pl = at(ph, qh, off(`${side}UpperLeg`, 'hips'));
      const [L1, L2] = [0.3728, 0.4307];
      const d0 = T.clone().sub(pl);
      const dd = Math.max(0.12, Math.min(L1 + L2 - 0.002, d0.length()));
      const dir = d0.normalize();
      const a = (L1 * L1 - L2 * L2 + dd * dd) / (2 * dd);
      const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
      const qf = eul(r);
      const yaw = eul([0, r[1] * 0.75 + k.hipR[1] * 0.25, 0]);
      const pole = v3(0, 0, -1).applyQuaternion(yaw);
      const pp = pole.addScaledVector(dir, -pole.dot(dir)).normalize();
      const kn = pl.clone().addScaledVector(dir, a).addScaledVector(pp, h);
      const an = pl.clone().addScaledVector(dir, dd);
      const D = v3(0, -1, 0);
      const F = v3(0, 0, -1);
      const qul = basis(D, F, kn.clone().sub(pl), pp);
      const qll = basis(D, F, an.clone().sub(kn), pp);
      this.set(`${side}UpperLeg`, inv(qh).multiply(qul));
      this.set(`${side}LowerLeg`, inv(qul).multiply(qll));
      this.set(`${side}Foot`, inv(qll).multiply(qf));
      this.set(`${side}Toes`, new Quaternion().setFromAxisAngle(v3(1, 0, 0), toe));
    };
    leg('right', M(k.RF), k.RFr, k.toe[0]);
    leg('left', M(k.LF), k.LFr, k.toe[1]);
  }
}
