/**
 * Elde tutulan silahlar: kodla kurulan küçük ağlar, dosya inmez. Silah uzayı [L, E, T] (metre): L namlu boyunca
 * ileri, E ağzın baktığı yan, T kalınlık. Başlangıç noktası sağ yumruğun kabzadaki yeri; sol el 0,1 m geride tutar.
 * Eşya kuşanılmamışsa şövalye modeldeki kılıcını (Ula) tutar.
 */
export const ARMS = ['moon', 'fang', 'storm', 'petal', 'reap', 'maul'] as const;
export type ArmId = (typeof ARMS)[number];
export const isArm = (s: string | undefined): s is ArmId => ARMS.includes(s as ArmId);
/** Kuşanılan eşyanın eldeki silahı; null Ula */
export const armOf = (it: { id: string } | null | undefined): ArmId | null =>
  it && isArm(it.id) ? it.id : null;

/** Nadirliği olmayan silahın kendi ışığı; Ula'nınki camgöbeği */
export const ARM_LIGHT: Record<ArmId, number> = {
  moon: 0x59e6ff,
  fang: 0xff5a4a,
  storm: 0xb98aff,
  petal: 0xff7fb4,
  reap: 0x58f0a0,
  maul: 0xffa640,
};

type P3 = [l: number, e: number, t: number];
/** Malzeme (Model.ts'teki numarasıyla) ve rengi */
type Paint = readonly [kind: number, r: number, g: number, b: number];
const dye = (kind: number, hex: number): Paint => [
  kind,
  ((hex >> 16) & 255) / 255,
  ((hex >> 8) & 255) / 255,
  (hex & 255) / 255,
];
const GOLD = dye(4, 0xffffff);
const gem = (hex: number): Paint => dye(5, hex);
/** Boyalı ya da doğal yüzey: tahta, deri, kemik */
const coat = (hex: number): Paint => dye(9, hex);
const steel = (hex: number): Paint => dye(10, hex);
/** Işıyan ağız ve rün: silahın ışığında */
const lit = (id: ArmId): Paint => dye(11, ARM_LIGHT[id]);

type V = readonly [number, number, number];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V): V => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const mean = (l: readonly V[]): V => {
  const s = [0, 0, 0];
  for (const p of l) for (let k = 0; k < 3; k++) s[k] += p[k] / l.length;
  return [s[0], s[1], s[2]];
};
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const { sin, cos, PI, min, max, abs, pow } = Math;

/** Modelin T duruşunda kabzanın ekseni: silah sağ el kemiğiyle birlikte döner */
export const ARM_AXIS = [0.62, 1.309] as const;
const [HX, HY] = ARM_AXIS;
const rest = (p: P3): V => [HX + p[1], HY + p[2], -p[0]];

/** Köşe başına sayı: yer, düz normal, yumuşak normal (çizgi için), renk ve malzeme */
export const ARM_FLOATS = 13;

class Forge {
  private readonly tris: { p: V[]; n: V[]; c: Paint }[] = [];

  /** Çokgen; `inside` parçanın içindeki nokta: yüz dışa bakar. */
  private face(poly: V[], inside: V, c: Paint, round: V[] | null): void {
    let n: V = [0, 0, 0];
    for (let i = 1; i + 1 < poly.length; i++) {
      const q = cross(sub(poly[i], poly[0]), sub(poly[i + 1], poly[0]));
      n = [n[0] + q[0], n[1] + q[1], n[2] + q[2]];
    }
    if (Math.hypot(...n) < 1e-9) return;
    n = unit(n);
    if (dot(n, sub(mean(poly), inside)) < 0) {
      n = [-n[0], -n[1], -n[2]];
      poly = [...poly].reverse();
      round = round && [...round].reverse();
    }
    for (let i = 1; i + 1 < poly.length; i++)
      this.tris.push({
        p: [poly[0], poly[i], poly[i + 1]],
        n: round ? [round[0], round[i], round[i + 1]] : [n, n, n],
        c,
      });
  }

