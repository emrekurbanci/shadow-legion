import Phaser from 'phaser';
import { CHAPTERS, type ChapterDef } from '../meta/data';

type GroundPalette = ChapterDef['ground'];

export const groundKey = (chapter: number): string => `ground_${chapter}`;

type Px = (x: number, y: number, w: number, h: number, c: string) => void;
type Rnd = () => number;

/** Taş bloklar (zindan, bataklık, buz). */
function stone(px: Px, rnd: Rnd, pal: GroundPalette): void {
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
}

/** Arnavut kaldırımı: küçük yuvarlak taşlar, ıslak parıltı, aralarda lamba yansıması. */
function cobble(px: Px, rnd: Rnd, pal: GroundPalette): void {
  for (let r = 0; r < 16; r++) {
    for (let c = 0; c < 13; c++) {
      // 128'e tam bölünmesi için 11'i 10, 2'si 9 piksel: 11*10+2*9 = 128
      const x = c < 11 ? c * 10 : 110 + (c - 11) * 9;
      const w = (c < 11 ? 10 : 9) - 1;
      const ox = (x + (r % 2 ? 5 : 0)) % 128;
      const y = r * 8;
      const put = (dx: number, dy: number, ww: number, hh: number, col: string): void => {
        for (let k = 0; k < ww; k++) px((ox + dx + k) % 128, y + dy, 1, hh, col);
      };
      put(1, 0, w - 2, 7, pal.stones[Math.floor(rnd() * pal.stones.length)]);
      put(0, 1, w, 5, pal.stones[Math.floor(rnd() * pal.stones.length)]);
      put(1, 6, w - 2, 1, pal.dark);
      if (rnd() < 0.55) put(2, 1, 2 + Math.floor(rnd() * 3), 1, pal.light);
      if (rnd() < 0.05) put(2, 5, 3, 1, pal.moss);
      // Tek tük sıcak renkli taş: sokak lambasının ışığı
      if (rnd() < 0.05) put(1, 1, w - 2, 5, pal.bone);
    }
  }
}

/** Çini karolar: sekiz kollu yıldız ve lale; bazıları çatlak, altından köz ışığı sızar. */
function tile(px: Px, rnd: Rnd, pal: GroundPalette): void {
  const N = 32;
  for (let ty = 0; ty < 4; ty++) {
    for (let tx = 0; tx < 4; tx++) {
      const X = tx * N;
      const Y = ty * N;
      px(X, Y, N - 1, N - 1, pal.stones[Math.floor(rnd() * pal.stones.length)]);
      px(X, Y, N - 1, 1, pal.light);
      px(X, Y + N - 2, N - 1, 1, pal.dark);
      const star = (tx + ty) % 2 === 0;
      for (let y = 2; y < N - 3; y++) {
        for (let x = 2; x < N - 3; x++) {
          const dx = Math.abs(x - 15);
          const dy = Math.abs(y - 15);
          const m = Math.max(dx, dy);
          const d = dx + dy;
          let c = '';
          if (star) {
            // İç içe iki kare = sekiz kollu yıldız
            if ((m === 8 && d <= 13) || (d === 12 && m <= 8)) c = pal.light;
            else if (d <= 3) c = pal.moss;
            else if (m === 4 && d <= 6) c = pal.light;
          } else if ((d === 9 && m > 2) || (dx === 0 && dy < 9 && dy > 3) || (dy === 0 && dx < 9 && dx > 3)) {
            c = pal.light;
          } else if (d <= 2) c = pal.moss;
          // Köşe çeyrek daireleri: dört karo birleşince çiçek olur
          const cx = Math.min(x, N - 2 - x);
          const cy = Math.min(y, N - 2 - y);
          const cr = Math.hypot(cx, cy);
          if (cr > 6.4 && cr < 7.5) c = pal.moss;
          if (c) px(X + x, Y + y, 1, 1, c);
        }
      }
      if (rnd() < 0.13) {
        let kx = 6 + Math.floor(rnd() * 18);
        for (let k = 2; k < N - 4; k++) {
          px(X + kx, Y + k, 1, 1, rnd() < 0.45 ? pal.bone : pal.gap);
          kx = Math.max(2, Math.min(N - 5, kx + Math.floor(rnd() * 3) - 1));
        }
      }
    }
  }
}

/** Yıldızlı boşluk: altıgen cam zemin, uzak yıldızlar, takımyıldız çizgileri. */
function astral(px: Px, rnd: Rnd, pal: GroundPalette): void {
  px(0, 0, 128, 128, pal.stones[0]);
  // Bulutsu: seyrek noktalar (çini gibi düzenli değil)
  for (let k = 0; k < 5; k++) {
    const cx = rnd() * 128;
    const cy = rnd() * 128;
    const col = pal.stones[1 + (k % 3)];
    for (let i = 0; i < 520; i++) {
      const a = rnd() * 6.283;
      const d = Math.sqrt(rnd()) * 30;
      const x = Math.floor(cx + Math.cos(a) * d + 256) % 128;
      const y = Math.floor(cy + Math.sin(a) * d * 0.7 + 256) % 128;
      px(x, y, 2, 1, col);
    }
  }
  // Kare plakalar (64'lük, kaydırmalı) — hareket hissi için ince çizgi
  for (let i = 0; i < 128; i += 2) {
    px(i, 0, 1, 1, pal.light);
    px(i, 64, 1, 1, pal.light);
    px(i < 64 ? 0 : 32, i, 1, 1, pal.light);
    px(i < 64 ? 64 : 96, i, 1, 1, pal.light);
  }
  const star = (x: number, y: number, r: number, c: string): void => {
    for (let k = -r; k <= r; k++) {
      px((x + k + 128) % 128, y, 1, 1, c);
      px(x, (y + k + 128) % 128, 1, 1, c);
    }
  };
  for (let k = 0; k < 70; k++) {
    px(Math.floor(rnd() * 128), Math.floor(rnd() * 128), 1, 1, rnd() < 0.7 ? pal.light : pal.moss);
  }
  for (let k = 0; k < 7; k++) star(Math.floor(rnd() * 128), Math.floor(rnd() * 128), 1, pal.moss);
  star(22, 40, 2, pal.bone);
  star(88, 100, 2, pal.bone);
}

const STYLE = { stone, cobble, tile, astral };

/** Dikişsiz zemin: 128x128 sanat pikseli, 2x büyütülmüş (256x256). */
function drawGround(scene: Phaser.Scene, key: string, pal: GroundPalette): void {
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
  STYLE[pal.style](px, rnd, pal);
  tex.refresh();
  tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
}

export function generateGround(scene: Phaser.Scene): void {
  CHAPTERS.forEach((c, i) => drawGround(scene, groundKey(i), c.ground));
}
