import { idle, run, SALUTE, swing, type Swing } from './moves';
import { blend, E, pose, type Pose } from './rig';

/** Oyun içi hareketler: koşarken savurma, tam tur, atılma, düşüş, ulti. Açılar derece; + sol yan. */
const CUT: Swing = { u: [0, 0.05, 1], v: [1, -0.05, 0], a: 0, b: 1, r: 0.42, c: [-0.02, 1.15, 0.1] };

/** Kılıç gövdenin `deg` yönünde; `dir` +1 soldan sağa iner, -1 sağdan sola. */
export function cut(deg: number, dir: number, k: number): Pose {
  const s = swing({ ...CUT, a: deg, b: deg - dir }, 0, -34 + 62 * k);
  const u = Math.max(-1, Math.min(1, deg / 110));
  const m = (u + 1) / 2;
  return pose({
    hip: [0.03 * u, 0.84, 0.05 + 0.05 * k],
    hipR: [0.12, 0.42 * u, -0.03 * u],
    chest: [0.12, 0.72 * u, -0.07 * u],
    head: [0.05, 0.04 * u, 0],
    elR: [-0.75 + 0.35 * m, -0.2 - 0.5 * m, -0.7 + 1.0 * m],
    LH: [0.2 + 0.16 * m, 1.14 - 0.14 * m, 0.34 - 0.62 * m],
    elL: [0.8 - 0.2 * m, -0.5 + 0.6 * m, -0.8 * m],
    RF: [-0.15, 0.17, -0.34],
    RFr: [0.35, -0.6, 0],
    LF: [0.11, 0.141, 0.32],
    LFr: [0, 0.08, 0],
    grip: [0, 0, 0.7],
    ...s,
  });
}
/** Yalnız gövdenin üstünü değiştiren alanlar: koşan bacaklara eklenir. */
export const UPPER: (keyof Pose)[] = ['chest', 'head', 'RH', 'blade', 'edge', 'elR', 'LH', 'elL', 'grip'];

/** Tam tur: kök kendi ekseninde döner, kılıç sağ önde uzanır. */
export function whirl(k: number): Pose {
  const c = cut(-52, 1, 0.8);
  return pose(
    {
      hip: [0, 0.8 + 0.06 * Math.sin(k * Math.PI), 0],
      hipR: [0.1, 0, 0.1],
      chest: [0.16, -0.1, 0.12],
      LH: [0.46, 1.16, -0.16],
      elL: [0.4, -0.3, -0.9],
      RF: [-0.2, 0.141, -0.1],
      RFr: [0.1, -0.5, 0],
      LF: [0.2, 0.2, 0.12],
      LFr: [0.3, 0.3, 0],
    },
    c,
  );
}

export const DASH: Pose = pose({
  ...run(0.13, 1.0),
  hip: [0, 0.72, 0.1],
  hipR: [0.62, 0.12, 0],
  chest: [0.5, -0.2, 0],
  head: [0.1, 0, 0],
  RH: [-0.4, 0.92, -0.32],
  blade: [-0.16, 0.06, -0.98],
  edge: [-0.3, -0.95, 0],
  LH: [0.4, 0.82, -0.36],
  elL: [0.7, 0.4, -0.6],
  RF: [-0.1, 0.36, -0.56],
  RFr: [1.25, 0, 0],
  LF: [0.09, 0.2, 0.3],
  LFr: [0.15, 0, 0],
  toe: [0.3, 0],
});

/** Dize çöküş: kılıca tutunur, başı düşer. */
export const KNEEL: Pose = pose({
  hip: [0.02, 0.47, -0.06],
  hipR: [0.22, 0.1, 0],
  chest: [0.46, 0, 0],
  head: [0.85, 0.05, 0.06],
  RH: [-0.08, 0.98, 0.4],
  blade: [-0.02, -1, 0.04],
  edge: [0, 0.03, 1],
  elR: [-1, 0.1, -0.1],
  LH: [0.1, 0.9, 0.4],
  elL: [1, 0, -0.1],
  grip: [1, 0, 1],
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
  LH: [0.2, 0.9, 0.36],
  elL: [0.9, -0.2, -0.2],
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
export { blend, E, idle, run, SALUTE };
