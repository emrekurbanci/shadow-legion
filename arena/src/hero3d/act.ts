import type { Hold } from './arms';
import { CARRY, idle, run, runArms, SALUTE, STRIDE } from './moves';
import { blend, E, facing, grab, pose, torso, type Pose } from './rig';

/**
 * Oyun içi hareketler. Kahraman uzayı: ileri = hedefin yönü (z), + sol yan (x). Açılar derece, + sola.
 */

/** Kabzanın hedefe göre açısı → gövdenin dönüşü (radyan), göğse uzaklığı ve yüksekliği (metre). */
const PATH: [deg: number, body: number, out: number, up: number][] = [
  [-150, -1.36, 0.25, -0.04],
  [-95, -1.2, 0.27, -0.1],
  [-45, -0.66, 0.3, -0.16],
  [0, 0, 0.32, -0.18],
  [45, 0.66, 0.3, -0.17],
  [95, 1.2, 0.27, -0.15],
  [150, 1.36, 0.25, -0.12],
];

/** Yol üstünde ara değer: Catmull-Rom, köşesiz. */
function along(deg: number): { body: number; out: number; up: number } {
  let i = 0;
  while (i < PATH.length - 2 && deg > PATH[i + 1][0]) i++;
  const k = Math.max(0, Math.min(1, (deg - PATH[i][0]) / (PATH[i + 1][0] - PATH[i][0])));
  const at = (j: number): (typeof PATH)[number] => PATH[Math.max(0, Math.min(PATH.length - 1, j))];
  const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  const c = (j: 1 | 2 | 3): number => {
    const [a, b, d, e] = [p0[j], p1[j], p2[j], p3[j]];
    return b + 0.5 * k * (d - a + k * (2 * a - 5 * b + 4 * d - e + k * (3 * (b - d) + e - a)));
  };
  return { body: c(1), out: c(2), up: c(3) };
}

/** Savuruş düzlemlerinin eğimi (sağ yan yukarıda): ters yükselen, omuzdan çapraz inen, yatay; son: tam tur */
export const TILT = [-0.34, -0.7, -0.2, -0.06];

const rad = (deg: number): number => (deg * Math.PI) / 180;

/**
 * İki elle savuran gövde: kabza göğsün önünde kalır, kılıcı gövdenin dönüşü taşır. `hand` kabzanın, `blade`
 * namlunun hedefe göre açısı (derece, + sol); `mv` savuruşun yönü: +1 sağdan sola, -1 soldan sağa.
 * `ahead` kalça ve göğüs ellerden bu kadar derece önde döner.
 */
