import Phaser from 'phaser';
import { bake, glowDisc, newGraphics, poly } from './draw';
import { TEX } from './keys';

/** Dönen kılıç: bıçak -y yönünde. Merkez (14,24). */
function sword(scene: Phaser.Scene): void {
  const g = newGraphics(scene);
  const cx = 14;
  const cy = 24;
  glowDisc(g, cx, cy - 6, 16, 0xbfe6ff, 0.35, 5);
  poly(g, [cx, cy - 20, cx + 4, cy - 4, cx + 4, cy + 8, cx - 4, cy + 8, cx - 4, cy - 4], 0xdfe9f5);
  poly(g, [cx, cy - 20, cx + 4, cy - 4, cx + 4, cy + 8, cx + 1, cy + 8, cx + 1, cy - 6], 0xa9bbd0);
  g.fillStyle(0xe8b04a, 1);
  g.fillRect(cx - 9, cy + 8, 18, 3);
  g.fillStyle(0x5a3a1e, 1);
  g.fillRect(cx - 2, cy + 11, 4, 8);
  bake(g, TEX.sword, 28, 48);
}

/** Hançer: +x yönünde. Merkez (14,7). */
function dagger(scene: Phaser.Scene): void {
  const g = newGraphics(scene);
  poly(g, [24, 7, 10, 3.5, 10, 10.5], 0xe8e0d0);
  g.fillStyle(0x7a4a24, 1);
  g.fillRect(5, 5.5, 5, 3);
  g.fillStyle(0xe8b04a, 1);
  g.fillRect(9, 2.5, 2, 9);
  bake(g, TEX.dagger, 28, 14);
}

function arrow(scene: Phaser.Scene): void {
  const g = newGraphics(scene);
  glowDisc(g, 12, 5, 9, 0x8b5cf6, 0.5, 4);
  g.fillStyle(0xc4a8ff, 1);
  g.fillRect(2, 4, 16, 2);
  poly(g, [24, 5, 17, 1.5, 17, 8.5], 0xe7dcff);
  g.fillStyle(0x6d3fd6, 1);
  g.fillTriangle(2, 5, 0, 1, 5, 4);
  g.fillTriangle(2, 5, 0, 9, 5, 6);
  bake(g, TEX.arrow, 26, 10);
}

function fireball(scene: Phaser.Scene): void {
  const g = newGraphics(scene);
  glowDisc(g, 10, 10, 10, 0xb7f35a, 0.7, 6);
  g.fillStyle(0xe8ffb0, 1);
  g.fillCircle(10, 10, 4);
  bake(g, TEX.fireball, 20, 20);
}

function gem(scene: Phaser.Scene, key: string, color: number, light: number, s: number): void {
  const g = newGraphics(scene);
  const c = s + 4;
  glowDisc(g, c, c, s + 3, color, 0.5, 5);
  poly(g, [c, c - s, c + s, c, c, c + s, c - s, c], color);
  poly(g, [c, c - s, c + s, c, c, c], light, 0.6);
  bake(g, key, c * 2, c * 2);
}

function fxTextures(scene: Phaser.Scene): void {
  let g = newGraphics(scene);
  g.fillStyle(0xffffff, 1);
  g.fillRect(0, 0, 4, 4);
  bake(g, TEX.spark, 4, 4);

  g = newGraphics(scene);
  for (let i = 10; i >= 1; i--) {
    g.fillStyle(0xffffff, 0.06 + (10 - i) * 0.012);
    g.fillCircle(16, 16, (16 * i) / 10);
  }
  bake(g, TEX.puff, 32, 32);

  g = newGraphics(scene);
  for (let i = 12; i >= 1; i--) {
    g.fillStyle(0xffffff, 0.05);
    g.fillCircle(32, 32, (32 * i) / 12);
  }
  bake(g, TEX.glow, 64, 64);

  g = newGraphics(scene);
  g.lineStyle(6, 0xffffff, 0.9);
  g.strokeCircle(64, 64, 58);
  g.lineStyle(3, 0xffffff, 0.35);
  g.strokeCircle(64, 64, 52);
  bake(g, TEX.ring, 128, 128);

  g = newGraphics(scene);
  g.lineStyle(3, 0xffffff, 0.35);
  g.strokeCircle(64, 64, 60);
  bake(g, TEX.joyBase, 128, 128);

  g = newGraphics(scene);
  g.fillStyle(0xe8b04a, 0.6);
  g.fillCircle(24, 24, 22);
  g.lineStyle(2, 0xffe8a8, 0.8);
  g.strokeCircle(24, 24, 22);
  bake(g, TEX.joyKnob, 48, 48);
}

/** Ekran kenarı kararması (270x480; 2x ölçeklenerek kullanılır). */
function vignette(scene: Phaser.Scene): void {
  const w = 270;
  const h = 480;
  const g = newGraphics(scene);
  const N = 36;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const rx = w * (0.3 + t * 0.85);
    const ry = h * (0.3 + t * 0.85);
    g.lineStyle((Math.max(w, h) * 0.85) / N + 2, 0x000000, Math.pow(t, 2.2) * 0.78);
    g.strokeEllipse(w / 2, h / 2, rx * 2, ry * 2);
  }
  bake(g, TEX.vignette, w, h);
}

export function generateItems(scene: Phaser.Scene): void {
  sword(scene);
  dagger(scene);
  arrow(scene);
  fireball(scene);
  gem(scene, TEX.gem, 0x4fd1e8, 0xcdf6ff, 5);
  gem(scene, TEX.gemBig, 0xb48cff, 0xeadcff, 7);
  gem(scene, TEX.gemHeal, 0xff5470, 0xffc0cb, 7);
  fxTextures(scene);
  vignette(scene);
}
