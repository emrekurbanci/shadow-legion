import { blend, E, limb, pose, torso, type Pose } from './rig';

const TAU = Math.PI * 2;
const sin = Math.sin;
const cos = Math.cos;

/** Tetikte bekleyis: dizler kirik, sol ayak onde, Ula'nin ucu ileride. */
export function idle(t: number): Pose {
  const b = sin(t * 2.4);
  const c = sin(t * 2.4 - 0.8);
  return pose({
    hip: [0.014 * sin(t * 1.2), 0.85 + 0.012 * b, -0.01],
    hipR: [0.06, -0.4, 0],
    chest: [0.1 - 0.035 * b, 0.26, 0.02 * sin(t * 1.2)],
    head: [0.04 + 0.02 * c, 0.05 + 0.05 * sin(t * 0.7), 0],
    RH: [-0.4, 0.96 + 0.016 * c, 0.2],
    blade: [-0.34 + 0.03 * sin(t * 1.3), -0.4 + 0.035 * c, 0.86],
    edge: [-0.1, -0.95, -0.3],
    elR: [-0.95, 0.12, -0.35],
    LH: [0.42, 0.97 + 0.014 * c, 0.04],
    elL: [0.95, 0.1, -0.45],
    RF: [-0.17, 0.141, -0.27],
    RFr: [0, -0.75, 0],
    LF: [0.1, 0.141, 0.2],
    LFr: [0, 0.1, 0],
    grip: [0, 0.05, 0.5],
  });
}

type Arms = Pick<Pose, 'RH' | 'blade' | 'edge' | 'elR' | 'LH' | 'elL' | 'grip'>;
/**
 * Yuruyen ve kosan kollar: bacaklarin tersine sallanir, sag ayak ondeyken sol kol onde. Kosarken sol kol
 * dirsekten kirik, yururken gevsek; kilic tutan kol geride, namlu arkadan suruklenir. `side` +1 ise kilic
 * govdenin onunden sol kalcaya gecmistir: cekilecekmis gibi orada tasinir. `g` 0 yuruyus, 1 kosu.
 */
export function runArms(f: number, t: ReturnType<typeof torso>, side = -1, g = 1): Arms {
  const w = f * TAU;
  const m = (walk: number, run: number): number => walk + (run - walk) * g;
  // Kol bacagin biraz gerisinden gelir
  const c = cos(w - 0.3);
  if (side > 0) {
    const l = limb(t, 1, m(-0.4, -0.62) + m(0.16, 0.3) * c, 1.5 + 0.12 * c, 0.34, 0.02);
    const r = limb(t, -1, 0.42 - m(0.07, 0.13) * c, 0.75, -0.18, 0.95);
    return {
      RH: r.hand,
      blade: [0.62 + 0.05 * c, -0.26 + 0.07 * sin(w - 0.6), -0.76],
      edge: [0.55, 0.8, 0.2],
      elR: [-0.8, -0.35, -0.1],
      LH: l.hand,
      elL: l.pole,
      grip: [0, 0.02, 0.75],
    };
  }
  const l = limb(
    t,
    1,
    m(0.03, 0.12) + m(0.36, 0.62) * c,
    m(0.4, 1.45) + m(0.16, 0.28) * c,
    0.16,
    0.1 + m(0.05, 0.22) * Math.max(0, c),
  );
  const r = limb(t, -1, m(-0.16, -0.48) - m(0.2, 0.32) * c, m(0.36, 0.5) - m(0.08, 0.14) * c, 0.28, -0.08);
  return {
    RH: r.hand,
    blade: [-0.3 - 0.06 * c, m(-0.62, -0.2) + m(0.05, 0.09) * sin(w - 0.6), m(-0.72, -0.93)],
    edge: [-0.35, m(-0.7, -0.9), m(0.45, 0.1)],
    elR: r.pole,
    LH: l.hand,
    elL: l.pole,
    grip: [0, 0, 0.75],
  };
}

