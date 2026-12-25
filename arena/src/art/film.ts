import type Phaser from 'phaser';
import { BOSS_IDS, type BossId } from '../config';
import { suitOf, type SuitId } from '../suits';
import { poly, type Ctx } from './pen';
import { picture } from './pictures';
import { seeded } from './runes';

/** Film dili: odak çizgileri, akan çizgiler, mercek parlaması, kesme bantları. */
export const FILM = {
  focus: 'focus',
  streaks: 'streaks',
  flare: 'flare',
  slash: 'slash_line',
  bands: 'bands',
} as const;
export const BAND = { w: 760, h: 250 } as const;
/** Bant resmi iki sütun, 1140x375'lik on kare: gözler (kısık, açık) ve sekiz boss */
const CELLS = ['e0', 'e1', ...BOSS_IDS];
/** Boss'un yüzünün karedeki yeri ve boyu (piksel): ruh resmi buradan kırpılır */
const FACE: Record<BossId, readonly [x: number, y: number, r: number]> = {
  chainbreaker: [600, 186, 172],
  golem: [543, 212, 158],
  brood: [571, 190, 176],
  terror: [568, 186, 178],
  witch: [557, 196, 172],
  cerberus: [564, 160, 152],
  twin: [478, 187, 186],
  king: [600, 196, 172],
};
export async function loadBands(scene: Phaser.Scene): Promise<void> {
  await Promise.all([picture(scene, FILM.bands), picture(scene, MASK).catch(() => undefined)]);
  const t = scene.textures.get(FILM.bands);
  CELLS.forEach((n, i) => {
    const [x, y] = [1140 * (i % 2), 375 * (i >> 1)];
    t.add(n, 0, x, y, 1140, 375);
    const f = FACE[n as BossId];
    if (f) t.add(`p_${n}`, 0, x + f[0] - f[2], y + f[1] - f[2], f[2] * 2, f[2] * 2);
  });
}
const OWN = 'bands_own';
const MASK = 'eyes_mask';
let dyed: SuitId = 'moon';
/**
 * Ulti kesmesindeki saç ve gözler de kıyafetin renginde. Saçın yeri maskeden okunur, göz yüzdeki doygun
 * mavidir; ten olduğu gibi kalır. Dönen değer kullanılacak doku.
 */
export function ownEyes(scene: Phaser.Scene, id: SuitId): string {
  const { look } = suitOf(id);
  if (!look || !scene.textures.exists(MASK)) return FILM.bands;
  const has = scene.textures.exists(OWN);
  if (has && dyed === id) return OWN;
  const [w, h] = [1140 * 2, 375];
  const tex = has
    ? (scene.textures.get(OWN) as Phaser.Textures.CanvasTexture)
    : scene.textures.createCanvas(OWN, w, h)!;
  const c = tex.getContext();
  c.clearRect(0, 0, w, h);
  c.drawImage(scene.textures.get(MASK).getSourceImage() as HTMLImageElement, 0, 0, w, h);
  const mask = c.getImageData(0, 0, w, h).data;
  c.clearRect(0, 0, w, h);
  c.drawImage(scene.textures.get(FILM.bands).getSourceImage() as HTMLImageElement, 0, 0, w, h, 0, 0, w, h);
  const im = c.getImageData(0, 0, w, h);
  const d = im.data;
  const [a, b] = look.hair;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const [r, g, u] = [d[i], d[i + 1], d[i + 2]];
    const L = (0.3 * r + 0.59 * g + 0.11 * u) / 255;
    const m = mask[i] / 255;
    if (m > 0.04) {
      const q = Math.max(0, Math.min(1, (L - 0.14) / 0.76));
      const s = q * q * (3 - 2 * q);
      for (let k = 0; k < 3; k++)
        d[i + k] = d[i + k] * (1 - m) + Math.min(1, a[k] + (b[k] - a[k]) * s) * 255 * m;
    } else if (g - r > 46 && u > r + 60)
      for (let k = 0; k < 3; k++) d[i + k] = Math.min(255, (L * 0.3 + look.eye[k] * 0.7) * (0.35 + L) * 255);
  }
  c.putImageData(im, 0, 0);
  tex.refresh();
  if (!has) ['e0', 'e1'].forEach((n, i) => tex.add(n, 0, 1140 * i, 0, 1140, 375));
  dyed = id;
  return OWN;
}
/** Boss'un kare portresi */
export const portrait = (scene: Phaser.Scene, id: BossId, size: number): Phaser.GameObjects.Image =>
  scene.add.image(0, 0, FILM.bands, `p_${id}`).setDisplaySize(size, size);

