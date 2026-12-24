import type Phaser from 'phaser';
import { CAPE, cape, mane, MANE } from './heroine';
import { oval, type Ctx } from './pen';
import { sigil, SIGIL_R } from './runes';

/** Kodla çizilen tek seferlik dokular. */
export const TEX = {
  sigilLit: 'sigil_lit',
  edge: 'edge',
  vignette: 'vignette',
  swirl: 'swirl',
  cape: 'cape',
  mane: 'mane',
} as const;

function make(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  k: number,
  paint: (c: Ctx) => void,
): void {
  const tex = scene.textures.createCanvas(key, Math.round(w * k), Math.round(h * k));
  if (!tex) return;
  const c = tex.getContext();
  c.scale(k, k);
  paint(c);
  tex.refresh();
}

/** `flat`: iki boyutlu yedek şövalyenin pelerini ve saçı da çizilsin. */
export function buildScenery(scene: Phaser.Scene, flat: boolean): (() => void)[] {
  const radial = (key: string, stops: [number, string][]): void =>
    make(scene, key, 180, 320, 1, (c) => {
      c.scale(90, 160);
      const g = c.createRadialGradient(1, 1, 0, 1, 1, 1.42);
      for (const [o, s] of stops) g.addColorStop(o, s);
      c.fillStyle = g;
      c.fill(oval(1, 1, 3));
    });
  return [
    () => {
      const r = SIGIL_R + 16;
      make(scene, TEX.sigilLit, r * 2, r * 2, 1.75, (c) => {
        c.translate(r, r);
        sigil(c, true);
      });
    },
    () =>
      make(scene, TEX.swirl, 128, 128, 2, (c) => {
        // Kapının girdabı: beyaz, merkeze dolanan kollar
        c.translate(64, 64);
        const g = c.createRadialGradient(0, 0, 0, 0, 0, 62);
        g.addColorStop(0, 'rgba(255,255,255,0.9)');
        g.addColorStop(0.3, 'rgba(255,255,255,0.4)');
        g.addColorStop(0.8, 'rgba(255,255,255,0.16)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g;
        c.fill(oval(0, 0, 62));
        c.lineCap = 'round';
        for (let i = 0; i < 6; i++)
          for (let k = 0; k < 40; k++) {
            const t = k / 40;
            const a = (i / 6) * Math.PI * 2 + t * 4.2;
            const b = a + 0.12;
            const r = 6 + 54 * t;
            c.strokeStyle = `rgba(255,255,255,${0.55 * (1 - t)})`;
            c.lineWidth = 1.5 + 8 * t * (1 - t) * 2;
            c.beginPath();
            c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            c.lineTo(Math.cos(b) * (r + 1.4), Math.sin(b) * (r + 1.4));
            c.stroke();
          }
      }),
    () => {
      radial(TEX.edge, [
        [0.5, 'rgba(255,255,255,0)'],
        [1, 'rgba(255,255,255,0.85)'],
      ]);
      radial(TEX.vignette, [
        [0.42, 'rgba(2,3,10,0)'],
        [1, 'rgba(2,3,10,0.86)'],
      ]);
    },
    ...(flat
      ? [
          () => make(scene, TEX.cape, CAPE.w, CAPE.h, 2, cape),
          () => make(scene, TEX.mane, MANE.w, MANE.h, 2, mane),
        ]
      : []),
  ];
}