interface Step {
  z: number;
  y: number;
  r: number;
  toe: number;
}
/** Kosan ayak: evre 0'da one basar, 0.4'e kadar yerdedir. */
function runFoot(p: number): Step {
  const S = 0.4;
  if (p < S) {
    // Yerde: onden arkaya
    const k = p / S;
    return {
      z: 0.3 - 0.66 * k,
      y: 0.141 + 0.05 * Math.pow(k, 4),
      r: -0.18 * (1 - k * 3) * (k < 0.33 ? 1 : 0) + 0.75 * Math.pow(k, 3),
      toe: 0.5 * Math.pow(k, 3),
    };
  }
  const k = (p - S) / (1 - S);
  const s = k * k * (3 - 2 * k);
  return {
    z: -0.36 + 0.66 * s + 0.1 * sin(k * Math.PI),
    y: 0.191 + 0.36 * sin(Math.PI * Math.pow(k, 0.72)) * (1 - 0.32 * k) - 0.05 * k,
    r: 0.75 + 0.55 * sin(k * 2.4) - 1.05 * k,
    toe: 0,
  };
}
/** Yuruyen ayak: topuk basar, taban yuvarlanir, parmak ucuyla iter; hep bir ayak yerdedir. */
function walkFoot(p: number): Step {
  const S = 0.6;
  if (p < S) {
    const k = p / S;
    const push = Math.pow(k, 5);
    return {
      z: 0.3 - 0.63 * k,
      y: 0.141 + 0.06 * push + 0.02 * Math.max(0, 1 - k * 6),
      r: -0.3 * Math.max(0, 1 - k * 5) + 0.62 * push,
      toe: 0.55 * push,
    };
  }
  const k = (p - S) / (1 - S);
  const s = k * k * (3 - 2 * k);
  return {
    z: -0.33 + 0.63 * s,
    y: 0.201 - 0.04 * k + 0.09 * sin(Math.PI * Math.pow(k, 0.75)),
    r: 0.62 + 0.25 * sin(k * 3) - 0.92 * k,
    toe: 0,
  };
}
/** Bir devirde alinan yol (metre) */
export const STRIDE = { walk: 1.05, run: 1.62 } as const;

/** Yuruyus ve kosu: f evre 0..1 (iki adim), `g` 0 yuruyus 1 kosu; arasi ikisinin karisimidir. */
export function run(f: number, lean = 0.42, g = 1): Pose {
  const w = f * TAU;
  const m = (walk: number, run: number): number => walk + (run - walk) * g;
  const foot = (p: number): Step => {
    p = ((p % 1) + 1) % 1;
    const [a, b] = [walkFoot(p), runFoot(p)];
    return { z: m(a.z, b.z), y: m(a.y, b.y), r: m(a.r, b.r), toe: m(a.toe, b.toe) };
  };
  const R = foot(f);
  const L = foot(f + 0.5);
  // Kosarken en alcak yer basisin ortasi, yururken iki ayagin da yerde oldugu an
  const bob = m(0.35 * cos(w * 2 - 0.6), cos(w * 2 + 0.5));
  const tilt = lean * m(0.3, 1);
  const body = {
    hip: [m(0.022, 0) * -sin(w), m(0.915, 0.875) - 0.032 * bob, m(0, 0.02)],
    hipR: [tilt * 0.42, m(0.13, 0.2) * cos(w), m(0.035, 0.05) * sin(w)],
    chest: [tilt * 0.62, -m(0.24, 0.42) * cos(w), -0.04 * sin(w)],
  };
  return pose({
    ...body,
    ...runArms(f, torso(body), -1, g),
    head: [m(0.05, 0.12) + 0.03 * bob, 0.02, 0],
    RF: [-0.075, R.y, R.z],
    RFr: [R.r, m(-0.14, -0.06), 0],
    LF: [0.075, L.y, L.z],
    LFr: [L.r, m(0.14, 0.06), 0],
    toe: [R.toe, L.toe],
  });
}

