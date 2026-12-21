import Phaser from 'phaser';

export type G = Phaser.GameObjects.Graphics;

export function newGraphics(scene: Phaser.Scene): G {
  return scene.make.graphics({ x: 0, y: 0 }, false) as G;
}

/** Çizimi dokuya çevirir ve Graphics'i yok eder. */
export function bake(g: G, key: string, w: number, h: number): void {
  g.generateTexture(key, w, h);
  g.destroy();
}

/** Düz sayı dizisi (x0,y0,x1,y1,...) ile dolu çokgen. */
export function poly(g: G, pts: number[], color: number, alpha = 1): void {
  g.fillStyle(color, alpha);
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
  g.fillPath();
}

/** İkinci derece Bezier noktaları (başlangıç noktası dahil değil). */
export function quad(
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  n = 8,
): number[] {
  const out: number[] = [];
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push(u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1);
  }
  return out;
}

/** (ox,oy) kadar kaydırılmış noktalar. */
export function shift(pts: number[], ox: number, oy: number): number[] {
  const out = new Array<number>(pts.length);
  for (let i = 0; i < pts.length; i += 2) {
    out[i] = pts[i] + ox;
    out[i + 1] = pts[i + 1] + oy;
  }
  return out;
}

/** Yere düşen yumuşak gölge. */
export function groundShadow(g: G, cx: number, cy: number, rx: number, ry: number): void {
  g.fillStyle(0x000000, 0.35);
  g.fillEllipse(cx, cy, rx * 2, ry * 2);
}

/** Eş merkezli saydam dairelerle sahte parıltı. */
export function glowDisc(
  g: G,
  cx: number,
  cy: number,
  r: number,
  color: number,
  peak = 0.35,
  steps = 8,
): void {
  for (let i = steps; i >= 1; i--) {
    g.fillStyle(color, (peak * (steps - i + 1)) / steps / 2);
    g.fillCircle(cx, cy, (r * i) / steps);
  }
}
