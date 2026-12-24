import { idle, run, runArms, SALUTE, STRIDE } from './moves';
import { blend, E, pose, type Pose } from './rig';

/**
 * Oyun içi hareketler. Kahraman uzayı: ileri = hedefin yönü (z), + sol yan (x). Açılar derece, + sola.
 */

/** Elin hedefe göre açısı → yeri, gövdenin dönüşü (radyan), dirseğin baktığı yön, sol el. */
const PATH: [deg: number, hand: number[], body: number, pole: number[], left: number[]][] = [
  [-150, [-0.42, 1.3, -0.2], -0.98, [-0.6, 0.55, -0.6], [0.14, 1.2, 0.36]],
  [-95, [-0.5, 1.2, 0.06], -0.66, [-0.6, 0.1, -0.8], [0.2, 1.18, 0.36]],
  [-45, [-0.4, 1.14, 0.35], -0.26, [-0.9, -0.35, -0.35], [0.31, 1.12, 0.25]],
  [0, [-0.1, 1.14, 0.47], 0.14, [-0.95, -0.35, 0.05], [0.42, 1.06, 0.02]],
  [45, [0.14, 1.17, 0.43], 0.5, [-0.8, 0.1, 0.5], [0.45, 1.02, -0.18]],
  [95, [0.27, 1.21, 0.3], 0.84, [-0.45, 0.6, 0.65], [0.4, 1.0, -0.34]],
  [150, [0.3, 1.28, 0.18], 1.04, [-0.25, 0.8, 0.55], [0.32, 1.0, -0.42]],
];

/** Yol üstünde ara değer: Catmull-Rom, köşesiz. */
function along(deg: number): { hand: number[]; body: number; pole: number[]; left: number[] } {
  let i = 0;
  while (i < PATH.length - 2 && deg > PATH[i + 1][0]) i++;
  const k = Math.max(0, Math.min(1, (deg - PATH[i][0]) / (PATH[i + 1][0] - PATH[i][0])));
  const at = (j: number): (typeof PATH)[number] => PATH[Math.max(0, Math.min(PATH.length - 1, j))];
  const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  const c = (a: number, b: number, d: number, e: number): number =>
    b + 0.5 * k * (d - a + k * (2 * a - 5 * b + 4 * d - e + k * (3 * (b - d) + e - a)));
  const v = (j: 1 | 3 | 4): number[] => p1[j].map((_, n) => c(p0[j][n], p1[j][n], p2[j][n], p3[j][n]));
  return { hand: v(1), body: c(p0[2], p1[2], p2[2], p3[2]), pole: v(3), left: v(4) };
}

/** Savuruş düzlemlerinin eğimi (sağ yan yukarıda): ters yükselen, omuzdan çapraz inen, yatay; son: tam tur */
export const TILT = [-0.34, -0.7, -0.2, -0.06];

const rad = (deg: number): number => (deg * Math.PI) / 180;

/**
 * Kılıç tutan gövde. `hand` elin, `blade` namlunun hedefe göre açısı (derece, + sol); `mv` savuruşun yönü:
 * +1 sağdan sola, -1 soldan sağa. `ahead` kalça ve göğüs koldan bu kadar derece önde döner.
 */
function wield(
  hand: number,
  blade: number,
  mv: number,
  o: { tilt: number; lead: number; low: number; fwd: number; ahead?: number },
): Pose {
  const p = along(hand);
  const { tilt, ahead = 0 } = o;
  const hips = along(hand + mv * ahead).body;
  const chest = along(hand + mv * ahead * 0.45).body;
  const sway = Math.sin(rad(Math.max(-110, Math.min(110, hand))));
  const dir = (a: number): number[] => {
    const r = rad(a);
    return [Math.sin(r) * Math.cos(tilt), Math.sin(r) * Math.sin(tilt) - 0.05, Math.cos(r)];
  };
  return pose({
    ...stance(o.lead, 0.87 - 0.12 * o.low, -0.05 + 0.15 * o.fwd),
    hipR: [0.06 + 0.12 * o.fwd, hips * 0.42, -0.05 * sway],
    chest: [0.08 + 0.13 * o.fwd, chest * 0.58 + (chest - hips) * 0.42, -0.1 * sway],
    head: [0.05 + 0.03 * o.fwd, 0.06 * sway, -0.05 * sway],
    RH: [p.hand[0], p.hand[1] + 0.3 * sway * Math.sin(tilt), p.hand[2]],
    elR: p.pole,
    LH: p.left,
    elL: [0.85, 0.05, -0.55],
    blade: dir(blade),
    edge: dir(blade + mv * 90),
    grip: [0, 0.06, 0.8],
  });
}

