import * as THREE from 'three';
import { both, DARKGOLD, Fiend, hornGeo, IRON, path } from './fiend';
import { ray, type Patch } from './armor';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { run } from './moves';
import { blend, pose, type Pose } from './rig';
import { toon } from './toon';

type N3 = [number, number, number];
const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const J = 'J_Bip_';
/** Kosu dongusu 0.6 sn: ek hareketler bununla ayni surede doner */
export const CYCLE = 0.6;
export const W1 = (Math.PI * 2) / CYCLE;

const eyes = (x: CanvasRenderingContext2D, g: CanvasRenderingContext2D, pts: number[][], core: string, halo: string): void => {
  for (const c of [x, g])
    both(c, () => {
      c.shadowColor = halo;
      c.shadowBlur = 34;
      c.fillStyle = halo;
      path(c, pts);
      c.fill();
      c.fill();
      c.shadowBlur = 0;
      c.fillStyle = core;
      const m = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]);
      path(c, pts.map(([a, b]) => [m[0] + (a - m[0]) * 0.66, m[1] + (b - m[1]) * 0.6]));
      c.fill();
    });
};
/** Disli sirit: ici kor gibi. */
const grin = (x: CanvasRenderingContext2D, g: CanvasRenderingContext2D, w: number, y: number, h: number, lift: number, n: number, glow: string): void => {
  const top = (u: number): number => y - lift * u * u;
  const bot = (u: number): number => y + h * (1 - u * u) - lift * u * u;
  const L: number[][] = [];
  for (let i = -10; i <= 10; i++) L.push([(i / 10) * w, top(i / 10)]);
  for (let i = 10; i >= -10; i--) L.push([(i / 10) * w, bot(i / 10)]);
  for (const c of [x, g]) {
    c.fillStyle = c === x ? '#2a0408' : '#000';
    path(c, L);
    c.fill();
    c.save();
    path(c, L);
    c.clip();
    const q = c.createRadialGradient(0, y + h * 0.7, 4, 0, y + h * 0.6, w * 0.9);
    q.addColorStop(0, glow);
    q.addColorStop(1, 'rgba(120,0,0,0)');
    c.fillStyle = q;
    c.fillRect(-w, y - 90, w * 2, h + 160);
    c.restore();
  }
  for (const c of [x, g]) {
    c.fillStyle = c === x ? '#fff0dc' : '#1a1512';
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n) * 2 - 1;
      const t = (w / n) * 0.92;
      const e = 1 - 0.55 * Math.abs(u);
      path(c, [[u * w - t, top(u) - 2], [u * w + t, top(u) - 2], [u * w, top(u) + h * 0.62 * e + 6]]);
      c.fill();
      if (i % 2) continue;
      path(c, [[u * w - t, bot(u) + 2], [u * w + t, bot(u) + 2], [u * w, bot(u) - h * 0.4 * e - 4]]);
      c.fill();
    }
  }
  x.strokeStyle = '#12040a';
  x.lineWidth = 7;
  path(x, L);
  x.stroke();
};
const wrinkle = (x: CanvasRenderingContext2D, l: number[][][], c = 'rgba(20,2,10,0.75)', w = 7): void => {
  x.strokeStyle = c;
  x.lineWidth = w;
  both(x, () => {
    for (const p of l) {
      path(x, p, false);
      x.stroke();
    }
  });
};

export interface Kind {
  id: string;
  /** Yukseklik (oyun birimi) ve metre basina birim */
  upm: number;
  make: () => Promise<Fiend>;
  /** Kosu evresi 0..1 */
  run: (f: number) => Pose;
  wind?: Pose;
  hit?: (k: number) => Pose;
  /** Vurusun tamami (0..1); yoksa hazirlik ve vurus pozundan uretilir */
  strike?: (u: number) => Pose;
  /** Uc bakis acisi (0 kameraya, pi/2 yana, pi arkaya) */
  views?: number[];
  /** Kendi iskeleti olanlarin hareketleri: [kare, dongu mu] */
  clips?: Record<string, [number, boolean]>;
  /** Tekrarlanan ek hareketler (hucum, buyu) */
  extra?: Record<string, [number, (k: number) => Pose]>;
}

const ez = {
  out: (k: number): number => 1 - (1 - Math.min(1, Math.max(0, k))) ** 2.4,
  in: (k: number): number => Math.min(1, Math.max(0, k)) ** 2.2,
  io: (k: number): number => ((k = Math.min(1, Math.max(0, k))), k * k * (3 - 2 * k)),
};
/** Bir turun butun hareketleri: [kare sayisi, dongu mu, poz]. Hazirlik hafif asarak gerilir; vurus hizla iner, sarsilir, toparlanir. */
export function anims(k: Kind, runN: number, windN: number, hitN: number): Record<string, [number, boolean, (u: number) => Pose]> {
  // Iskeleti baska olanlar (kurt, orumcek, kaya) pozu kendi hesaplar
  if (k.clips) return Object.fromEntries(Object.entries(k.clips).map(([a, [n, loop]]) => [a, [n, loop, (u: number) => ({ a, u }) as unknown as Pose]]));
  const o: Record<string, [number, boolean, (u: number) => Pose]> = { run: [runN, true, (u) => k.run(u)] };
  const rest = k.run(0.1);
  if (k.wind) {
    const b = k.wind;
    // Once ters yone cokme, sonra gerilme
    o.wind = [windN, false, (u) => blend(rest, b, u < 0.8 ? 1.08 * ez.io(u / 0.8) - 0.12 * Math.sin(Math.min(1, u / 0.35) * Math.PI) : 1.08 - 0.08 * ez.io((u - 0.8) / 0.2))];
  }
  if (k.strike) o.hit = [hitN, false, k.strike];
  else if (k.hit) {
    const b = k.wind ?? rest;
    const h = k.hit;
    o.hit = [
      hitN,
      false,
      (u) =>
        u < 0.42
          ? blend(b, h(0), 0.04 + 1.06 * ez.in(u / 0.42))
          : u < 0.6
            ? blend(b, h((u - 0.42) / 0.18), 1.1 - 0.12 * ez.out((u - 0.42) / 0.18))
            : blend(h(1), rest, 0.8 * ez.io((u - 0.6) / 0.4)),
    ];
  }
  for (const [n, [c, f]] of Object.entries(k.extra ?? {})) o[n] = [c, true, f];
  return o;
}