  /** Halkaları yüzeyle bağlar, uçları kapatır. Boya şerit başına ayrı olabilir. `round`: yüzey yuvarlak görünür. */
  loft(rings: P3[][], paint: Paint | readonly Paint[], round = false, cap?: Paint): this {
    const R = rings.map((r) => r.map(rest));
    const mid = R.map(mean);
    const at = (j: number): Paint =>
      Array.isArray(paint[0]) ? (paint as readonly Paint[])[j % paint.length] : (paint as Paint);
    const k = R[0].length;
    for (let i = 0; i + 1 < R.length; i++)
      for (let j = 0; j < k; j++) {
        const n = (j + 1) % k;
        const q = [R[i][j], R[i][n], R[i + 1][n], R[i + 1][j]];
        const m = [mid[i], mid[i], mid[i + 1], mid[i + 1]];
        this.face(q, mean([mid[i], mid[i + 1]]), at(j), round ? q.map((p, g) => unit(sub(p, m[g]))) : null);
      }
    this.face(R[0], mid[1], cap ?? at(0), null);
    this.face(R[R.length - 1], mid[R.length - 2], cap ?? at(0), null);
    return this;
  }

  /** Yol boyunca yuvarlak çubuk; `r` yolun başından sonuna yarıçap. */
  rod(path: P3[], r: (k: number) => number, paint: Paint, n = 10): this {
    const rings = path.map((p, i) => {
      const a = path[max(0, i - 1)];
      const b = path[min(path.length - 1, i + 1)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [ul, ue] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
      const R = max(0.0006, r(i / (path.length - 1)));
      return Array.from({ length: n }, (_, j): P3 => {
        const q = (j / n) * PI * 2;
        return [p[0] + ul * cos(q) * R, p[1] + ue * cos(q) * R, p[2] + sin(q) * R];
      });
    });
    return this.loft(rings, paint, true);
  }

  /** Sapın çevresinde bilezik */
  band(l: number, w: number, r: number, paint: Paint, e = 0): this {
    const path: P3[] = [
      [l - w / 2, e, 0],
      [l - w / 2 + 0.002, e, 0],
      [l + w / 2 - 0.002, e, 0],
      [l + w / 2, e, 0],
    ];
    return this.rod(path, (k) => (k === 0 || k === 1 ? r * 0.8 : r), paint, 12);
  }

  /** Kesme taş */
  jewel(p: P3, r: number, paint: Paint, long = 1.3): this {
    const ring = (h: number, k: number): P3[] =>
      Array.from({ length: 6 }, (_, j): P3 => {
        const q = (j / 6) * PI * 2;
        return [p[0] + r * h * long, p[1] + cos(q) * r * k, p[2] + sin(q) * r * k];
      });
    return this.loft([ring(-1, 0.05), ring(-0.35, 0.95), ring(0.35, 0.95), ring(1, 0.05)], paint);
  }

  /**
   * Namlu: ağız ve sırt çizgileri arasında, ortası kabarık. Ağız boyunca ışık (`glow`) uzanır.
   */
  blade(
    n: number,
    edge: (k: number) => readonly [number, number],
    back: (k: number) => readonly [number, number],
    th: number,
    metal: readonly [Paint, Paint],
    glow: Paint,
    rim = 0.24,
  ): this {
    const rings: P3[][] = [];
    for (let i = 0; i <= n; i++) {
      const [a, b] = [edge(i / n), back(i / n)];
      const w = min(1, Math.hypot(a[0] - b[0], a[1] - b[1]) / 0.05);
      const at = (k: number, t: number): P3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), t * th * w];
      rings.push([at(0, 0), at(rim, 0.5), at(0.7, 1), at(1, 0.4), at(1, -0.4), at(0.7, -1), at(rim, -0.5)]);
    }
    const [m, d] = metal;
    return this.loft(rings, [glow, m, d, d, d, m, glow], false, d);
  }

  /** Köşe tamponu: `ARM_FLOATS` sayı/köşe */
  done(): Float32Array {
    const key = (p: V): string => p.map((x) => Math.round(x * 4000)).join();
    const sum = new Map<string, number[]>();
    for (const t of this.tris) {
      const f = cross(sub(t.p[1], t.p[0]), sub(t.p[2], t.p[0]));
      const n = unit(f);
      for (const p of t.p) {
        const s = sum.get(key(p)) ?? [0, 0, 0];
        for (let k = 0; k < 3; k++) s[k] += n[k];
        sum.set(key(p), s);
      }
    }
    const out = new Float32Array(this.tris.length * 3 * ARM_FLOATS);
    let o = 0;
    for (const t of this.tris)
      for (let i = 0; i < 3; i++) {
        const s = sum.get(key(t.p[i]))!;
        out.set([...t.p[i], ...t.n[i], ...unit([s[0], s[1], s[2]]), t.c[1], t.c[2], t.c[3], t.c[0] / 255], o);
        o += ARM_FLOATS;
      }
    return out;
  }
}