/** Namlu savuruşun başında elin gerisinde, sonunda önündedir (derece). */
const lag = (k: number): number => -42 + 80 * k * (2 - k);

/** Savuruşun `deg` anı; `k` 0..1 ilerleme. Öndeki ayak savuruşla birlikte değişir. */
export function cut(deg: number, mv: number, k: number, tilt: number = TILT[2]): Pose {
  const s = Math.sin(Math.PI * Math.min(1, k));
  return wield(deg, deg + mv * lag(k), mv, {
    tilt,
    lead: mv * (2 * E.io(k * 1.5) - 1),
    low: 0.35 + 0.65 * E.out(k),
    fwd: E.out(k),
    ahead: 30 * s,
  });
}

/** İki savuruş arası: kılıç vardığı yerde biraz daha dolanır, ağırlık arka ayağa geçer. `mv` biten savuruşun yönü. */
export function coil(mv: number, g: number, tilt: number, next: number, spin = false): Pose {
  const k = E.io((g - 0.2) / 0.8);
  const drift = E.out(g / 0.35);
  const hand = 86 + 12 * drift + 10 * k;
  const blade = 124 + 14 * drift + 14 * k;
  // Ağız şimdiden sonraki savuruşa döner
  const p = wield(mv * hand, mv * blade, -mv, {
    tilt: tilt + (next - tilt) * k,
    lead: mv,
    low: 1 - 0.65 * k + (spin ? 0.9 * k : 0),
    fwd: 1 - k,
  });
  if (spin) p.hipR = [p.hipR[0] + 0.12 * k, p.hipR[1] + mv * 0.25 * k, p.hipR[2]];
  return p;
}

/** Tam turun sonu: gövde yavaşlarken kol hızını korur, kılıç önden geçip sola dolanır. */
export function unwind(g: number, next: number): Pose {
  const a = E.io(g / 0.8);
  const k = E.io((g - 0.45) / 0.55);
  return wield(-87 + 195 * a, -94 + 246 * a, -1, {
    tilt: TILT[3] + (next - TILT[3]) * k,
    lead: 1,
    low: 1 - 0.65 * k,
    fwd: 0.8 - 0.8 * k,
  });
}

/** Savaş duruşu: `lead` -1 sol ayak önde, +1 sağ ayak önde; arada adım atar. */
export function stance(lead: number, h = 0.84, z = 0.03): Partial<Pose> {
  const k = (lead + 1) / 2;
  const up = 0.13 * (1 - lead * lead);
  const mix = (a: number, b: number): number => a + (b - a) * k;
  return {
    hip: [0.03 * lead, h, z],
    RF: [mix(-0.2, -0.13), 0.141 + up * k, mix(-0.36, 0.31)],
    RFr: [0.14 * (1 - k), mix(-0.85, 0.02), 0],
    LF: [mix(0.13, 0.21), 0.141 + up * (1 - k), mix(0.31, -0.36)],
    LFr: [0.14 * k, mix(0, 0.85), 0],
    toe: [0.14 * (1 - k), 0.14 * k],
  };
}

/** Yalnız gövdenin üstünü değiştiren alanlar: koşan bacaklara eklenir. */
export const UPPER: (keyof Pose)[] = ['chest', 'head', 'RH', 'blade', 'edge', 'elR', 'LH', 'elL', 'grip'];