/** Elleri onde, kambur kosu. */
const lope = (f: number, o: { lean: number; low: number; reach: number; sway: number }): Pose => {
  const r = run(f, o.lean);
  const w = f * Math.PI * 2;
  return pose({
    ...r,
    hip: [0, r.hip[1] - o.low, 0],
    chest: [o.lean * 0.9, -0.3 * Math.cos(w) * o.sway, 0.12 * Math.sin(w) * o.sway],
    head: [-0.42, 0.1 * Math.cos(w), 0.1 * Math.sin(w) * o.sway],
    RH: [-0.3, 1.05 - o.low * 0.6 + 0.07 * Math.sin(w * 2), 0.18 + o.reach - 0.2 * Math.cos(w)],
    LH: [0.3, 1.05 - o.low * 0.6 + 0.07 * Math.sin(w * 2 + 1), 0.18 + o.reach + 0.2 * Math.cos(w)],
    blade: [0.75, 0.15, 0.3],
    edge: [-0.1, -0.25, 1],
    elR: [-1, 0.25, -0.35],
    elL: [1, 0.25, -0.35],
    grip: [0, 0.12, 0.3],
  });
};

export const KINDS: Kind[] = [
  {
    id: 'imp',
    upm: 64,
    make: async () => {
      const f = await new Fiend().init({ color: 0xd8301c, dark: [0.16, 0.03, 0.05], crack: [1.5, 0.55, 0.1], cells: 11, bulk: 0.012 });
      f.size({ all: 0.74, head: 1.95, arms: 1.12, hands: 1.55, legs: 0.86, feet: 1.25, torso: 1.02 });
      f.head(
        { w: 0.112, h: 0.108, d: 0.108, jaw: 0.012, snout: 0.006, brow: 0.014 },
        '#c42a1a',
        (x, g) => {
          eyes(x, g, [[34, -34], [92, -74], [142, -66], [128, -22], [70, -10]], '#fffbd8', '#ffb01e');
          wrinkle(x, [[[24, -58], [70, -92], [150, -96]], [[10, -20], [14, 4]]], 'rgba(40,2,8,0.85)', 11);
          grin(x, g, 132, 42, 62, 46, 9, '#ff7a1a');
        },
        [0.62, 0.42, 0.46],
      );
      for (const s of [-1, 1]) {
        f.horn([[s * 0.062, 0.165, -0.01], [s * 0.115, 0.215, 0.0], [s * 0.135, 0.275, -0.02], [s * 0.112, 0.335, -0.055]], 0.027, 'C_Head', [0.24, 0.1, 0.09], [1, 0.9, 0.72]);
        f.horn([[s * 0.1, 0.1, 0.01], [s * 0.16, 0.118, 0.03], [s * 0.225, 0.155, 0.055]], 0.026, 'C_Head', [0.62, 0.12, 0.1], [0.3, 0.04, 0.07], 0, 0);
      }
      f.claws(0.075, 0.0105, [0.3, 0.1, 0.1], [1, 0.9, 0.75]);
      f.rags(0x3a1420, 8, 0.3, 5);
      tail(f, 0.52, [0.75, 0.13, 0.09]);
      return f;
    },
    run: (q) => lope(q, { lean: 0.55, low: 0.12, reach: 0.16, sway: 1 }),
    extra: {
      // Dibine girince sagli sollu pence atar
      hit: [
        10,
        (q) => {
          const r = lope(q * 0.5 + 0.1, { lean: 0.5, low: 0.14, reach: 0.16, sway: 0.4 });
          const arm = (p: number): number[] => {
            p = ((p % 1) + 1) % 1;
            // 0-.3 kalkar, .3-.45 iner, sonra doner
            const up = p < 0.3 ? ez.io(p / 0.3) : p < 0.46 ? 1 - ez.in((p - 0.3) / 0.16) : 0;
            const down = p < 0.3 ? 0 : p < 0.46 ? ez.in((p - 0.3) / 0.16) : 1 - ez.io((p - 0.46) / 0.54);
            return [0.32 - 0.36 * down, 0.98 + 0.52 * up - 0.24 * down, 0.3 - 0.22 * up + 0.34 * down, up, down];
          };
          const R = arm(q);
          const L = arm(q + 0.5);
          const w = (R[3] - R[4] - L[3] + L[4]) * 0.5;
          const hop = 0.05 * Math.abs(Math.sin(q * Math.PI * 2));
          return pose({
            ...r,
            hip: [0, r.hip[1] + hop - 0.03, 0.03],
            chest: [0.42, -0.62 * w, 0.14 * w],
            head: [-0.36, 0.18 * w, -0.1 * w],
            RH: [-R[0], R[1], R[2]],
            LH: [L[0], L[1], L[2]],
            blade: [0.72, 0.3, 0.2],
            edge: [0, 0.6 * (R[3] + L[3]) - 0.6 * (R[4] + L[4]), 0.8],
          });
        },
      ],
    },
  },
  {
    id: 'claw',
    upm: 55,
    make: async () => {
      const f = await new Fiend().init({ color: 0x4a2a66, dark: [0.07, 0.03, 0.1], crack: [1.3, 0.25, 0.9], cells: 9, bulk: 0.004 });
      f.size({ all: 0.98, head: 1.25, arms: 1.28, hands: 1.7, legs: 1.0, torso: 1.0 });
      // Kemik maske: tek dikey yarik
      f.head(
        { w: 0.094, h: 0.128, d: 0.098, jaw: 0.03, snout: 0.018, brow: 0.01 },
        '#efe6da',
        (x, g) => {
          x.fillStyle = 'rgba(120,90,110,0.35)';
          both(x, () => {
            path(x, [[60, -200], [230, -150], [230, 200], [120, 220], [150, 60]]);
            x.fill();
          });
          eyes(x, g, [[26, -40], [80, -78], [134, -84], [104, -34], [52, -14]], '#ffe6fb', '#ff2e8e');
          wrinkle(x, [[[8, 30], [16, 52]], [[30, 60], [44, 170]], [[62, 58], [72, 150]], [[94, 46], [96, 120]]], '#2a1424', 9);
          x.strokeStyle = '#c0243a';
          x.lineWidth = 15;
          both(x, () => {
            path(x, [[86, -20], [98, 40], [84, 92]], false);
            x.stroke();
          });
          path(x, [[0, -214], [26, -120], [0, -78], [-26, -120]]);
          x.fillStyle = '#c0243a';
          x.fill();
        },
        [0.26, 0.17, 0.36],
      );
      for (const s of [-1, 1]) f.horn([[s * 0.05, 0.19, 0.0], [s * 0.075, 0.27, 0.05], [s * 0.06, 0.37, 0.12], [s * 0.02, 0.45, 0.2]], 0.021, 'C_Head', [0.2, 0.1, 0.22], [0.95, 0.86, 0.8]);
      f.claws(0.24, 0.0135, [0.22, 0.12, 0.26], [1, 0.95, 0.92]);
      f.rags(0x2a1238, 10, 0.52, 9);
      scarf(f, 0x9a1430);
      return f;
    },
    run: (q) => lope(q, { lean: 0.85, low: 0.2, reach: -0.12, sway: 0.7 }),
    wind: pose({ hip: [0, 0.6, -0.12], hipR: [0.5, 0, 0], chest: [0.55, 0, 0], head: [-0.2, 0, 0], RH: [-0.52, 1.25, -0.2], LH: [0.52, 1.25, -0.2], blade: [0.6, 0.4, 0.2], edge: [-0.5, 0.6, 0.5], elR: [-1, 0.6, -0.4], elL: [1, 0.6, -0.4], RF: [-0.2, 0.17, -0.34], LF: [0.18, 0.141, 0.16], RFr: [0.4, -0.3, 0], LFr: [0, 0.2, 0], grip: [0, 0.2, 0.1], toe: [0, 0] }),
    hit: (k) => pose({ hip: [0, 0.72, 0.14], hipR: [0.62, 0, 0], chest: [0.6, 0, 0], head: [-0.3, 0, 0], RH: [-0.16 + 0.2 * k, 0.86 - 0.2 * k, 0.62], LH: [0.16 - 0.2 * k, 0.9 - 0.2 * k, 0.62], blade: [0.7, 0.5, 0.1], edge: [0.1, -0.7, 0.8], elR: [-1, 0.4, 0], elL: [1, 0.4, 0], RF: [-0.12, 0.36, -0.52], LF: [0.12, 0.2, 0.3], RFr: [1.1, 0, 0], LFr: [0.2, 0, 0], grip: [0, 0, 0.1], toe: [0, 0] }),
    // Sicrar, havada acilir, iki pencesiyle caprazlama yirtar, comelerek iner
    strike: (u) => {
      const k = KINDS[1];
      const fly = pose({ hip: [0, 0.98, 0.06], hipR: [0.75, 0, 0], chest: [0.1, 0, 0], head: [-0.55, 0, 0], RH: [-0.56, 1.62, 0.3], LH: [0.56, 1.62, 0.3], blade: [0.7, 0.3, 0.1], edge: [-0.3, 0.7, 0.6], elR: [-1, 0.2, -0.2], elL: [1, 0.2, -0.2], RF: [-0.13, 0.62, -0.56], LF: [0.13, 0.5, -0.34], RFr: [1.3, 0, 0], LFr: [0.9, 0, 0], grip: [0, 0.2, 0], toe: [0.3, 0.3] });
      const land = pose({ hip: [0, 0.52, 0.02], hipR: [0.5, 0, 0], chest: [0.75, 0, 0], head: [-0.35, 0, 0], RH: [0.16, 0.42, 0.52], LH: [-0.16, 0.5, 0.52], blade: [0.6, 0.3, 0.2], edge: [0.2, -0.8, 0.6], elR: [-1, 0.5, 0], elL: [1, 0.5, 0], RF: [-0.2, 0.16, -0.26], LF: [0.2, 0.141, 0.26], RFr: [0.4, -0.3, 0], LFr: [0, 0.3, 0], grip: [0, 0, 0.1], toe: [0.3, 0] });
      const cut = k.hit!(0.6);
      if (u < 0.34) return blend(k.wind!, fly, ez.out(u / 0.34));
      if (u < 0.56) return blend(fly, cut, ez.in((u - 0.34) / 0.22) * 1.06);
      return blend(cut, land, ez.out((u - 0.56) / 0.44));
    },
  },
  {
    id: 'horned',
    upm: 57,
    make: async () => {
      // Kukuletali buyucu: yuzu karanlikta, yalniz gozleri ve sirittigi gorunur
      const f = await new Fiend().init({ color: 0x7a1a22, dark: [0.1, 0.03, 0.05], crack: [1.7, 0.55, 0.08], cells: 8, bulk: 0.014 });
      f.size({ all: 1.04, head: 1.34, arms: 1.18, hands: 1.55, legs: 0.95, feet: 1.15, torso: 1.18 });
      f.head(
        { w: 0.098, h: 0.112, d: 0.098, jaw: 0.012, snout: 0.01, brow: 0.012 },
        '#1c060e',
        (x, g) => {
          eyes(x, g, [[26, -20], [84, -60], [140, -60], [116, -14], [62, -2]], '#fff8d0', '#ffa21e');
          grin(x, g, 104, 58, 52, 40, 8, '#ff7a1a');
        },
        [0.3, 0.2, 0.3],
        1.5,
      );
      for (const s of [-1, 1]) f.horn([[s * 0.07, 0.17, -0.03], [s * 0.15, 0.215, -0.03], [s * 0.205, 0.3, -0.06], [s * 0.18, 0.39, -0.12]], 0.036, 'C_Head', [0.26, 0.12, 0.1], [1, 0.9, 0.74], 10, 0.16);
      robe(f, 0x8c1a3a);
      f.claws(0.08, 0.014, [0.2, 0.08, 0.08], [0.95, 0.85, 0.72]);
      return f;
    },
    run: (q) => lope(q, { lean: 0.36, low: 0.06, reach: 0.1, sway: 0.55 }),
    wind: pose({ hip: [0, 0.86, -0.06], hipR: [-0.05, 0, 0], chest: [-0.3, 0, 0], head: [-0.05, 0, 0], RH: [-0.24, 1.66, 0.16], LH: [0.24, 1.66, 0.16], blade: [0.6, 0.2, 0.5], edge: [0.35, 0.9, 0.2], elR: [-1, 0.1, 0.1], elL: [1, 0.1, 0.1], RF: [-0.2, 0.141, -0.14], LF: [0.18, 0.141, 0.14], RFr: [0, -0.35, 0], LFr: [0, 0.25, 0], grip: [0, 0.3, 0.1], toe: [0, 0] }),
    hit: (k) => pose({ hip: [0, 0.74, 0.14], hipR: [0.35, 0, 0], chest: [0.5, 0, 0], head: [-0.25, 0, 0], RH: [-0.12, 1.02 - 0.08 * k, 0.62], LH: [0.12, 1.02 - 0.08 * k, 0.62], blade: [0.7, 0.4, -0.1], edge: [0.1, 0.1, 1], elR: [-1, 0.1, 0], elL: [1, 0.1, 0], RF: [-0.16, 0.18, -0.4], LF: [0.16, 0.141, 0.26], RFr: [0.5, -0.3, 0], LFr: [0, 0.2, 0], grip: [0, 0.1, 0.1], toe: [0.2, 0] }),
  },
  {
    id: 'brute',
    upm: 59,
    make: async () => {
      const f = await new Fiend().init({ color: 0x5c1a2c, dark: [0.1, 0.03, 0.06], crack: [1.6, 0.45, 0.06], cells: 7, bulk: 0.034 });
      f.size({ all: 1.22, head: 1.12, arms: 1.42, hands: 1.7, legs: 0.98, feet: 1.4, torso: 1.55 });
      helm(f, 1);
      f.claws(0.05, 0.015, [0.14, 0.06, 0.08], [0.7, 0.6, 0.55]);
      f.rags(0x33161f, 10, 0.5, 21);
      spaulder(f, 0.13, true);
      cuirass(f, IRON);
      return f;
    },
    run: (q) => {
      const r = lope(q, { lean: 0.32, low: 0.06, reach: 0.0, sway: 1.5 });
      return { ...r, RH: [-0.42, 0.78 + 0.05 * Math.sin(q * 12.5), 0.08 - 0.16 * Math.cos(q * 6.28)], LH: [0.42, 0.78 + 0.05 * Math.sin(q * 12.5), 0.08 + 0.16 * Math.cos(q * 6.28)], blade: [0.2, 0.1, 0.9], edge: [0, -1, 0.1], grip: [0, 0.1, 0.8] };
    },
    wind: pose({ hip: [0, 0.86, -0.06], hipR: [-0.12, 0, 0], chest: [-0.4, 0, 0], head: [0.2, 0, 0], RH: [-0.2, 1.66, -0.06], LH: [0.2, 1.66, -0.06], blade: [0.5, 0.2, 0.3], edge: [0, 1, 0], elR: [-1, 0.4, 0.2], elL: [1, 0.4, 0.2], RF: [-0.2, 0.141, -0.1], LF: [0.2, 0.141, 0.12], RFr: [0, -0.3, 0], LFr: [0, 0.3, 0], grip: [0, 0.4, 1], toe: [0, 0] }),
    hit: () => pose({ hip: [0, 0.66, 0.08], hipR: [0.45, 0, 0], chest: [0.8, 0, 0], head: [-0.1, 0, 0], RH: [-0.14, 0.34, 0.5], LH: [0.14, 0.34, 0.5], blade: [0.6, 0.1, 0.2], edge: [0, -1, 0.2], elR: [-1, 0.2, 0], elL: [1, 0.2, 0], RF: [-0.24, 0.16, -0.22], LF: [0.22, 0.141, 0.2], RFr: [0.3, -0.4, 0], LFr: [0, 0.35, 0], grip: [0, 0, 1], toe: [0, 0] }),
  },
];