function wield(
  hand: number,
  blade: number,
  mv: number,
  o: { tilt: number; lead: number; low: number; fwd: number; ahead?: number },
  /** Gövdeyi değiştirir: kollar yeni gövdeye göre tutar */
  bend?: (b: { hip: number[]; hipR: number[]; chest: number[] }) => void,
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
  const feet = stance(o.lead, 0.87 - 0.12 * o.low, -0.05 + 0.15 * o.fwd);
  const body = {
    hip: feet.hip!,
    hipR: [0.06 + 0.12 * o.fwd, hips * 0.42, -0.05 * sway],
    chest: [0.08 + 0.13 * o.fwd, chest * 0.58 + (chest - hips) * 0.42, -0.1 * sway],
  };
  bend?.(body);
  const t = torso(body);
  // Kabza göğsün önünden fazla ayrılmaz: iki kol da yetişsin (sağ el namluya yakın, sola daha az uzanır)
  const a = Math.max(-0.5, Math.min(0.2, rad(hand) - body.hipR[1] - body.chest[1]));
  const [d, e] = [dir(blade), dir(blade + mv * 90)];
  const RH = grab(t, [p.out * Math.sin(a), p.up + 0.24 * sway * Math.sin(tilt), p.out * Math.cos(a)], d, e);
  return pose({
    ...feet,
    ...body,
    head: [0.05 + 0.03 * o.fwd, 0.06 * sway, -0.05 * sway],
    RH,
    elR: facing(t, [-0.85, -0.5, -0.1]),
    LH: RH,
    elL: facing(t, [0.85, -0.5, -0.1]),
    blade: d,
    edge: e,
    grip: [1, 0.06, 1],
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
  const p = wield(hand, blade, 1, { tilt: TILT[3], lead: -0.4, low: 0, fwd: 0.4 }, (b) => {
    b.hip = [0, 0.8 + 0.2 * air - 0.07 * land, 0.02];
    b.hipR = [0.1 + 0.1 * land, b.hipR[1] * 0.6, -0.12 * air];
    b.chest = [0.16 + 0.08 * land, b.chest[1] * 1.1, -0.12 * air];
  });
  return {
    ...p,
    RF: [-0.17 - 0.05 * land, 0.141 + 0.17 * air, -0.05 - 0.26 * land],
    RFr: [0.55 * air, -0.5, 0],
    LF: [0.15 + 0.06 * land, 0.141 + 0.42 * air, 0.1 + 0.22 * land],
    LFr: [0.7 * air, 0.2, 0],
    toe: [0.5 * air, 0.5 * air],
  };
}

/** Atılma: alçalır, kılıcı `side` yanındaki kalçada sürükler. */
export function dive(side = -1): Pose {
  const body = { hip: [0, 0.72, 0.1], hipR: [0.62, 0.1 * side, 0], chest: [0.42, 0.55 * side, 0] };
  const t = torso(body);
  const blade = [0.26 * side, 0.04, -0.97];
  const edge = [0.3 * side, -0.95, 0];
  const RH = grab(t, [side < 0 ? -0.05 : 0.04, -0.25, 0.26], blade, edge);
  return pose({
    ...run(0.13, 1.0),
    ...body,
    head: [0.1, 0, 0],
    RH,
    blade,
    edge,
    elR: facing(t, side < 0 ? [-0.8, -0.35, -0.5] : [-0.75, -0.65, 0.1]),
    LH: RH,
    elL: facing(t, side > 0 ? [0.8, -0.35, -0.5] : [0.75, -0.65, 0.1]),
    grip: [1, 0.05, 1],
    RF: [-0.1, 0.36, -0.56],
    RFr: [1.25, 0, 0],
    LF: [0.09, 0.2, 0.3],
    LFr: [0.15, 0, 0],
    toe: [0.3, 0],
  });
}
export const DASH: Pose = dive();

/** Atılmanın sonu: ayakları önde kayarak durur, kılıç geride. */
export function skid(side = -1): Pose {
  const body = { hip: [0, 0.7, -0.16], hipR: [-0.12, 0.35 * side, 0.06], chest: [0.26, 0.5 * side, 0] };
  const t = torso(body);
  const blade = [0.72 * side, 0.06, -0.68];
  const edge = [0.6 * side, -0.4, 0.6];
  const RH = grab(t, [side < 0 ? -0.05 : 0.04, -0.23, 0.27], blade, edge);
  return pose({
    ...body,
    head: [0.08, 0.1, 0],
    RH,
    blade,
    edge,
    elR: facing(t, [-0.8, -0.5, -0.3]),
    LH: RH,
    elL: facing(t, [0.8, -0.5, -0.3]),
    RF: [-0.2, 0.141, -0.34],
    RFr: [0.1, -0.9, 0],
    LF: [0.14, 0.141, 0.36],
    LFr: [-0.12, 0, 0],
    grip: [1, 0.06, 1],
  });
}
export const SKID: Pose = skid();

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

/**
 * Zincir: sol el ileri fırlar (`k` 0..1), sonra göğse çeker (`pull` 0..1). Kılıç sağ elde, geride bekler.
 */
export function tether(k: number, pull: number): Pose {
  const a = E.out(k);
  const b = E.io(pull);
  const out = pose({
    ...stance(-1 + 0.4 * b, 0.84, 0.06 * a - 0.1 * b),
    hipR: [0.1 * a - 0.06 * b, -0.3 * a + 0.45 * b, 0],
    chest: [0.14 * a - 0.16 * b, -0.42 * a + 0.72 * b, 0.05 * b],
    head: [0.04, 0.3 * a - 0.4 * b, 0],
    RH: [-0.5 + 0.06 * b, 0.96 + 0.06 * b, -0.02 - 0.06 * b],
    blade: [-0.7, -0.42, -0.42],
    edge: [-0.4, -0.7, 0.4],
    elR: [-0.8, 0.1, -0.7],
    LH: [0.1 + 0.16 * b, 1.18 + 0.12 * a - 0.2 * b, 0.22 + 0.4 * a - 0.42 * b],
    elL: [0.9, -0.35, -0.1 - 0.5 * b],
    grip: [0, 0.05, 1],
  });
  return out;
}

/** Menü: kılıcını önüne dikmiş bekler; tırpanı yanında dik, çekici omzunda tutar. */
export function VIGIL(t: number, hold: Hold = 'sword'): Pose {
  const b = Math.sin(t * 1.7);
  const c = Math.sin(t * 1.7 - 0.8);
  const p = pose({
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
  if (hold === 'sword') return p;
  // Boştaki sol el belde
  const free = {
    LH: [0.27, 0.98 + 0.004 * c, 0.05],
    elL: [0.95, 0.1, -0.45],
    grip: [0, 0.02, 0.7],
  };
  if (hold === 'hammer')
    return {
      ...p,
      ...free,
      hipR: [0, 0.1, 0.02],
      chest: [-0.03 - 0.018 * b, 0.02, -0.02],
      RH: [-0.21, 1.13 + 0.005 * c, 0.24],
      blade: [-0.34, 0.73, -0.6],
      edge: [0.85, 0.4, 0.17],
      elR: [-0.9, -0.5, 0.05],
    };
  return {
    ...p,
    ...free,
    hipR: [0, 0.12, 0.02],
    chest: [-0.03 - 0.018 * b, -0.06, -0.02],
    RH: [-0.36, 1.1 + 0.005 * c, 0.2],
    blade: [-0.05, 1, 0.02],
    edge: [0.8, 0.05, 0.6],
    elR: [-0.9, -0.45, -0.2],
  };
}

/** Tırpanla bekleyiş: sap sağ önünde dik, orak başının üstünden öne uzanır. */
function standReap(t: number): Pose {
  const p = idle(t);
  const c = Math.sin(t * 2.4 - 0.8);
  const b = torso(p);
  const blade = [-0.2 + 0.02 * c, 0.97, -0.02 + 0.02 * Math.sin(t * 1.3)];
  const edge = [0.72, 0.1, 0.7];
  const RH = grab(b, [-0.17, -0.2 + 0.012 * c, 0.22], blade, edge);
  return {
    ...p,
    RH,
    blade,
    edge,
    elR: facing(b, [-0.9, -0.4, -0.25]),
    // Sap sağ elde; sol el yanda, hazır
    LH: [0.33, 0.86 + 0.01 * c, 0.1],
    elL: [0.85, -0.1, -0.6],
    grip: [0, 0.03, 0.45],
  };
}
/** Çekiçle bekleyiş: ağır başı sağ omzunun ardında taşır. */
function standMaul(t: number): Pose {
  const p = idle(t);
  const c = Math.sin(t * 2.4 - 0.8);
  const b = torso(p);
  const blade = [-0.3, 0.72 + 0.015 * c, -0.62];
  const edge = [0.35, -0.55, -0.75];
  const RH = grab(b, [-0.13, -0.13 + 0.01 * c, 0.23], blade, edge);
  return {
    ...p,
    RH,
    blade,
    edge,
    LH: RH,
    elR: facing(b, [-0.9, -0.45, -0.1]),
    elL: facing(b, [0.8, -0.6, 0.1]),
  };
}
/** Bekleyiş: tırpan ve çekiç kılıç gibi yere uzatılmaz. */
export const stand = (hold: Hold, t: number): Pose =>
  hold === 'scythe' ? standReap(t) : hold === 'hammer' ? standMaul(t) : idle(t);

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

/** Çekicin ultisi: havada, çekiç başının ardına gerili; dizler çekik. */
export const LEAP: Pose = pose({
  hip: [0, 0.96, 0.02],
  hipR: [-0.12, 0.12, 0],
  chest: [-0.34, 0.1, 0],
  head: [0.3, 0, 0],
  RH: [-0.1, 1.72, -0.02],
  blade: [-0.1, 0.42, -0.9],
  edge: [0, 0.9, 0.42],
  elR: [-0.95, 0.35, 0.2],
  LH: [-0.06, 1.66, 0.04],
  elL: [0.95, 0.35, 0.2],
  grip: [1, 0.05, 1],
  RF: [-0.16, 0.42, -0.34],
  RFr: [1.0, -0.2, 0],
  LF: [0.15, 0.56, 0.12],
  LFr: [0.5, 0.1, 0],
  toe: [0.5, 0.4],
});
/** İniş: çekiç önünde yere gömülü, gövde üstüne kapanmış. */
export const SLAM: Pose = pose({
  hip: [0, 0.55, -0.12],
  hipR: [0.5, 0.08, 0],
  chest: [0.46, 0, 0],
  head: [-0.34, 0.04, 0],
  RH: [-0.05, 0.56, 0.4],
  blade: [0.02, -0.26, 0.96],
  edge: [0, -0.96, -0.26],
  elR: [-0.95, 0.15, -0.2],
  LH: [-0.03, 0.6, 0.32],
  elL: [0.95, 0.15, -0.2],
  grip: [1, 0.06, 1],
  RF: [-0.26, 0.16, -0.36],
  RFr: [0.8, -0.5, 0],
  LF: [0.22, 0.141, 0.24],
  LFr: [0, 0.3, 0],
  toe: [0.7, 0],
});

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
export { blend, CARRY, E, idle, run, runArms, SALUTE, STRIDE };