export interface Swing {
  /** Cizgi duzlemi: u (0 derece) ve v (90 derece) yonleri */
  u: number[];
  v: number[];
  /** Baslangic ve bitis acisi (derece) */
  a: number;
  b: number;
  r: number;
  c: number[];
}
/** Kilicin duzlemde donusu: el yari capta, namlu once geriden gelir sonra one gecer. */
export function swing(s: Swing, k: number, lag: number): Pick<Pose, 'RH' | 'blade' | 'edge'> {
  const th = ((s.a + (s.b - s.a) * k) * Math.PI) / 180;
  const dir = Math.sign(s.b - s.a);
  const bl = th + (lag * dir * Math.PI) / 180;
  const at = (a: number, r: number): number[] => s.u.map((x, i) => (x * cos(a) + s.v[i] * sin(a)) * r);
  const p = at(th, s.r);
  const d = at(bl, 1);
  const e = at(bl + (dir * Math.PI) / 2, 1);
  return { RH: p.map((x, i) => x + s.c[i]), blade: d, edge: e };
}

/** Savurus 1: sagdan sola yatay. t saniye; vurus 0.10-0.24. */
export const SLASH = { wind: 0.12, hit: 0.13, rest: 0.3 } as const;
export function slash1(t: number): Pose {
  const S: Swing = { u: [0, 0.1, 1], v: [1, -0.08, 0], a: -118, b: 112, r: 0.4, c: [-0.02, 1.2, 0.1] };
  const { wind, hit, rest } = SLASH;
  const A = pose({
    hip: [-0.05, 0.86, -0.06],
    hipR: [0.05, -0.75, 0.02],
    chest: [0.05, -0.7, 0.05],
    head: [0.03, 0.05, 0],
    LH: [0.2, 1.16, 0.34],
    elL: [0.8, -0.5, 0],
    RF: [-0.16, 0.141, -0.24],
    RFr: [0, -0.85, 0],
    LF: [0.1, 0.141, 0.2],
    LFr: [0, 0.05, 0],
    elR: [-0.7, -0.2, -0.7],
  });
  const B = pose({
    hip: [0.04, 0.82, 0.12],
    hipR: [0.16, 0.45, -0.04],
    chest: [0.14, 0.72, -0.08],
    head: [0.02, 0.08, 0],
    LH: [0.36, 1.0, -0.3],
    elL: [0.6, 0.2, -0.8],
    RF: [-0.13, 0.17, -0.34],
    RFr: [0.35, -0.55, 0],
    LF: [0.1, 0.141, 0.34],
    LFr: [0, 0.1, 0],
    elR: [-0.5, -0.6, 0.4],
  });
  const g = idle(0);
  if (t < wind) {
    const k = E.out(t / wind);
    const s = swing(S, 0, -38);
    return blend(g, { ...A, ...s }, k);
  }
  const k = E.lin((t - wind) / hit);
  if (k < 1) {
    const e = 1 - Math.pow(1 - k, 1.7);
    const s = swing(S, e, -38 + 70 * e);
    return { ...blend(A, B, E.out(k * 1.1)), ...s };
  }
  const q = (t - wind - hit) / rest;
  const s = swing(S, 1 + 0.05 * E.out(q), 32);
  return { ...B, ...s, hip: [0.04, 0.82 - 0.01 * E.out(q), 0.13] };
}

