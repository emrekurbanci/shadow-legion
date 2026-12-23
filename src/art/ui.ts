import type Phaser from 'phaser';
import { bake, newGraphics } from './draw';
import { TEX } from './keys';

function radial(scene: Phaser.Scene, key: string, w: number, h: number, stops: [number, string][]): void {
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.scale(w / 2, h / 2);
  const g = ctx.createRadialGradient(1, 1, 0, 1, 1, 1.42);
  for (const [o, c] of stops) g.addColorStop(o, c);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 2, 2);
  tex.refresh();
}

/** Yumuşak kenarlı arayüz dokuları. */
export function generateUi(scene: Phaser.Scene): void {
  radial(scene, TEX.glow, 64, 64, [
    [0, 'rgba(255,255,255,0.9)'],
    [0.7, 'rgba(255,255,255,0)'],
  ]);
  // Ekran kenarı parıltısı (beyaz; tint ile kırmızı/mor olur)
  radial(scene, TEX.edge, 135, 240, [
    [0.45, 'rgba(255,255,255,0)'],
    [1, 'rgba(255,255,255,0.8)'],
  ]);
  radial(scene, TEX.vignette, 135, 240, [
    [0.35, 'rgba(6,3,12,0)'],
    [1, 'rgba(6,3,12,0.85)'],
  ]);
  let g = newGraphics(scene);
  g.lineStyle(3, 0xffffff, 0.35);
  g.strokeCircle(64, 64, 60);
  bake(g, TEX.joyBase, 128, 128);

  g = newGraphics(scene);
  g.fillStyle(0xe8b04a, 0.6);
  g.fillCircle(24, 24, 22);
  g.lineStyle(2, 0xffe8a8, 0.8);
  g.strokeCircle(24, 24, 22);
  bake(g, TEX.joyKnob, 48, 48);

  g = newGraphics(scene);
  g.fillStyle(0x1a1424, 0.8);
  g.fillCircle(26, 26, 24);
  g.lineStyle(2, 0xe8b04a, 0.9);
  g.strokeCircle(26, 26, 24);
  g.fillStyle(0xe8b04a, 1);
  g.fillRect(19, 17, 5, 18);
  g.fillRect(28, 17, 5, 18);
  bake(g, TEX.pause, 52, 52);
}