/** Kukulete, cubbe ve kusak. */
export function robe(f: Fiend, color: number): void {
  const m = toon({ color, s1: [0.56, 0.44, 0.62], s2: [0.28, 0.19, 0.36], t1: 0.56, t2: 0.32, rim: 0.7, side: THREE.DoubleSide, line: 1.7, ink: [0.05, 0.01, 0.04] });
  const gold = toon({ metal: DARKGOLD, rim: 0.2, line: 1.2, side: THREE.DoubleSide, ink: [0.1, 0.03, 0.02] });
  // Kukulete: arkadan one sarar, yuz acik; tepesi arkaya sivrilir
  const nv = 22;
  const nu = 34;
  const at = (u: number, v: number): THREE.Vector3 => {
    const e = Math.sin(Math.min(1, v / 0.72) * Math.PI * 0.5);
    const open = 0.04 + 0.98 * Math.pow(Math.min(1, Math.max(0, (v - 0.12) / 0.34)), 0.7) - 0.42 * Math.max(0, (v - 0.6) / 0.4);
    const a = open + (Math.PI * 2 - open * 2) * u;
    const rim = Math.exp(-(((Math.min(u, 1 - u) * 6.28) / 0.34) ** 2));
    const low = Math.max(0, (v - 0.68) / 0.32);
    const r = 0.128 * e + 0.05 * low ** 1.4;
    const back = Math.max(0, -Math.cos(a));
    const peak = Math.max(0, 1 - v / 0.3) ** 1.6;
    return V(Math.sin(a) * r * (1 + 0.06 * rim), 0.262 - 0.33 * v ** 1.12 + 0.018 * rim + 0.02 * peak - 0.05 * peak * back, 0.012 - Math.cos(a) * r * (1.04 + 0.2 * rim) + 0.1 * peak + 0.03 * back * (1 - low));
  };
  const P: number[] = [];
  const I: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const p = at(i / nu, j / nv);
    P.push(p.x, p.y, p.z);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const q = j * (nu + 1) + i;
    I.push(q, q + nu + 1, q + 1, q + 1, q + nu + 1, q + nu + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  f.add(g, m, 'C_Head');
  const rim = [...Array.from({ length: 16 }, (_, j) => at(0, 1 - j / 15)), ...Array.from({ length: 16 }, (_, j) => at(1, j / 15))];
  f.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim), 60, 0.0075, 6), gold, 'C_Head');
  // Gogus ortusu ve omuz pelerini
  f.S.sheet(
    (u, v) => {
      const a = u * Math.PI * 2;
      const r = 0.105 + 0.02 * v + 0.012 * Math.sin(a * 6) * v;
      return V(Math.sin(a) * r * (1.18 - 0.1 * v), 1.33 - v * 0.37, 0.004 - Math.cos(a) * r);
    },
    30,
    8,
    (_, v) => [[J + 'C_UpperChest', 1 - v], [J + 'C_Hips', v]],
    { mat: m, trim: 0, thick: 0.006 },
  );
  f.S.sheet(
    (u, v) => {
      const a = u * Math.PI * 2;
      const r = 0.075 + 0.15 * v;
      return V(Math.sin(a) * r * 1.12, 1.375 - 0.03 * v - 0.13 * v * v - 0.012 * Math.sin(a * 9) * v, 0.01 - Math.cos(a) * r * 0.86);
    },
    40,
    7,
    (u, v) => {
      const s = Math.sin(u * Math.PI * 2);
      const k = 0.5 * v * Math.abs(s);
      return [[J + 'C_UpperChest', 1 - k], [J + (s > 0 ? 'R_UpperArm' : 'L_UpperArm'), k]];
    },
    { mat: m, trim: 0.005, thick: 0.006, edges: ['v1'] },
  );
  const belt = new THREE.TorusGeometry(0.128, 0.013, 8, 36);
  belt.rotateX(Math.PI / 2);
  belt.scale(1.1, 1, 0.98);
  f.add(belt, gold, 'C_Hips');
  f.rags(color, 13, 0.84, 13);
}

