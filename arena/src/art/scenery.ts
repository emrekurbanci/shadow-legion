import type Phaser from 'phaser';
import { CAPE, cape, mane, MANE } from './heroine';
import { oval, type Ctx } from './pen';
import { sigil, SIGIL_R } from './runes';

/** Kodla çizilen tek seferlik dokular. */
export const TEX = {
  sigilLit: 'sigil_lit',
  edge: 'edge',
  vignette: 'vignette',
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