/** Savurus 2: sol alttan sag uste capraz. Baslangici 1'in bitisi. */
export function slash2(t: number): Pose {
  const S: Swing = { u: [0.1, 0.05, 1], v: [-0.86, 0.5, 0], a: -112, b: 128, r: 0.4, c: [0, 1.18, 0.1] };
  const wind = 0.1;
  const hit = 0.13;
  const s0 = slash1(9);
  const A = pose({
    hip: [0.05, 0.8, 0.08],
    hipR: [0.18, 0.62, -0.06],
    chest: [0.2, 0.72, -0.12],
    head: [0.02, 0.05, 0],
    LH: [0.34, 0.98, -0.26],
    elL: [0.6, 0.2, -0.8],
    RF: [-0.13, 0.17, -0.34],
    RFr: [0.35, -0.55, 0],
    LF: [0.1, 0.141, 0.34],
    LFr: [0, 0.1, 0],
    elR: [-0.4, -0.7, 0.4],
  });
  const B = pose({
    hip: [-0.05, 0.9, 0.12],
    hipR: [-0.04, -0.6, 0.06],
    chest: [-0.12, -0.72, 0.12],
    head: [-0.02, -0.05, 0],
    LH: [0.24, 1.0, 0.34],
    elL: [0.8, -0.4, 0],
    RF: [-0.16, 0.141, -0.2],
    RFr: [0, -0.9, 0],
    LF: [0.1, 0.16, 0.34],
    LFr: [0.1, 0, 0],
    elR: [-0.8, 0.1, -0.5],
  });
  if (t < wind) return blend(s0, { ...A, ...swing(S, 0, -40) }, E.io(t / wind));
  const k = E.lin((t - wind) / hit);
  if (k < 1) {
    const e = 1 - Math.pow(1 - k, 1.7);
    return { ...blend(A, B, E.out(k * 1.1)), ...swing(S, e, -40 + 75 * e) };
  }
  const q = (t - wind - hit) / 0.3;
  return { ...B, ...swing(S, 1 + 0.05 * E.out(q), 35) };
}

/** Bitirici: tepeden iki elle iner. */
export function slash3(t: number): Pose {
  const S: Swing = { u: [0, 0.1, 1], v: [0, 1, -0.05], a: 128, b: -52, r: 0.4, c: [-0.02, 1.28, 0.06] };
  const wind = 0.2;
  const hit = 0.12;
  const s0 = slash2(9);
  const A = pose({
    hip: [0, 1.06, -0.02],
    hipR: [-0.16, -0.15, 0],
    chest: [-0.34, -0.1, 0],
    head: [0.12, 0, 0],
    elR: [-1, 0.1, 0.2],
    elL: [1, 0.1, 0.2],
    LH: [0.05, 1.6, -0.1],
    RF: [-0.1, 0.3, -0.3],
    RFr: [0.9, -0.2, 0],
    LF: [0.09, 0.42, 0.02],
    LFr: [0.6, 0.1, 0],
    grip: [1, 0.25, 1],
  });
  const B = pose({
    hip: [0, 0.7, 0.14],
    hipR: [0.3, -0.12, 0],
    chest: [0.5, -0.08, 0],
    head: [0.1, 0, 0],
    elR: [-1, -0.2, -0.3],
    elL: [1, -0.2, -0.3],
    LH: [0.05, 0.8, 0.5],
    RF: [-0.13, 0.2, -0.4],
    RFr: [0.6, -0.4, 0],
    LF: [0.12, 0.141, 0.42],
    LFr: [0, 0.12, 0],
    grip: [1, 0, 1],
  });
  if (t < wind) return blend(s0, { ...A, ...swing(S, 0, -30) }, E.io(t / wind));
  const k = E.lin((t - wind) / hit);
  if (k < 1) {
    const e = 1 - Math.pow(1 - k, 1.8);
    return { ...blend(A, B, E.in(k) * 0.4 + 0.6 * E.lin(k)), ...swing(S, e, -30 + 34 * e) };
  }
  const q = (t - wind - hit) / 0.3;
  return { ...B, ...swing(S, 1 + 0.03 * E.over(q), 4) };
}

/** Kilici yuzunun onunde diker: ulti ve kapak durusu. */
export const SALUTE: Pose = pose({
  hip: [0, 0.965, 0],
  hipR: [0, -0.12, 0],
  chest: [-0.04, -0.08, 0],
  head: [0.04, 0.02, 0],
  RH: [-0.05, 1.2, 0.3],
  blade: [0.03, 1, 0.02],
  edge: [0, -0.02, 1],
  elR: [-1, -0.25, 0.15],
  LH: [0.1, 1.1, 0.3],
  elL: [1, -0.25, 0.15],
  grip: [1, 0, 1],
  RF: [-0.1, 0.141, -0.05],
  LF: [0.1, 0.141, 0.06],
});