function tail(f: Fiend, len: number, c: N3): void {
  const o = f.horn([[0, 0.0, 0.08], [0, -0.03, 0.08 + len * 0.35], [0, 0.06, 0.08 + len * 0.7], [0, 0.22, 0.08 + len]], 0.024, 'C_Hips', c, [0.2, 0.03, 0.05], 0, 0);
  const g = new THREE.ConeGeometry(0.045, 0.11, 4);
  g.scale(1, 1, 0.35);
  g.translate(0, 0.25, 0.08 + len);
  const t = f.add(g, toon({ color: 0x3a0a10, line: 1.5, ink: [0.05, 0.02, 0.05] }), 'C_Hips');
  f.live.push((q) => {
    o.rotation.y = t.rotation.y = 0.35 * Math.sin(q * W1);
    o.rotation.x = t.rotation.x = 0.2 * Math.sin(q * W1 + 1);
  });
}

function scarf(f: Fiend, color: number): void {
  const m = toon({ color, s1: [0.6, 0.5, 0.66], s2: [0.36, 0.28, 0.46], rim: 0.5, side: THREE.DoubleSide, line: 1.4, ink: [0.05, 0.02, 0.05] });
  f.S.sheet(
    (u, v) => {
      const a = (u - 0.5) * Math.PI * 2.02;
      const r = 0.088 * (1.35 - 0.3 * v);
      return V(Math.sin(a) * r, 1.345 + v * 0.085, 0.012 - Math.cos(a) * r);
    },
    22,
    4,
    () => [[J + 'C_UpperChest', 0.6], [J + 'C_Neck', 0.4]],
    { mat: m, trim: 0, thick: 0.012 },
  );
  for (const [x, l, s] of [[-0.05, 0.85, 1], [0.05, 0.65, 2]]) {
    const g = new THREE.PlaneGeometry(0.11, l, 3, 16);
    const p0 = (g.getAttribute('position').array as Float32Array).slice();
    const o = f.add(g, m, 'C_UpperChest');
    f.live.push((q) => {
      const a = g.getAttribute('position');
      for (let i = 0; i < a.count; i++) {
        const v = 0.5 - p0[i * 3 + 1] / l;
        const w = (1 - 0.4 * v) * (v > 0.85 ? 1 - (v - 0.85) * 4 : 1);
        a.setXYZ(i, x + p0[i * 3] * w + 0.06 * v * Math.sin(q * W1 + s), 0.08 + v * l * 0.1 + 0.09 * v * Math.sin(q * W1 - v * 7 + s), 0.1 + v * l * 0.95);
      }
      a.needsUpdate = true;
      g.computeVertexNormals();
    });
    void o;
  }
}

