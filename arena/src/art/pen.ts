/** Temiz hatlı çizim araçları: düzgün eğriler, tek dış çizgi, iki tonlu (cel) gölge. */
export type Ctx = CanvasRenderingContext2D;
export type Pt = readonly [number, number];

export const TAU = Math.PI * 2;
export const INK = '#070912';

/** Noktalardan geçen kapalı, yumuşak eğri (Catmull-Rom). `k` 0 = köşeli, 1 = yuvarlak. */
export function blob(pts: readonly Pt[], k = 1): Path2D {
  const p = new Path2D();
  const n = pts.length;
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < n; i++) {
    const a = pts[(i + n - 1) % n];
    const b = pts[i];
    const c = pts[(i + 1) % n];
    const d = pts[(i + 2) % n];
    const s = k / 6;
    p.bezierCurveTo(
      b[0] + (c[0] - a[0]) * s,
      b[1] + (c[1] - a[1]) * s,
      c[0] - (d[0] - b[0]) * s,
      c[1] - (d[1] - b[1]) * s,
      c[0],
      c[1],
    );
  }
  p.closePath();
  return p;
}

/** Köşeli çokgen. */
export function poly(pts: readonly Pt[]): Path2D {
  const p = new Path2D();
  pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  return p;
}

export function oval(x: number, y: number, rx: number, ry = rx, rot = 0): Path2D {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, rot, 0, TAU);
  return p;
}

/** İki ucu farklı kalınlıkta uzuv (kapsül). */
export function limb(x1: number, y1: number, x2: number, y2: number, w1: number, w2: number): Path2D {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const p = new Path2D();
  p.arc(x1, y1, w1, a + Math.PI / 2, a - Math.PI / 2);
  p.arc(x2, y2, w2, a - Math.PI / 2, a + Math.PI / 2);
  p.closePath();
  return p;
}

/** Bir parça: yol + ana renk + gölge rengi (+ ışık rengi). */
export interface Part {
  path: Path2D;
  base: string;
  shade?: string;
  light?: string;
  /** Işığın geldiği yön: ana renk bu kadar kayar, kalan kenar gölgede kalır */
  off?: Pt;
}

/** Parçaları tek siluet gibi çizer: önce hepsinin dış çizgisi, sonra dolguları. */
export function draw(ctx: Ctx, parts: readonly Part[], line = 2.4, ink = INK): void {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (line > 0) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = line * 2;
    for (const p of parts) ctx.stroke(p.path);
  }
  for (const p of parts) {
    const [dx, dy] = p.off ?? [-1.6, -2];
    ctx.save();
    if (line > 0) {
      // Parçalar arasında ince iç çizgi
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.min(1.5, line * 0.7);
      ctx.stroke(p.path);
    }
    ctx.fillStyle = p.shade ?? p.base;
    ctx.fill(p.path);
    if (p.shade || p.light) {
      ctx.clip(p.path);
      ctx.translate(dx, dy);
      ctx.fillStyle = p.base;
      ctx.fill(p.path);
      if (p.light) {
        ctx.translate(dx * 1.4, dy * 1.4);
        ctx.fillStyle = p.light;
        ctx.fill(p.path);
      }
    }
    ctx.restore();
  }
}

export function line(ctx: Ctx, pts: readonly Pt[], w: number, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}

/** Parlayan dolgu (göz, mücevher, rün). */
export function glow(ctx: Ctx, path: Path2D, fill: string, halo: string, blur: number): void {
  ctx.save();
  ctx.shadowColor = halo;
  ctx.shadowBlur = blur;
  ctx.fillStyle = fill;
  ctx.fill(path);
  ctx.fill(path);
  ctx.restore();
}
