import Phaser from 'phaser';
import { TEX } from './keys';

export interface GroundPalette {
  stones: string[];
  gap: string;
  light: string;
  dark: string;
  moss: string;
  bone: string;
}

export const GROUND_DEFAULT: GroundPalette = {
  stones: ['#231c33', '#272038', '#20192e', '#2a223d'],
  gap: '#130e1d',
  light: '#342b4a',
  dark: '#1a1427',
  moss: '#2f4230',
  bone: '#6f6780',
};

/** Dikişsiz taş zemin: 128x128 sanat pikseli, 2x büyütülmüş (256x256). */
export function generateGround(
  scene: Phaser.Scene,
  key: string = TEX.ground,
  pal: GroundPalette = GROUND_DEFAULT,
): void {
  const N = 256;
  const tex = scene.textures.createCanvas(key, N, N);
  if (!tex) return;
  const ctx = tex.getContext();
  let s = 7;
  const rnd = (): number => {
    s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  const px = (x: number, y: number, w: number, h: number, c: string): void => {
    ctx.fillStyle = c;
    ctx.fillRect(x * 2, y * 2, w * 2, h * 2);
  };
  px(0, 0, 128, 128, pal.gap);
  const rowH = 16;
  for (let r = 0; r < 8; r++) {
    // Satır başına 4 taş; genişlikler toplamı 128 → yatayda dikişsiz
    const a = 24 + Math.floor(rnd() * 14);
    const b = 24 + Math.floor(rnd() * 14);
    const c = 24 + Math.floor(rnd() * 10);
    let x = 0;
    for (const w of [a, b, c, 128 - a - b - c]) {
      const y = r * rowH;
      const iw = w - 1;
      const ih = rowH - 1;
      px(x, y, iw, ih, pal.stones[Math.floor(rnd() * pal.stones.length)]);
      px(x, y, iw, 1, pal.light);
      px(x, y + ih - 1, iw, 1, pal.dark);
      for (let k = 0; k < 7; k++) {
        px(
          x + 1 + Math.floor(rnd() * (iw - 3)),
          y + 2 + Math.floor(rnd() * (ih - 4)),
          1 + Math.floor(rnd() * 2),
          1,
          rnd() < 0.5 ? pal.light : pal.dark,
        );
      }
      if (rnd() < 0.22) {
        let kx = x + 4 + Math.floor(rnd() * (iw - 10));
        for (let k = 2; k < ih - 2; k++) {
          px(kx, y + k, 1, 1, pal.gap);
          kx += Math.floor(rnd() * 3) - 1;
        }
      }
      if (rnd() < 0.2)
        for (let k = 0; k < 9; k++)
          px(x + Math.floor(rnd() * 9), y + ih - 1 - Math.floor(rnd() * 4), 2, 1, pal.moss);
      x += w;
    }
  }
  // Birkaç kemik
  px(30, 54, 6, 1, pal.bone);
  px(29, 53, 1, 1, pal.bone);
  px(36, 55, 1, 1, pal.bone);
  px(96, 102, 4, 3, pal.bone);
  px(97, 103, 1, 1, pal.gap);
  px(99, 103, 1, 1, pal.gap);
  tex.refresh();
  tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
}
