import { line, oval, TAU, type Ctx, type Pt } from './pen';

/** Gotik arena parçaları. Hepsi dünya biriminde çizilir (doku 2 kat büyük üretilir). */

export type Rnd = () => number;
export function seeded(seed: number): Rnd {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Basit rün işaretleri: 0..1 karede çizgiler. */
const RUNES: Pt[][][] = [
  [
    [
      [0.3, 1],
      [0.3, 0],
      [0.8, 0.3],
      [0.3, 0.6],
    ],
  ],
  [
    [
      [0.2, 1],
      [0.5, 0],
      [0.8, 1],
    ],
    [
      [0.35, 0.6],
      [0.65, 0.6],
    ],
  ],
  [
    [
      [0.5, 1],
      [0.5, 0],
    ],
    [
      [0.15, 0.35],
      [0.5, 0.05],
      [0.85, 0.35],
    ],
  ],
  [
    [
      [0.25, 0],
      [0.25, 1],
    ],
    [
      [0.75, 0],
      [0.75, 1],
    ],
    [
      [0.25, 0.3],
      [0.75, 0.7],
    ],
  ],
  [
    [
      [0.3, 0],
      [0.7, 0.35],
      [0.3, 0.65],
      [0.7, 1],
    ],
  ],
  [
    [
      [0.5, 0],
      [0.85, 0.5],
      [0.5, 1],
      [0.15, 0.5],
      [0.5, 0],
    ],
  ],
  [
    [
      [0.25, 1],
      [0.25, 0],
      [0.75, 0.35],
    ],
    [
      [0.25, 0.35],
      [0.75, 0.7],
    ],
  ],
  [
    [
      [0.2, 0],
      [0.8, 1],
    ],
    [
      [0.8, 0],
      [0.2, 1],
    ],
  ],
];

export function rune(ctx: Ctx, i: number, x: number, y: number, s: number, w: number, color: string): void {
  for (const l of RUNES[i % RUNES.length])
    line(
      ctx,
      l.map(([a, b]) => [x + (a - 0.5) * s * 0.7, y + (b - 0.5) * s] as Pt),
      w,
      color,
    );
}

/** Dikişsiz döşeme: 512 birim. Düzensiz levhalar, çatlaklar, tek tük oyulmuş rün. */
/** Ortadaki kadim rün çemberi. `R` dış yarıçap. */
export const SIGIL_R = 176;
export function sigil(ctx: Ctx, bright: boolean): void {
  const R = SIGIL_R;
  const c = bright ? '#8ef4ff' : '#1d4a63';
  const w = bright ? 1.7 : 3.4;
  ctx.save();
  if (bright) {
    ctx.shadowColor = '#14c4ff';
    ctx.shadowBlur = 13;
  }
  const circle = (r: number, lw: number): void => {
    ctx.strokeStyle = c;
    ctx.lineWidth = lw;
    ctx.stroke(oval(0, 0, r));
  };
  circle(R, w * 1.5);
  circle(R - 8, w * 0.7);
  circle(R - 40, w);
  circle(R - 46, w * 0.6);
  circle(62, w);
  circle(26, w * 1.2);
  // Sekiz kollu yıldız: iki kare
  for (const o of [0, Math.PI / 4]) {
    const p: Pt[] = [];
    for (let i = 0; i <= 4; i++)
      p.push([Math.cos(o + (i * TAU) / 4) * (R - 46), Math.sin(o + (i * TAU) / 4) * (R - 46)]);
    line(ctx, p, w, c);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8 + TAU / 16;
    line(
      ctx,
      [
        [Math.cos(a) * 26, Math.sin(a) * 26],
        [Math.cos(a) * 62, Math.sin(a) * 62],
      ],
      w * 0.8,
      c,
    );
  }
  for (let i = 0; i < 20; i++) {
    const a = (i * TAU) / 20;
    ctx.save();
    ctx.rotate(a);
    ctx.translate(0, -(R - 24));
    rune(ctx, (i * 5 + 3) % 8, 0, 0, 19, w * 1.05, c);
    ctx.restore();
  }
  // Ortada göz biçimli mühür
  line(
    ctx,
    [
      [-17, 0],
      [0, -11],
      [17, 0],
      [0, 11],
      [-17, 0],
    ],
    w * 1.2,
    c,
  );
  circle(5, w * 1.3);
  ctx.restore();
}