const line = (a: number, b: number, n: number, e: (l: number) => number = () => 0): P3[] =>
  Array.from({ length: n + 1 }, (_, i): P3 => {
    const l = mix(a, b, i / n);
    return [l, e(l), 0];
  });
const bezier = (
  a: readonly [number, number],
  c: readonly [number, number],
  b: readonly [number, number],
  k: number,
): [number, number] => {
  const q = 1 - k;
  return [q * q * a[0] + 2 * q * k * c[0] + k * k * b[0], q * q * a[1] + 2 * q * k * c[1] + k * k * b[1]];
};

const BLUE = steel(0xf2f6ff);
const BLUE2 = steel(0xc3cdf0);

/** Kabza: sarılı deri ve altın bilezikler */
function grip(f: Forge, leather: number, wrap: number, from = -0.175, to = 0.1): void {
  f.rod(line(from, to, 3), () => 0.0168, coat(leather));
  for (let l = from + 0.025; l < to - 0.01; l += 0.04) f.band(l, 0.017, 0.0192, coat(wrap));
}

const BUILD: Record<ArmId, (f: Forge) => void> = {
  /** Ay Kılıcı: hilal gibi kıvrık geniş pala */
  moon(f) {
    const bend = (k: number): number => -0.3 * pow(k, 2.1);
    f.blade(
      22,
      (k) => [0.13 + 1.06 * k, bend(k) + 0.062 * (1 - 0.1 * k) - 0.115 * pow(max(0, (k - 0.72) / 0.28), 1.6)],
      (k) => [0.13 + 1.06 * k, bend(k) - 0.052],
      0.014,
      [BLUE, BLUE2],
      lit('moon'),
    );
    for (const s of [-1, 1])
      f.rod(
        [0, 0.25, 0.5, 0.75, 1].map((k): P3 => [
          ...bezier([0.1, 0], [0.06, s * 0.13], [0.23, s * 0.18], k),
          0,
        ]),
        (k) => 0.024 * (1 - 0.9 * k),
        GOLD,
        8,
      );
    f.band(0.108, 0.05, 0.032, GOLD);
    for (const t of [-1, 1]) f.jewel([0.108, 0, t * 0.03], 0.018, gem(0x59e6ff));
    grip(f, 0x2c4a9a, 0xe7c06a);
    f.jewel([-0.198, 0, 0], 0.024, gem(0x59e6ff));
  },
  /** Kurt Dişi: testere ağızlı kemik */
  fang(f) {
    const bend = (k: number): number => -0.13 * k * k;
    const teeth = (k: number): number => (k > 0.12 && k < 0.86 ? 0.038 * (1 - ((k * 9) % 1)) : 0);
    f.blade(
      54,
      (k) => [0.13 + 1.02 * k, bend(k) + 0.058 + teeth(k) - 0.115 * pow(max(0, (k - 0.8) / 0.2), 1.5)],
      (k) => [0.13 + 1.02 * k, bend(k) - 0.062 - 0.012 * sin(k * PI)],
      0.017,
      [coat(0xf3e7cd), coat(0xd9c4a4)],
      coat(0xfffaf0),
      0.3,
    );
    for (const s of [-1, 1])
      f.rod(
        [0, 0.33, 0.66, 1].map((k): P3 => [...bezier([0.1, 0], [0.09, s * 0.15], [0.27, s * 0.15], k), 0]),
        (k) => 0.028 * (1 - 0.95 * k),
        coat(0xf3e7cd),
        8,
      );
    f.band(0.11, 0.06, 0.036, coat(0x4a3040));
    for (const t of [-1, 1]) f.jewel([0.112, 0, t * 0.036], 0.018, lit('fang'));
    grip(f, 0x6b3a24, 0xb98556);
    f.rod(line(-0.17, -0.25, 3), (k) => 0.022 * (1 - k), coat(0xf3e7cd), 8);
  },
  /** Fırtına Palası: ucu çatallı geniş pala, yüzünde şimşek */
  storm(f) {
    const metal = [steel(0xdfe6ff), steel(0xa9b6ea)] as const;
    f.blade(
      10,
      (k) => [0.13 + 0.72 * k, 0.062 + 0.05 * k],
      (k) => [0.13 + 0.72 * k, -0.055 - 0.05 * k * k],
      0.015,
      metal,
      lit('storm'),
      0.16,
    );
    f.blade(
      8,
      (k) => [mix(0.85, 1.24, k), mix(0.01, -0.15, k)],
      (k) => [mix(0.85, 1.24, k), mix(-0.105, -0.15, k)],
      0.015,
      metal,
      lit('storm'),
    );
    f.blade(
      8,
      (k) => [mix(0.85, 1.08, k), mix(0.112, 0.17, k)],
      (k) => [mix(0.85, 1.08, k), mix(0.02, 0.17, k)],
      0.015,
      metal,
      lit('storm'),
    );
    const bolt: [number, number][] = [
      [0.2, 0.012],
      [0.4, -0.03],
      [0.42, 0.016],
      [0.62, -0.028],
      [0.64, 0.014],
      [0.84, -0.03],
    ];
    for (const t of [-1, 1])
      f.loft(
        bolt.map(([l, e], i): P3[] => {
          const w = i === 0 || i === bolt.length - 1 ? 0.004 : 0.017;
          return [
            [l, e - w, t * 0.011],
            [l, e + w, t * 0.011],
            [l, e + w, t * 0.0185],
            [l, e - w, t * 0.0185],
          ];
        }),
        lit('storm'),
      );
    for (const s of [-1, 1])
      f.loft(
        [
          [0, 0.034, 0.02],
          [0.11, 0.026, 0.016],
          [0.19, 0.0015, 0.004],
        ].map(([e, h, t]): P3[] => {
          const l = 0.1 + e * 0.4;
          return [
            [l - h, s * e, 0],
            [l, s * e, t],
            [l + h, s * e, 0],
            [l, s * e, -t],
          ];
        }),
        GOLD,
      );
    for (const t of [-1, 1]) f.jewel([0.1, 0, t * 0.024], 0.02, lit('storm'));
    grip(f, 0x2b2342, 0x8f7fd0);
    f.jewel([-0.198, 0, 0], 0.024, lit('storm'));
  },
  /** Kiraz Katanası: ince, uzun, çiçek balçaklı */
  petal(f) {
    const bend = (k: number): number => -0.12 * k * k;
    f.blade(
      24,
      (k) => [0.125 + 1.13 * k, bend(k) + 0.033 - 0.066 * pow(max(0, (k - 0.91) / 0.09), 1.4)],
      (k) => [0.125 + 1.13 * k, bend(k) - 0.034],
      0.0125,
      [BLUE, BLUE2],
      lit('petal'),
      0.34,
    );
    f.loft(
      [0.112, 0.16].map((l): P3[] => [
        [l, 0.039, 0],
        [l, 0, 0.018],
        [l, -0.04, 0],
        [l, 0, -0.018],
      ]),
      GOLD,
    );
    // Beş yapraklı balçak
    const flower = (l: number, k: number): P3[] =>
      Array.from({ length: 30 }, (_, j): P3 => {
        const q = (j / 30) * PI * 2;
        const r = (0.05 + 0.02 * pow(abs(cos(q * 2.5)), 0.7)) * k;
        return [l, cos(q) * r, sin(q) * r];
      });
    f.loft([flower(0.084, 0.86), flower(0.09, 1), flower(0.106, 1), flower(0.112, 0.86)], GOLD);
    for (const l of [0.0815, 0.1145]) f.band(l, 0.006, 0.026, lit('petal'));
    grip(f, 0x3c1230, 0xffd3e2, -0.2, 0.082);
    f.band(-0.206, 0.022, 0.021, GOLD);
    f.jewel([-0.226, 0, 0], 0.014, lit('petal'), 0.8);
  },
  /** Ruh Tırpanı: uzun sap, geniş orak */
  reap(f) {
    const bow = (l: number): number => -0.045 * pow(max(0, l - 0.15) / 0.85, 2);
    f.rod(line(-0.5, 1.02, 12, bow), (k) => 0.0165 + 0.004 * k, coat(0x352a52));
    f.rod(line(-0.5, -0.62, 3), (k) => 0.026 * (1 - k), steel(0xc3cdf0), 6);
    for (const l of [-0.49, -0.22, 0.17, 0.52]) f.band(l, 0.03, 0.026, GOLD, bow(l));
    for (let l = -0.17; l < 0.12; l += 0.045) f.band(l, 0.02, 0.0205, coat(0x6fae98), bow(l));
    f.blade(
      26,
      (k) => bezier([0.92, -0.06], [0.97, 0.42], [0.58, 0.9], k),
      (k) => bezier([1.08, -0.16], [1.27, 0.46], [0.58, 0.9], k),
      0.0175,
      [steel(0xcfd6f4), steel(0x8f97c8)],
      lit('reap'),
      0.2,
    );
    // Arkadaki mahmuz
    f.blade(
      6,
      (k) => [mix(0.93, 1.16, k), mix(-0.08, -0.34, k)],
      (k) => [mix(1.07, 1.16, k), mix(-0.12, -0.34, k)],
      0.016,
      [steel(0xcfd6f4), steel(0x8f97c8)],
      steel(0x8f97c8),
    );
    f.band(0.985, 0.15, 0.036, GOLD, bow(0.98));
    for (const t of [-1, 1]) f.jewel([0.99, bow(0.98), t * 0.04], 0.026, lit('reap'));
  },
  /** Dağ Çekici: iki yüzü kor gibi ışıyan taş baş */
  maul(f) {
    f.rod(line(-0.25, 0.86, 6), () => 0.0205, coat(0x4a3428));
    for (let l = -0.19; l < 0.1; l += 0.045) f.band(l, 0.022, 0.0245, coat(0x8f3f2c));
    for (const l of [-0.24, 0.13, 0.42, 0.76]) f.band(l, 0.036, 0.031, GOLD);
    f.jewel([-0.275, 0, 0], 0.026, lit('maul'));
    const C = 0.94;
    /** Sekizgen kesit: L ve T yarı boyları */
    const oct = (e: number, k: number, hl = 0.155, ht = 0.13, c = 0.055): P3[] =>
      (
        [
          [hl, ht - c],
          [hl - c, ht],
          [-hl + c, ht],
          [-hl, ht - c],
          [-hl, -ht + c],
          [-hl + c, -ht],
          [hl - c, -ht],
          [hl, -ht + c],
        ] as const
      ).map(([l, t]): P3 => [C + l * k, e, t * k]);
    const stone = steel(0xb4aecb);
    const deep = steel(0x7d7699);
    f.loft([oct(-0.27, 0.8), oct(-0.225, 1), oct(-0.09, 1), oct(-0.07, 0.88)], stone, false, lit('maul'));
    f.loft([oct(-0.07, 0.86), oct(0.07, 0.86)], deep);
    f.loft([oct(0.07, 0.88), oct(0.09, 1), oct(0.225, 1), oct(0.27, 0.8)], stone, false, lit('maul'));
    for (const e of [-0.158, 0.158]) f.loft([oct(e - 0.02, 1.07), oct(e + 0.02, 1.07)], GOLD);
    for (const t of [-1, 1])
      f.loft(
        [0.108, 0.126].map((h): P3[] => [
          [C - 0.085, 0, t * h],
          [C, 0.05, t * h],
          [C + 0.085, 0, t * h],
          [C, -0.05, t * h],
        ]),
        lit('maul'),
      );
    f.loft(
      [
        [C + 0.12, 0.06],
        [C + 0.27, 0.002],
      ].map(([l, r]): P3[] => [
        [l, r, 0],
        [l, 0, r],
        [l, -r, 0],
        [l, 0, -r],
      ]),
      GOLD,
    );
  },
};