/** Dikenli omuzluk. */
export function spaulder(f: Fiend, r: number, two = false, metal: N3[] = IRON): void {
  const m = toon({ color: 0xb4b4c8, metal, rim: 0.42, side: THREE.DoubleSide, line: 1.8, ink: [0.03, 0.02, 0.05] });
  for (const [s, b] of [[-1, 'L'], [1, 'R']] as const) {
    for (let k = 0; k < (two ? 2 : 1); k++)
      f.S.sheet(
        (u, v) => {
          const a = (u - 0.5) * 3.7;
          const x = 0.06 + k * 0.065 + v * 0.11;
          const q = r * (0.52 + 0.5 * Math.sin(Math.min(1, v * 1.25) * Math.PI * 0.5)) - k * 0.012;
          return V(s * x, 1.338 + Math.cos(a) * q, 0.004 + Math.sin(a) * q);
        },
        20,
        8,
        () => [[`${J}${b}_UpperArm`, 0.5 + k * 0.25], [`${J}${b}_Shoulder`, 0.5 - k * 0.25]],
        { mat: m, trim: 0, thick: 0.014 },
      );
    for (const [x, y, l] of [[0.02, r * 0.92, 0.13], [0.07, r * 0.86, 0.1]]) f.horn([[s * x, y, 0], [s * (x + l * 0.3), y + l * 0.55, 0.01], [s * (x + l * 0.42), y + l, 0.0]], 0.02, `${b}_UpperArm`, [0.3, 0.3, 0.4], [0.95, 0.95, 1], 0, 0);
  }
}