function make(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  k: number,
  paint: (c: Ctx) => void,
): Phaser.Textures.CanvasTexture | null {
  const tex = scene.textures.createCanvas(key, Math.round(w * k), Math.round(h * k));
  if (!tex) return null;
  const c = tex.getContext();
  c.scale(k, k);
  paint(c);
  tex.refresh();
  return tex;
}

/** Ekranı boydan boya geçen kesik: kor beyaz çekirdek, neon hale. `tones` dıştan içe üç renk. */
export function slashLine(scene: Phaser.Scene, key: string, tones: readonly [string, string, string]): void {
  if (scene.textures.exists(key)) return;
  make(scene, key, 512, 40, 1, (c) => {
    const lens = (h: number, v: string, a: number): void => {
      const g = c.createLinearGradient(0, 0, 512, 0);
      g.addColorStop(0, `rgba(${v},0)`);
      g.addColorStop(0.2, `rgba(${v},${a})`);
      g.addColorStop(0.8, `rgba(${v},${a})`);
      g.addColorStop(1, `rgba(${v},0)`);
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(0, 20);
      c.quadraticCurveTo(256, 20 - h, 512, 20);
      c.quadraticCurveTo(256, 20 + h, 0, 20);
      c.fill();
    };
    lens(36, tones[0], 0.28);
    lens(22, tones[1], 0.5);
    lens(11, tones[2], 0.9);
    lens(5, '255,255,255', 1);
  });
}

export function buildFilm(scene: Phaser.Scene): (() => void)[] {
  return [
    // Merkeze akan odak çizgileri (beyaz; tint ile renklenir)
    () =>
      make(scene, FILM.focus, 600, 1000, 1, (c) => {
        const rnd = seeded(77);
        c.translate(300, 500);
        for (let i = 0; i < 120; i++) {
          const a = (i / 120) * Math.PI * 2 + rnd() * 0.05;
          const r0 = 170 + rnd() * 210;
          const w = 0.006 + rnd() * 0.022;
          const ry = 1.35;
          c.fillStyle = `rgba(255,255,255,${0.45 + rnd() * 0.55})`;
          c.fill(
            poly([
              [Math.cos(a) * r0, Math.sin(a) * r0 * ry],
              [Math.cos(a - w) * 700, Math.sin(a - w) * 700 * ry],
              [Math.cos(a + w) * 700, Math.sin(a + w) * 700 * ry],
            ]),
          );
        }
      }),
    // Yatay akan hız çizgileri: 512 birimde dikişsiz
    () =>
      make(scene, FILM.streaks, 512, 256, 1, (c) => {
        const rnd = seeded(31);
        for (let i = 0; i < 46; i++) {
          const y = rnd() * 256;
          const x = rnd() * 512;
          const l = 90 + rnd() * 260;
          const h = 0.8 + rnd() * 3.4;
          for (const o of [0, -512]) {
            const g = c.createLinearGradient(x + o, 0, x + o + l, 0);
            g.addColorStop(0, 'rgba(255,255,255,0)');
            g.addColorStop(0.7, `rgba(255,255,255,${0.25 + rnd() * 0.6})`);
            g.addColorStop(1, 'rgba(255,255,255,0)');
            c.fillStyle = g;
            c.fillRect(x + o, y, l, h);
          }
        }
      }),
    // Anamorfik mercek parlaması
    () =>
      make(scene, FILM.flare, 512, 128, 1, (c) => {
        c.translate(256, 64);
        const g = c.createLinearGradient(-256, 0, 256, 0);
        g.addColorStop(0, 'rgba(80,210,255,0)');
        g.addColorStop(0.5, 'rgba(210,250,255,1)');
        g.addColorStop(1, 'rgba(80,210,255,0)');
        c.fillStyle = g;
        c.fill(
          poly([
            [-256, 0],
            [0, -3.5],
            [256, 0],
            [0, 3.5],
          ]),
        );
        const r = c.createRadialGradient(0, 0, 0, 0, 0, 60);
        r.addColorStop(0, 'rgba(255,255,255,1)');
        r.addColorStop(0.2, 'rgba(160,240,255,0.6)');
        r.addColorStop(1, 'rgba(60,180,255,0)');
        c.fillStyle = r;
        c.fillRect(-60, -60, 120, 120);
      }),
    () => slashLine(scene, FILM.slash, ['20,120,220', '50,205,255', '170,248,255']),
  ];
}
