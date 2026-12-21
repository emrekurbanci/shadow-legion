import Phaser from 'phaser';
import { bake, newGraphics } from './draw';
import { TEX } from './keys';

export interface GroundPalette {
  base: number;
  line: number;
  grass: number;
  bits: number;
}

export const GROUND_DEFAULT: GroundPalette = {
  base: 0x120e1a,
  line: 0x1d1628,
  grass: 0x1f2a1a,
  bits: 0x2a2133,
};

function hash(x: number, y: number): number {
  return (Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 0;
}

/** 256x256 dikişsiz zemin karosu (64px hücreler, kaydırmalı tuğla düzeni). */
export function generateGround(
  scene: Phaser.Scene,
  key: string = TEX.ground,
  pal: GroundPalette = GROUND_DEFAULT,
): void {
  const g = newGraphics(scene);
  const S = 64;
  g.fillStyle(pal.base, 1);
  g.fillRect(0, 0, 256, 256);
  g.lineStyle(2, pal.line, 1);
  for (let row = 0; row < 4; row++) {
    const y = row * S;
    g.lineBetween(0, y, 256, y);
    const off = row % 2 ? S / 2 : 0;
    for (let col = 0; col < 5; col++) {
      const x = off + col * S;
      g.lineBetween(x, y, x, y + S);
    }
    for (let col = 0; col < 4; col++) {
      const x = off + col * S;
      const h = hash(col, row);
      if (h % 7 === 0) {
        g.fillStyle(pal.grass, 1);
        g.fillCircle(x + 20, y + 30, 3 + (h % 4));
      }
      if (h % 11 === 0) {
        g.fillStyle(pal.bits, 1);
        g.fillRect(x + 36, y + 12, 6, 3);
      }
      if (h % 5 === 0) {
        g.fillStyle(pal.bits, 1);
        g.fillRect(x + 12, y + 46, 3, 3);
      }
    }
  }
  bake(g, key, 256, 256);
}