export function cuirass(f: Fiend, metal: N3[]): Patch {
  const m = toon({ color: 0xb4b4c8, metal, rim: 0.42, side: THREE.DoubleSide, line: 1.8, ink: [0.03, 0.02, 0.05] });
  const gold = toon({ metal: DARKGOLD, rim: 0.2, line: 1.2, side: THREE.DoubleSide, ink: [0.1, 0.03, 0.02] });
  void gold;
  const S = f.S;
  const bust = ['J_Sec_L_Bust1', 'J_Sec_L_Bust2', 'J_Sec_R_Bust1', 'J_Sec_R_Bust2'].map((n) => S.boneId(n));
  const c = S.cut(
    (p) => {
      const ax = Math.abs(p.x);
      const arm = Math.hypot(ax - 0.15, (p.y - 1.315) * 0.9) - 0.055;
      return Math.min(p.y - 1.06, 1.35 - p.y, arm);
    },
    26,
    (v) => v.p.y > 0.9 && v.p.y < 1.42 && Math.abs(v.p.x) < 0.2,
  );
  for (const v of c.v) {
    let q = 0;
    for (const b of bust) {
      q += v.w.get(b) ?? 0;
      v.w.delete(b);
    }
    const u = S.boneId(J + 'C_UpperChest');
    v.w.set(u, (v.w.get(u) ?? 0) + q);
  }
  S.plate(c, () => 0.03, 0.006, m);
  return c;
}

/** Plakada kor catlaklar: dallanan parlak cizgiler. Her tohum [x, y, yon (radyan), adim, kalinlik]. */
export function cracks(f: Fiend, c: Patch, seeds: number[][], glow: N3, seed = 23): void {
  const m = toon({ color: 0x2a0a06, emi: glow, rim: 0, line: 0, side: THREE.DoubleSide });
  let s = seed;
  const rnd = (): number => ((s = (s * 16807) % 2147483647) / 2147483647);
  const at = (x: number, y: number): { p: THREE.Vector3; n: THREE.Vector3; w: Map<number, number> } => {
    const p = ray(c.v, x, y);
    let b = c.v[0];
    let d = 1e9;
    for (const v of c.v) {
      const e = v.p.distanceToSquared(p);
      if (e < d) [d, b] = [e, v];
    }
    return { p: p.add(V(0, 0, 0.002)), n: V(0, 0, -1), w: new Map(b.w) };
  };
  const go = (x: number, y: number, a: number, n: number, r: number, deep: number): void => {
    const l = [at(x, y)];
    for (let i = 0; i < n; i++) {
      const b = a + (rnd() - 0.5) * 1.7;
      const q = 0.013 + rnd() * 0.02;
      x += Math.cos(b) * q;
      y += Math.sin(b) * q;
      if (Math.abs(x) > 0.105 || y < 1.075 || y > 1.33) break;
      l.push(at(x, y));
      if (deep > 0 && rnd() < 0.55) go(x, y, a + (rnd() < 0.5 ? -1 : 1) * (0.7 + rnd() * 0.6), 2 + Math.floor(rnd() * 3), r * 0.6, deep - 1);
    }
    for (let i = 0; i + 1 < l.length; i++) f.S.tube([l[i], l[i + 1]], r * (1 - (0.6 * i) / l.length), false, m);
  };
  for (const [x, y, a, n, r] of seeds) go(x, y, a, n, r, 2);
}

