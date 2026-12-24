import type Phaser from 'phaser';
import { ARENA, TORCHES } from '../config';
import { oval, type Ctx } from './pen';
import { floor, FLOOR, gate, GATE, sigil, SIGIL_R, WALL, wallBottom, wallSide, wallTop } from './stage';

/** Arenanın tek seferlik büyük dokuları. */
export const TEX = {
  floor: 'floor',
  top: 'wall_top',
  side: 'wall_side',
  bottom: 'wall_bottom',
  gate: 'gate',
  hole: 'hole',
  sigil: 'sigil',
  sigilLit: 'sigil_lit',
  light: 'lightmap',
  edge: 'edge',
  vignette: 'vignette',
} as const;

/** Zemin ve duvar dokuları iki kat çözünürlükte */
export const HD = 2;
/** Işık haritasının dünyadaki yarı ölçüsü ve küçültmesi */
export const LIGHT_HALF = 800;
const LIGHT_DIV = 4;

function make(scene: Phaser.Scene, key: string, w: number, h: number, k: number, paint: (c: Ctx) => void): void {
  const tex = scene.textures.createCanvas(key, Math.round(w * k), Math.round(h * k));
  if (!tex) return;
  const c = tex.getContext();
  c.scale(k, k);
  paint(c);
  tex.refresh();
}

/** Karanlık + meşale ve rün ışıkları: zeminin üstüne serilen tek, düşük çözünürlüklü örtü. */
function lightmap(c: Ctx): void {
  const H = LIGHT_HALF;
  c.translate(H, H);
  c.fillStyle = 'rgba(3,4,14,0.66)';
  c.fillRect(-H, -H, H * 2, H * 2);
  const hole = (x: number, y: number, r: number, a: number): void => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${a})`);
    g.addColorStop(0.45, `rgba(0,0,0,${a * 0.6})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  };
  c.globalCompositeOperation = 'destination-out';
  hole(0, 0, 420, 0.85);
  for (const [x, y] of TORCHES) hole(x, y - 10, 250, 0.8);
  c.globalCompositeOperation = 'source-over';
  const tone = (x: number, y: number, r: number, rgb: string, a: number): void => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  };
  tone(0, 0, 330, '20,140,200', 0.17);
  for (const [x, y] of TORCHES) tone(x, y - 10, 185, '255,120,30', 0.2);
  // Duvar diplerinde gölge
  const W = ARENA.hw;
  const V = ARENA.hh;
  for (const [x0, y0, x1, y1] of [
    [0, -V, 0, -V + 130],
    [0, V, 0, V - 90],
    [-W, 0, -W + 100, 0],
    [W, 0, W - 100, 0],
  ]) {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, 'rgba(0,0,8,0.62)');
    g.addColorStop(1, 'rgba(0,0,8,0)');
    c.fillStyle = g;
    c.fillRect(Math.min(x0, x1) - (x0 === x1 ? W : 0), Math.min(y0, y1) - (y0 === y1 ? V : 0), x0 === x1 ? W * 2 : Math.abs(x1 - x0), y0 === y1 ? V * 2 : Math.abs(y1 - y0));
  }
}

export function buildScenery(scene: Phaser.Scene): (() => void)[] {
  return [
    () => make(scene, TEX.floor, FLOOR, FLOOR, HD, floor),
    () => make(scene, TEX.top, WALL.w, WALL.h, HD, wallTop),
    () => make(scene, TEX.side, WALL.side, 320, HD, wallSide),
    () => make(scene, TEX.bottom, WALL.w, WALL.bottom, HD, wallBottom),
    () => make(scene, TEX.gate, GATE.w, GATE.h, HD, gate),
    // Yan ve alt duvardaki geçitler: içinden kor ışığı sızan karanlık açıklık
    () =>
      make(scene, TEX.hole, 130, 120, 1.5, (c) => {
        c.fillStyle = '#05060c';
        c.fillRect(6, 0, 124, 120);
        c.fillStyle = '#3a4166';
        c.fillRect(6, 0, 118, 9);
        c.fillRect(6, 111, 118, 9);
        c.fillStyle = 'rgba(170,186,240,0.4)';
        c.fillRect(6, 0, 118, 2);
        const g = c.createRadialGradient(128, 60, 4, 118, 60, 108);
        g.addColorStop(0, 'rgba(255,72,34,0.8)');
        g.addColorStop(0.45, 'rgba(150,14,26,0.45)');
        g.addColorStop(1, 'rgba(40,0,10,0)');
        c.fillStyle = g;
        c.fillRect(6, 9, 124, 102);
      }),
    () => {
      const r = SIGIL_R + 16;
      for (const lit of [false, true])
        make(scene, lit ? TEX.sigilLit : TEX.sigil, r * 2, r * 2, 1.75, (c) => {
          c.translate(r, r);
          sigil(c, lit);
        });
    },
    () => make(scene, TEX.light, LIGHT_HALF * 2, LIGHT_HALF * 2, 1 / LIGHT_DIV, lightmap),
    () => {
      const radial = (key: string, stops: [number, string][]): void =>
        make(scene, key, 180, 320, 1, (c) => {
          c.scale(90, 160);
          const g = c.createRadialGradient(1, 1, 0, 1, 1, 1.42);
          for (const [o, s] of stops) g.addColorStop(o, s);
          c.fillStyle = g;
          c.fill(oval(1, 1, 3));
        });
      radial(TEX.edge, [
        [0.5, 'rgba(255,255,255,0)'],
        [1, 'rgba(255,255,255,0.85)'],
      ]);
      radial(TEX.vignette, [
        [0.42, 'rgba(2,3,10,0)'],
        [1, 'rgba(2,3,10,0.86)'],
      ]);
    },
  ];
}