/** Tam tur: `blade` namlunun köke göre açısı. Sıçrar, dönerken bir dizini çeker, alçakta iner. */
export function whirl(k: number, blade: number): Pose {
  const air = Math.sin(Math.min(1, k * 1.12) * Math.PI);
  const land = E.io((k - 0.7) / 0.3);
  const hand = Math.max(-112, Math.min(-55, -75 + (blade + 60) * 0.35));
  const p = wield(hand, blade, 1, { tilt: TILT[3], lead: -0.4, low: 0, fwd: 0.4 });
  return {
    ...p,
    hip: [0, 0.8 + 0.2 * air - 0.07 * land, 0.02],
    hipR: [0.1 + 0.1 * land, p.hipR[1] * 0.5, -0.12 * air],
    chest: [0.16 + 0.08 * land, p.chest[1], -0.12 * air],
    LH: [0.5, 1.2 + 0.1 * air, 0.02],
    elL: [0.5, 0.2, -0.9],
    RF: [-0.17 - 0.05 * land, 0.141 + 0.17 * air, -0.05 - 0.26 * land],
    RFr: [0.55 * air, -0.5, 0],
    LF: [0.15 + 0.06 * land, 0.141 + 0.42 * air, 0.1 + 0.22 * land],
    LFr: [0.7 * air, 0.2, 0],
    toe: [0.5 * air, 0.5 * air],
  };
}

export const DASH: Pose = pose({
  ...run(0.13, 1.0),
  hip: [0, 0.72, 0.1],
  hipR: [0.62, 0.12, 0],
  chest: [0.46, -0.2, 0],
  head: [0.1, 0, 0],
  RH: [-0.44, 0.94, -0.3],
  blade: [-0.2, 0.06, -0.98],
  edge: [-0.3, -0.95, 0],
  elR: [-0.9, 0.3, -0.3],
  LH: [0.44, 0.86, -0.34],
  elL: [0.9, 0.4, -0.4],
  RF: [-0.1, 0.36, -0.56],
  RFr: [1.25, 0, 0],
  LF: [0.09, 0.2, 0.3],
  LFr: [0.15, 0, 0],
  toe: [0.3, 0],
});

/** Atılmanın sonu: ayakları önde kayarak durur. */
export const SKID: Pose = pose({
  hip: [0, 0.7, -0.16],
  hipR: [-0.12, -0.5, 0.06],
  chest: [0.24, 0.1, 0],
  head: [0.08, 0.1, 0],
  RH: [-0.52, 1.0, -0.06],
  blade: [-0.72, 0.1, -0.68],
  edge: [-0.6, -0.1, 0.7],
  elR: [-0.7, 0.3, -0.7],
  LH: [0.3, 0.82, 0.26],
  elL: [0.95, 0.1, -0.2],
  RF: [-0.2, 0.141, -0.34],
  RFr: [0.1, -0.9, 0],
  LF: [0.14, 0.141, 0.36],
  LFr: [-0.12, 0, 0],
  grip: [0, 0.08, 0.3],
});

/** Kılıçtaki kanı silkeler: k 0..1; önden yukarıdan sağ yana hızla iner, sonra bekleyişe döner. */
export function flick(k: number): Pose {
  const up = pose({
    ...stance(-1, 0.87, 0.02),
    hipR: [0.02, -0.1, 0],
    chest: [0.02, 0.1, 0.04],
    head: [0.05, -0.12, 0],
    RH: [-0.3, 1.3, 0.3],
    blade: [-0.2, 0.92, 0.35],
    edge: [-0.9, -0.2, 0.1],
    elR: [-1, -0.3, -0.1],
    LH: [0.42, 1.0, -0.06],
    elL: [0.9, 0.1, -0.5],
    grip: [0, 0.05, 0.4],
  });
  const down = pose(
    {
      hipR: [0.05, -0.42, 0],
      chest: [0.12, -0.2, -0.08],
      head: [0.12, -0.16, 0],
      RH: [-0.52, 0.95, 0.02],
      blade: [-0.8, -0.55, 0.12],
      edge: [-0.4, -0.7, 0.3],
      elR: [-0.8, 0.1, -0.7],
    },
    up,
  );
  if (k < 0.3) return up;
  if (k < 0.45) return blend(up, down, E.out((k - 0.3) / 0.15));
  return down;
}

/** Menü: kılıcı önüne dikmiş bekler. */
export function VIGIL(t: number): Pose {
  const b = Math.sin(t * 1.7);
  const c = Math.sin(t * 1.7 - 0.8);
  return pose({
    hip: [0.006 * Math.sin(t * 0.8), 0.95 + 0.004 * b, 0],
    hipR: [0, -0.2, 0],
    chest: [-0.03 - 0.018 * b, 0.1, 0],
    head: [0.05 + 0.014 * c, 0.05 + 0.05 * Math.sin(t * 0.43), 0.02 * Math.sin(t * 0.31)],
    RH: [-0.05, 1.07 + 0.005 * c, 0.33],
    blade: [0, -1, 0.03],
    edge: [1, 0, 0],
    elR: [-1, 0.12, 0.05],
    LH: [0.06, 1.13 + 0.005 * c, 0.32],
    elL: [1, 0.12, 0.05],
    RF: [-0.15, 0.141, -0.02],
    RFr: [0, -0.3, 0],
    LF: [0.15, 0.141, 0.02],
    LFr: [0, 0.3, 0],
    grip: [0, 0, 0.9],
  });
}

