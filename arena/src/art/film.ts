import type Phaser from 'phaser';
import { chainbreaker, king, terror } from './bosses';
import { poly, type Ctx, type Pt } from './pen';
import { eyesBand } from './portrait';
import { seeded } from './stage';

/** Film dili: odak çizgileri, akan çizgiler, mercek parlaması, kesme bantları. */
export const FILM = {
  focus: 'focus',
  streaks: 'streaks',
  flare: 'flare',
  slash: 'slash_line',
  eyes: 'eyes',
  boss: 'boss_band',
} as const;
export const BAND = { w: 760, h: 250 } as const;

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

/** Yanlara doğru sönen kenar: bant geniş ekranda sert kesilmesin. */
function fadeSides(c: Ctx, x: number, y: number, w: number, h: number, edge: number): void {
  c.save();
  c.globalCompositeOperation = 'destination-out';
  for (const [a, b] of [
    [x, x + edge],
    [x + w, x + w - edge],
  ]) {
    const g = c.createLinearGradient(a, 0, b, 0);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(Math.min(a, b), y, edge, h);
  }
  c.restore();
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
    // Ekranı boydan boya geçen kesik: kor beyaz çekirdek, neon hale
    () =>
      make(scene, FILM.slash, 512, 40, 1, (c) => {
        const lens = (h: number, stops: [number, string][]): void => {
          const g = c.createLinearGradient(0, 0, 512, 0);
          for (const [o, v] of stops) g.addColorStop(o, v);
          c.fillStyle = g;
          c.beginPath();
          c.moveTo(0, 20);
          c.quadraticCurveTo(256, 20 - h, 512, 20);
          c.quadraticCurveTo(256, 20 + h, 0, 20);
          c.fill();
        };
        const side = (v: string, a: number): [number, string][] => [
          [0, `rgba(${v},0)`],
          [0.2, `rgba(${v},${a})`],
          [0.8, `rgba(${v},${a})`],
          [1, `rgba(${v},0)`],
        ];
        lens(36, side('20,120,220', 0.28));
        lens(22, side('50,205,255', 0.5));
        lens(11, side('170,248,255', 0.9));
        lens(5, side('255,255,255', 1));
      }),
    () => {
      const tex = make(scene, FILM.eyes, BAND.w, BAND.h * 2, 1.4, (c) => {
        for (const i of [0, 1]) {
          c.save();
          c.beginPath();
          c.rect(0, BAND.h * i, BAND.w, BAND.h);
          c.clip();
          c.translate(BAND.w / 2, BAND.h * (i + 0.5) + 6);
          c.scale(1, 1);
          eyesBand(c, i ? 0.94 : 0.66, i, 1);
          c.restore();
          fadeSides(c, 0, BAND.h * i, BAND.w, BAND.h, 90);
        }
      });
      for (const i of [0, 1])
        tex?.add(
          `e${i}`,
          0,
          0,
          Math.round(BAND.h * i * 1.4),
          Math.round(BAND.w * 1.4),
          Math.round(BAND.h * 1.4),
        );
    },
    () => {
      // Boss yüzleri: yakın plan, alttan ışık
      const list: [(c: Ctx, t: number) => void, number, Pt][] = [
        [chainbreaker, 3.1, [2, -122]],
        [terror, 2.7, [34, -126]],
        [king, 2.9, [3, -146]],
      ];
      const tex = make(scene, FILM.boss, BAND.w, BAND.h * 3, 1.2, (c) => {
        list.forEach(([f, k, [x, y]], i) => {
          c.save();
          c.beginPath();
          c.rect(0, BAND.h * i, BAND.w, BAND.h);
          c.clip();
          const g = c.createRadialGradient(
            BAND.w / 2,
            BAND.h * (i + 1.1),
            20,
            BAND.w / 2,
            BAND.h * (i + 0.6),
            430,
          );
          g.addColorStop(0, i === 1 ? '#6a1250' : '#8a1c10');
          g.addColorStop(0.6, i === 1 ? '#23062e' : '#2c0710');
          g.addColorStop(1, '#07040c');
          c.fillStyle = g;
          c.fillRect(0, BAND.h * i, BAND.w, BAND.h);
          c.translate(BAND.w / 2 - x * k, BAND.h * (i + 0.5) - y * k);
          c.scale(k, k);
          f(c, 0.2);
          c.restore();
          fadeSides(c, 0, BAND.h * i, BAND.w, BAND.h, 110);
        });
      });
      for (const i of [0, 1, 2])
        tex?.add(
          `b${i}`,
          0,
          0,
          Math.round(BAND.h * i * 1.2),
          Math.round(BAND.w * 1.2),
          Math.round(BAND.h * 1.2),
        );
    },
  ];
}