const made = new Map<ArmId, Float32Array>();
export function armMesh(id: ArmId): Float32Array {
  let m = made.get(id);
  if (!m) {
    const f = new Forge();
    BUILD[id](f);
    made.set(id, (m = f.done()));
  }
  return m;
}

/** Silahın tutuluşu */
export type Hold = 'sword' | 'scythe' | 'hammer';
export const holdOf = (id: ArmId | null): Hold =>
  id === 'reap' ? 'scythe' : id === 'maul' ? 'hammer' : 'sword';

/** İki boyutlu şövalye için (WebGL2 yok): silah yandan boyanır; sağa uzanır, (0,0) tutan el. `px` metre başına. */
export function paintArm(ctx: CanvasRenderingContext2D, id: ArmId, px: number): void {
  const m = armMesh(id);
  const F = ARM_FLOATS;
  const faces: { z: number; p: number[]; c: string }[] = [];
  for (let i = 0; i < m.length; i += F * 3) {
    const at = (k: number, j: number): number => m[i + k * F + j];
    const n: V = [at(0, 3), at(0, 4), at(0, 5)];
    // Üstten bakış: yalnız yukarı bakan yüzler
    if (n[1] < 0.02) continue;
    const kind = Math.round(at(0, 12) * 255);
    const l = kind === 5 || kind === 11 ? 1 : 0.55 + 0.45 * max(0, dot(n, [-0.35, 0.86, 0.36]));
    const base = kind === 4 ? [1, 0.8, 0.38] : [at(0, 9), at(0, 10), at(0, 11)];
    faces.push({
      z: at(0, 1) + at(1, 1) + at(2, 1),
      p: [0, 1, 2].flatMap((k) => [-at(k, 2) * px, (at(k, 0) - HX) * px]),
      c: `rgb(${base.map((x) => Math.round(min(1, x * l) * 255)).join()})`,
    });
  }
  faces.sort((a, b) => a.z - b.z);
  const path = (p: number[]): void => {
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    ctx.lineTo(p[2], p[3]);
    ctx.lineTo(p[4], p[5]);
    ctx.closePath();
  };
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#0d0b1c';
  ctx.lineWidth = 3.4;
  for (const f of faces) {
    path(f.p);
    ctx.stroke();
  }
  ctx.lineWidth = 0.6;
  for (const f of faces) {
    path(f.p);
    ctx.fillStyle = ctx.strokeStyle = f.c;
    ctx.fill();
    ctx.stroke();
  }
}
