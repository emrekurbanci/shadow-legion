import type Phaser from 'phaser';
import { knight, ula } from './knight';

/** Ana menü ve kapak için büyük şövalye: nefes alan beş kare. */
export const HERO = 'hero_big';
export const HERO_FRAMES = 5;
/** Çizim büyütmesi ve tutunma noktası (ayakların arası) */
export const HERO_K = 5.4;
const W = 80;
const H = 100;

export function heroBig(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas(HERO, Math.ceil(W * HERO_K) * HERO_FRAMES, Math.ceil(H * HERO_K));
  if (!tex) return;
  const c = tex.getContext();
  const fw = Math.ceil(W * HERO_K);
  for (let i = 0; i < HERO_FRAMES; i++) {
    c.save();
    c.beginPath();
    c.rect(fw * i, 0, fw, H * HERO_K);
    c.clip();
    c.translate(fw * i + 44 * HERO_K, 90 * HERO_K);
    c.scale(HERO_K, HERO_K);
    knight(c, (i / HERO_FRAMES) * 0.86, false);
    c.restore();
    const f = tex.add(`h${i}`, 0, fw * i, 0, fw, Math.ceil(H * HERO_K));
    if (f) {
      f.customPivot = true;
      f.pivotX = 44 / W;
      f.pivotY = 90 / H;
    }
  }
  tex.refresh();
  const s = scene.textures.createCanvas('ula_big', 112 * HERO_K, 48 * HERO_K);
  if (!s) return;
  const d = s.getContext();
  d.scale(HERO_K, HERO_K);
  d.translate(30, 24);
  ula(d);
  s.refresh();
}
