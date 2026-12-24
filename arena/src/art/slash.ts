import type Phaser from 'phaser';

/**
 * Ula'nın neon izi. Piksel değil, yumuşak çizilir: ışık gibi parlasın.
 * Kılıcın dibinde kalın başlar, S-eğrisiyle kuyruğa doğru sıfıra iner. Kare, kuyruğun uzunluğuna göre seçilir;
 * baş kısmı 0 radyana (sağa) bakar, kuyruk geride (negatif açıda) kalır.
 */
export const SLASH_KEY = 'slash';
/** Kare boyu ve hilalin dış yarıçapı (piksel) */
const SIZE = 256;
export const SLASH_R = 112;
/** Karelerin kuyruk uzunluğu (derece) */
export const SLASH_LEN = [26, 58, 96, 140, 215, 320] as const;
export const slashFrame = (i: number): string => `s${i}`;
export const WAVE_FRAME = 'wave';

const smooth = (k: number): number => k * k * (3 - 2 * k);

/** Dıştan içe: kalınlığın payı, renk. */
const LAYERS: [number, string][] = [
  [1, 'rgba(18,84,214,0.5)'],
  [0.8, 'rgba(24,160,255,0.62)'],
  [0.56, 'rgba(70,226,255,0.85)'],
  [0.32, 'rgba(190,250,255,0.95)'],
  [0.15, '#ffffff'],
];

/** Kuyruğa doğru incelen hilalin dış hattı; `share`: kalınlığın ne kadarı dolu. */
function crescent(ctx: CanvasRenderingContext2D, len: number, share: number): void {
  const n = Math.max(12, Math.ceil(len * 26));
  // Kısa kuyrukta iz daha ince: savuruş başlarken birden kocaman belirmesin
  const W = SLASH_R * 0.56 * Math.min(1, 0.45 + len / 2.4);
  const thick = (u: number): number => W * (1 - smooth(u)) * Math.min(1, 0.35 + u * 14) * share;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = (-len * i) / n;
    ctx.lineTo(Math.cos(a) * SLASH_R, Math.sin(a) * SLASH_R);
  }
  for (let i = n; i >= 0; i--) {
    const a = (-len * i) / n;
    const r = SLASH_R - thick(i / n);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
}

export function paintSlash(ctx: CanvasRenderingContext2D, cx: number, cy: number, deg: number): void {
  const len = (deg * Math.PI) / 180;
  ctx.save();
  ctx.translate(cx, cy);
  // Dış parıltı
  ctx.shadowColor = 'rgba(40,200,255,0.9)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = 'rgba(30,150,255,0.35)';
  crescent(ctx, len, 0.9);
  ctx.fill();
  ctx.shadowBlur = 0;
  for (const [share, color] of LAYERS) {
    ctx.fillStyle = color;
    crescent(ctx, len, share);
    ctx.fill();
  }
  // Hız çizgileri
  ctx.lineCap = 'round';
  for (const [r, from, to, w, c] of [
    [0.86, 0.06, 0.62, 2, 'rgba(255,255,255,0.75)'],
    [0.72, 0.04, 0.42, 1.6, 'rgba(170,245,255,0.7)'],
    [0.6, 0.03, 0.26, 1.2, 'rgba(120,225,255,0.6)'],
  ] as [number, number, number, number, string][]) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(0, 0, SLASH_R * r, -len * to, -len * from);
    ctx.stroke();
  }
  ctx.restore();
}

/** Rün dalgası: sağa uçan, iki ucu sivri hilal ve arkasında iki yankı. */
export function paintWave(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  const bow = (dx: number, R: number, thick: number, half: number, fill: string, glow: number): void => {
    const n = 26;
    ctx.save();
    ctx.translate(cx + dx - R, cy);
    ctx.shadowColor = 'rgba(40,200,255,0.95)';
    ctx.shadowBlur = glow;
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = -half + (2 * half * i) / n;
      ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R);
    }
    for (let i = n; i >= 0; i--) {
      const a = -half + (2 * half * i) / n;
      const r = R - thick * Math.pow(Math.cos((a / half) * (Math.PI / 2)), 0.8);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  bow(-22, 44, 9, 0.95, 'rgba(30,120,255,0.3)', 6);
  bow(-8, 50, 14, 1.05, 'rgba(30,150,255,0.45)', 8);
  bow(14, 56, 26, 1.12, 'rgba(24,130,255,0.75)', 14);
  bow(14, 56, 18, 1.1, 'rgba(70,226,255,0.95)', 0);
  bow(14, 56, 8, 1.06, '#ffffff', 0);
}

export function generateSlash(scene: Phaser.Scene): void {
  const n = SLASH_LEN.length;
  const tex = scene.textures.createCanvas(SLASH_KEY, SIZE * n + 128, SIZE);
  if (!tex) return;
  const ctx = tex.getContext();
  SLASH_LEN.forEach((deg, i) => {
    paintSlash(ctx, SIZE * i + SIZE / 2, SIZE / 2, deg);
    tex.add(slashFrame(i), 0, SIZE * i, 0, SIZE, SIZE);
  });
  paintWave(ctx, SIZE * n + 64, 64);
  tex.add(WAVE_FRAME, 0, SIZE * n, 0, 128, 128);
  tex.refresh();
}