/** Cizgi yarikli migfer. `k` buyukluk. */
export function helm(f: Fiend, k: number, metal: N3[] = IRON): void {
  const g = new THREE.SphereGeometry(1, 40, 30);
  const p = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const fr = Math.max(0, -z);
    const dn = Math.max(0, -y);
    uv.setXY(i, 0.5 + x * 0.5, 0.5 + y * 0.5);
    p.setXYZ(i, x * 0.122 * k * (1 + 0.1 * dn), y * 0.15 * k + 0.085, (z * 0.135 - fr * dn * 0.02 - Math.exp(-(x * x) / 0.012) * fr * 0.02) * k);
  }
  g.computeVertexNormals();
  const mk = (glow: boolean): THREE.Texture => {
    const c = document.createElement('canvas');
    c.width = c.height = 1024;
    const x = c.getContext('2d')!;
    x.fillStyle = glow ? '#000' : '#fff';
    x.fillRect(0, 0, 1024, 1024);
    x.translate(512, 512);
    x.scale(2, 2);
    x.lineCap = x.lineJoin = 'round';
    if (!glow) {
      // Alt yari koyu, dovme izleri, cizikler
      const q = x.createLinearGradient(0, -200, 0, 200);
      q.addColorStop(0, '#ffffff');
      q.addColorStop(0.55, '#d6d4e4');
      q.addColorStop(1, '#8a86a0');
      x.fillStyle = q;
      x.fillRect(-256, -256, 512, 512);
      let s = 11;
      const r = (): number => ((s = (s * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < 46; i++) {
        x.strokeStyle = r() < 0.5 ? 'rgba(30,24,50,0.35)' : 'rgba(255,255,255,0.5)';
        x.lineWidth = 0.6 + r() * 1.6;
        const [a, d] = [(r() - 0.5) * 420, (r() - 0.5) * 400];
        x.beginPath();
        x.moveTo(a, d);
        x.lineTo(a + (r() - 0.3) * 60, d + (r() - 0.5) * 34);
        x.stroke();
      }
      // Alin ve burun kusagi: altin kenarli hac
      const band = (p: number[][], w: number): void => {
        for (const [c1, w1] of [['#1c1626', w + 7], ['#b98a4a', w + 3], ['#efeef8', w - 3]] as [string, number][]) {
          x.strokeStyle = c1;
          x.lineWidth = w1;
          path(x, p, false);
          x.stroke();
        }
      };
      both(x, () => band([[0, -74], [70, -88], [150, -84], [240, -60]], 17));
      band([[0, -240], [0, -70]], 19);
      band([[0, 40], [0, 210]], 15);
      both(x, () => {
        for (const [a, d] of [[34, -80], [74, -87], [114, -87], [154, -83], [194, -73], [0, -120], [0, -160], [0, -200], [0, 196]]) {
          x.fillStyle = '#241c30';
          x.beginPath();
          x.arc(a, d, 4.6, 0, 7);
          x.fill();
          x.fillStyle = '#fff2cf';
          x.beginPath();
          x.arc(a - 1, d - 1.2, 2.4, 0, 7);
          x.fill();
        }
        // Yanak plakasi
        x.strokeStyle = 'rgba(26,20,40,0.8)';
        x.lineWidth = 3.4;
        path(x, [[36, 52], [120, 40], [186, 66], [168, 160], [96, 206]], false);
        x.stroke();
      });
    }
    x.fillStyle = '#05030a';
    both(x, () => {
      path(x, [[2, 2], [56, -44], [172, -62], [184, -14], [96, 20], [20, 40]]);
      x.fill();
      if (!glow) {
        x.strokeStyle = '#1a1424';
        x.lineWidth = 5;
        x.stroke();
        for (let i = 0; i < 5; i++) {
          x.beginPath();
          x.roundRect(20 + i * 24, 84 - i * 3, 11, 88 - i * 13, 5);
          x.fill();
        }
      }
    });
    both(x, () => {
      x.shadowColor = '#ff4a08';
      x.shadowBlur = glow ? 60 : 44;
      x.fillStyle = '#ff7a1a';
      for (let i = 0; i < 2; i++) {
        path(x, [[40, 4], [70, -26], [150, -46], [128, -12], [78, 10]]);
        x.fill();
      }
      x.shadowBlur = 0;
      x.fillStyle = '#ffe98a';
      path(x, [[58, -2], [80, -20], [128, -34], [110, -13], [80, 2]]);
      x.fill();
      if (glow) {
        x.fillStyle = 'rgba(255,90,20,0.9)';
        for (let i = 0; i < 5; i++) x.fillRect(23.5 + i * 24, 90 - i * 3, 4, 74 - i * 13);
      }
    });
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = 8;
    return t;
  };
  f.add(g, toon({ color: 0xc4c4d6, map: mk(false), emiMap: mk(true), emi: [1.4, 1.4, 1.4], metal, rim: 0.42, line: 1.9, ink: [0.03, 0.02, 0.05] }), 'C_Head');
  for (const s of [-1, 1])
    f.horn(
      s > 0
        ? [[0.09 * k, 0.15 * k, 0], [0.19 * k, 0.19 * k, 0.01], [0.25 * k, 0.29 * k, -0.03], [0.22 * k, 0.4 * k, -0.08]]
        : [[-0.09 * k, 0.15 * k, 0], [-0.17 * k, 0.175 * k, 0.01], [-0.2 * k, 0.21 * k, 0]],
      0.038 * k,
      'C_Head',
      [0.3, 0.16, 0.12],
      s > 0 ? [1, 0.92, 0.78] : [0.7, 0.55, 0.45],
      10,
      0.16,
    );
}


/** Duz tabanli zirhli cizme: topuklu ayagi tamamen orter; sivri burun, bogum bogum plaka. */
export function boots(f: Fiend, m: THREE.ShaderMaterial, trim: THREE.ShaderMaterial, k = 1): void {
  for (const b of ['L_Foot', 'R_Foot']) {
    // Boydan boya kesitler: topuktan buruna genislik ve yukseklik
    const S: [number, number, number][] = [[0.085, 0.03, 0.06], [0.07, 0.046, 0.1], [0.03, 0.054, 0.135], [-0.02, 0.056, 0.13], [-0.075, 0.057, 0.096], [-0.13, 0.05, 0.07], [-0.18, 0.034, 0.05], [-0.225, 0.014, 0.034], [-0.245, 0.002, 0.024]];
    const at = (t: number): [number, number, number] => {
      const x = Math.min(S.length - 1.001, t * (S.length - 1));
      const i = Math.floor(x);
      const q = x - i;
      return [0, 1, 2].map((c) => S[i][c] + (S[i + 1][c] - S[i][c]) * q) as [number, number, number];
    };
    const N = 40;
    const M = 18;
    const P: number[] = [];
    const I: number[] = [];
    for (let i = 0; i <= N; i++) {
      // Bogumlar: her plaka bir oncekinin ustune biner
      const t = i / N;
      const step = t > 0.42 ? 0.0055 * (((t - 0.42) * 7.5) % 1) : 0;
      const [z, w, h] = at(t);
      for (let j = 0; j <= M; j++) {
        const u = -0.18 + (1.36 * j) / M;
        const c = Math.cos(u * Math.PI);
        const s = Math.sin(u * Math.PI);
        P.push(Math.sign(c) * Math.pow(Math.abs(c), 0.8) * (w + step) * k, -0.137 + Math.max(0, Math.pow(Math.max(0, s), 0.72) * (h + step)), z * k);
      }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
      const q = i * (M + 1) + j;
      I.push(q, q + 1, q + M + 1, q + 1, q + M + 2, q + M + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setIndex(I);
    g.computeVertexNormals();
    f.add(g, m, b);
    for (const t of [0.44, 0.7]) {
      const [z, w, h] = at(t);
      const l = Array.from({ length: 15 }, (_, j) => {
        const u = j / 14;
        const c = Math.cos(u * Math.PI);
        return V(Math.sign(c) * Math.pow(Math.abs(c), 0.8) * (w + 0.004) * k, -0.137 + Math.pow(Math.sin(u * Math.PI), 0.72) * (h + 0.004), z * k);
      });
      f.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(l), 30, 0.0048, 6), trim, b);
    }
    // Bilek
    const c = new THREE.CylinderGeometry(0.07 * k, 0.058 * k, 0.12, 20, 1, true);
    c.translate(0, 0.0, 0.022);
    f.add(c, m, b);
  }
}

/** Kurk yaka: enseyi ve omuzlari saran sik, kisa tutamlar. Onde gogus acik kalir (`gap` radyan). */
export function mantle(f: Fiend, base: N3, tip: N3, o: { w?: number; d?: number; y?: number; len?: number; rows?: number; gap?: number } = {}): void {
  const { w = 0.2, d = 0.125, y = 0.08, len = 0.09, rows = 5, gap = 0.62 } = o;
  let s = 41;
  const rnd = (): number => ((s = (s * 16807) % 2147483647) / 2147483647);
  const L: THREE.BufferGeometry[] = [];
  for (let r = 0; r < rows; r++) {
    const q = r / Math.max(1, rows - 1);
    const n = 26 + r * 7;
    for (let i = 0; i < n; i++) {
      const a = ((i + (r % 2) * 0.5 + rnd() * 0.35) / n) * Math.PI * 2;
      const off = Math.abs(((a + Math.PI) % (Math.PI * 2)) - 0);
      const fromFront = Math.min(Math.abs(a - Math.PI), off > Math.PI ? 9 : 9);
      if (fromFront < gap * (0.75 + 0.35 * q)) continue;
      const k = 0.42 + 0.58 * q;
      const [sx, cz] = [Math.sin(a), Math.cos(a)];
      const back = Math.max(0, cz);
      const front = Math.max(0, -cz);
      const x = sx * w * k;
      const z = cz * d * k + 0.014;
      // Ic sira diktir ve enseye yukselir, dis sira omuza yatar
      const h = y + 0.085 * (1 - q) + 0.05 * back * (1 - q) - 0.035 * q - 0.05 * front * q;
      const l = len * (0.75 + 0.55 * rnd()) * (0.85 + 0.35 * q);
      const up = (1 - q) * (0.55 + 0.6 * back) - q * 0.75;
      const j = (rnd() - 0.5) * 0.5;
      const [dx, dz] = [Math.sin(a + j), Math.cos(a + j)];
      L.push(
        hornGeo(
          [
            [x * 0.9, h - 0.012, z * 0.9],
            [x + dx * l * 0.36, h + l * (0.16 + 0.3 * up), z + dz * l * 0.32],
            [x + dx * l * 0.72, h + l * (0.1 + 0.62 * up), z + dz * l * 0.62],
            [x + dx * l * 0.98, h + l * (-0.1 + 0.9 * up), z + dz * l * 0.84],
          ],
          0.0165 + 0.008 * rnd(),
          base,
          tip,
          0,
          0,
          7,
          5,
        ),
      );
    }
  }
  const m = toon({ vcol: true, s1: [0.6, 0.5, 0.62], s2: [0.34, 0.26, 0.4], t1: 0.56, t2: 0.34, rim: 0.7, line: 1.1, side: THREE.DoubleSide, ink: [0.03, 0.01, 0.03] });
  f.add(mergeGeometries(L)!, m, 'C_UpperChest');
}