/** Son darbe: geriye savrulur, kolları açılır. */
export const STAGGER: Pose = pose({
  hip: [0.02, 0.86, -0.16],
  hipR: [-0.2, 0.25, 0.08],
  chest: [-0.36, 0.25, 0.12],
  head: [-0.34, 0.12, 0.1],
  RH: [-0.52, 1.02, 0.02],
  blade: [-0.72, -0.4, -0.4],
  edge: [-0.3, -0.8, 0.5],
  elR: [-0.6, -0.3, -0.8],
  LH: [0.5, 1.24, 0.14],
  elL: [0.7, -0.2, -0.8],
  RF: [-0.18, 0.141, -0.4],
  RFr: [0.2, -0.5, 0],
  LF: [0.14, 0.2, 0.2],
  LFr: [-0.35, 0.1, 0],
  grip: [0, 0.1, 0.1],
});

/** Dize çöküş: kılıca tutunur, başı düşer. */
export const KNEEL: Pose = pose({
  hip: [0.02, 0.47, -0.14],
  hipR: [0.14, 0.1, 0],
  chest: [0.36, 0, 0],
  head: [0.62, 0.05, 0.06],
  RH: [-0.05, 0.92, 0.46],
  blade: [-0.05, -0.85, 0.52],
  edge: [0, 0.52, 0.85],
  elR: [-1, 0.2, 0.1],
  LH: [0.25, 0.62, 0.24],
  elL: [1, 0.25, -0.3],
  grip: [0, 0, 0.35],
  RF: [-0.13, 0.16, -0.42],
  RFr: [1.0, -0.15, 0],
  LF: [0.14, 0.141, 0.26],
  LFr: [0, 0.1, 0],
  toe: [0.9, 0],
});

/** Kesiklerin sonunda: alçak duruş, kılıç geride uzanmış. */
export const IAI: Pose = pose({
  hip: [0, 0.62, 0.06],
  hipR: [0.34, -0.35, 0],
  chest: [0.34, -0.5, 0],
  head: [0.22, 0.05, 0],
  RH: [-0.52, 0.92, -0.18],
  blade: [-0.72, 0.1, -0.68],
  edge: [-0.6, -0.1, 0.7],
  elR: [-0.4, 0.4, -0.8],
  LH: [0.24, 0.9, 0.4],
  elL: [0.9, 0.1, -0.1],
  RF: [-0.2, 0.2, -0.46],
  RFr: [0.7, -0.5, 0],
  LF: [0.14, 0.141, 0.38],
  LFr: [0, 0.12, 0],
  toe: [0.5, 0],
});
export const RAISE: Pose = pose(
  {
    RH: [-0.1, 1.62, 0.16],
    blade: [0.02, 1, 0.06],
    LH: [0.02, 1.5, 0.18],
    head: [-0.16, 0, 0],
    chest: [-0.16, 0, 0],
    hip: [0, 0.965, 0],
  },
  SALUTE,
);

/** Ayakları ve kalçayı `d` kadar döndürür: yana ve çapraz koşu. */
export function turn(p: Pose, d: number): Pose {
  if (Math.abs(d) < 0.01) return p;
  const c = Math.cos(d);
  const n = Math.sin(d);
  const r = (f: number[]): number[] => [f[0] * c + f[2] * n, f[1], -f[0] * n + f[2] * c];
  return {
    ...p,
    RF: r(p.RF),
    LF: r(p.LF),
    RFr: [p.RFr[0], p.RFr[1] + d, 0],
    LFr: [p.LFr[0], p.LFr[1] + d, 0],
    hipR: [p.hipR[0] * c, p.hipR[1] + d * 0.55, p.hipR[2] - p.hipR[0] * n * 0.6],
    chest: [p.chest[0], p.chest[1] - d * 0.55, p.chest[2]],
  };
}
export { blend, E, idle, run, runArms, SALUTE, STRIDE };
