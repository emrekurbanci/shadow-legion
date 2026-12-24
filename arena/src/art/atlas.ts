import type Phaser from 'phaser';
import { CARDS } from '../config';
import { chainbreaker, king, terror } from './bosses';
import { bat, brute, claw, horned, imp } from './fiends';
import { bolt, chest, coin, crystal, fireball, healOrb, ICONS, shard, softDot, star } from './items';
import { FRAMES, foreArm, heroine, poseOf, upperArm, type Mode } from './heroine';
import { ula } from './knight';
import { line, oval, TAU, type Ctx } from './pen';
import { brazier, decal, DECALS, torchFlame } from './stage';

/** Dünyadaki her şey tek dokuda: yüzlerce düşman tek çizim çağrısında birleşir. */
export const ATLAS = 'sfa';
/** Boss'lar ayrı dokuda: aynı anda en çok bir tanesi sahnededir */
const BOSS_ATLAS = 'sfa_boss';
const SIZE = 2048;

export const MOB_FRAMES = 6;
export const FLAME_FRAMES = 6;
export const BALL_FRAMES = 3;

type Box = readonly [x0: number, y0: number, x1: number, y1: number];
interface Job {
  name: string;
  /** Dünya biriminde çizim alanı; (0,0) sprite'ın tutunma noktası */
  box: Box;
  scale: number;
  paint: (ctx: Ctx) => void;
}

const frames = (id: string, n: number, box: Box, scale: number, f: (ctx: Ctx, t: number) => void): Job[] =>
  Array.from({ length: n }, (_, i) => ({ name: `${id}_${i}`, box, scale, paint: (c) => f(c, i / n) }));

const square = (r: number): Box => [-r, -r, r, r];

const bossJobs = (): Job[] => [
  ...frames('terror', MOB_FRAMES, [-130, -190, 130, 14], 1.4, terror),
  ...frames('king', MOB_FRAMES, [-68, -200, 106, 10], 1.5, king),
  ...frames('chainbreaker', MOB_FRAMES, [-80, -170, 80, 12], 1.5, chainbreaker),
];

function jobs(): Job[] {
  const one = (name: string, box: Box, paint: (c: Ctx) => void, scale = 2): Job => ({
    name,
    box,
    scale,
    paint,
  });
  return [
    ...(Object.keys(FRAMES) as Mode[]).flatMap((m) =>
      Array.from({ length: FRAMES[m] }, (_, i) =>
        one(`${m}_${i}`, m === 'dash' ? [-38, -78, 50, 7] : [-32, -103, 36, 7], (c) =>
          heroine(c, poseOf(m, i)),
        ),
      ),
    ),
    one('arm_u', [-9, -10, 18, 9], upperArm),
    one('arm_f', [-6, -8, 18, 7], foreArm),
    ...frames('brute', MOB_FRAMES, [-46, -98, 48, 9], 2, brute),
    ...frames('horned', MOB_FRAMES, [-32, -70, 38, 7], 2, horned),
    ...frames('claw', MOB_FRAMES, [-30, -60, 42, 7], 2, claw),
    ...frames('imp', MOB_FRAMES, [-29, -62, 29, 7], 2, imp),
    ...frames('bat', MOB_FRAMES, [-34, -48, 34, 8], 2, bat),
    ...frames('flame', FLAME_FRAMES, [-20, -48, 20, 18], 2, torchFlame),
    ...frames('ball', BALL_FRAMES, [-24, -15, 17, 15], 2, fireball),
    one('ula', [-28, -22, 76, 22], ula),
    one('bolt_0', [-34, -336, 34, 10], (c) => bolt(c, 0), 1.5),
    one('bolt_1', [-34, -336, 34, 10], (c) => bolt(c, 1), 1.5),
    one('brazier', [-20, -44, 20, 5], (c) => brazier(c, false)),
    one('brazier_x', [-20, -20, 20, 5], (c) => brazier(c, true)),
    ...Array.from({ length: DECALS }, (_, i) =>
      one(`decal_${i}`, [-44, -42, 44, 42], (c) => decal(c, i), 1.6),
    ),
    ...CARDS.map((k) => one(`ic_${k.id}`, square(33), (c) => ICONS[k.id](c))),
    one('ic_heal', square(33), (c) => ICONS.heal(c)),
    one('ic_chest', square(33), (c) => ICONS.chest(c)),
    one('ic_ult', square(33), (c) => ICONS.ult(c)),
    one('gem_0', [-14, -16, 14, 16], (c) => crystal(c, false)),
    one('gem_1', [-19, -24, 19, 24], (c) => crystal(c, true)),
    one('gem_2', [-21, -20, 21, 21], healOrb),
    one('gem_3', square(12), coin),
    one('gem_4', [-34, -34, 34, 28], chest),
    one('shard', [-16, -24, 16, 22], shard),
    // Beyaz efektler (tint ile renklenir)
    one(
      'puff',
      square(24),
      (c) =>
        softDot(c, 24, [
          [0, 0.75],
          [0.5, 0.42],
          [1, 0],
        ]),
      1,
    ),
    one(
      'light',
      square(96),
      (c) =>
        softDot(c, 96, [
          [0, 0.85],
          [0.35, 0.36],
          [0.7, 0.09],
          [1, 0],
        ]),
      0.75,
    ),
    one('star', square(40), (c) => star(c, 38), 1.5),
    one(
      'ring',
      square(104),
      (c) => {
        for (const [r, w, a] of [
          [94, 13, 0.16],
          [96, 7, 0.4],
          [97, 3, 1],
        ]) {
          c.strokeStyle = `rgba(255,255,255,${a})`;
          c.lineWidth = w;
          c.stroke(oval(0, 0, r));
        }
      },
      1.25,
    ),
    // Yer uyarısı: dolu daire + kesik kenar
    one(
      'warn',
      square(104),
      (c) => {
        const g = c.createRadialGradient(0, 0, 10, 0, 0, 100);
        g.addColorStop(0, 'rgba(255,255,255,0.12)');
        g.addColorStop(0.85, 'rgba(255,255,255,0.34)');
        g.addColorStop(1, 'rgba(255,255,255,0.5)');
        c.fillStyle = g;
        c.fill(oval(0, 0, 100));
        c.strokeStyle = '#fff';
        c.lineWidth = 3;
        c.stroke(oval(0, 0, 98.5));
        c.lineWidth = 2;
        for (let i = 0; i < 24; i += 2) {
          c.beginPath();
          c.arc(0, 0, 88, (i * TAU) / 24, ((i + 1) * TAU) / 24);
          c.stroke();
        }
      },
      1,
    ),
    one(
      'shade',
      [-32, -11, 32, 11],
      (c) => {
        c.save();
        c.scale(1, 0.34);
        const g = c.createRadialGradient(0, 0, 2, 0, 0, 31);
        g.addColorStop(0, 'rgba(0,0,6,0.62)');
        g.addColorStop(0.6, 'rgba(0,0,6,0.42)');
        g.addColorStop(1, 'rgba(0,0,6,0)');
        c.fillStyle = g;
        c.fillRect(-32, -32, 64, 64);
        c.restore();
      },
      1,
    ),
    one('spark', [-15, -4, 5, 4], (c) => {
      const g = c.createLinearGradient(-14, 0, 4, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(1, 'rgba(255,255,255,1)');
      line(
        c,
        [
          [-12, 0],
          [2, 0],
        ],
        3.2,
        g as unknown as string,
      );
    }),
    one('cut', [-34, -6, 34, 6], (c) => {
      const g = c.createLinearGradient(-32, 0, 32, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.5, 'rgba(255,255,255,1)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(-32, 0);
      c.quadraticCurveTo(0, -5, 32, 0);
      c.quadraticCurveTo(0, 5, -32, 0);
      c.fill();
    }),
    one(
      'strip',
      [0, -22, 128, 22],
      (c) => {
        const g = c.createLinearGradient(0, 0, 128, 0);
        g.addColorStop(0, 'rgba(255,255,255,0.55)');
        g.addColorStop(1, 'rgba(255,255,255,0.04)');
        c.fillStyle = g;
        c.fillRect(0, -20, 128, 40);
      },
      1,
    ),
    one('px', square(3), (c) => {
      c.fillStyle = '#fff';
      c.fillRect(-3, -3, 6, 6);
    }),
  ];
}

const pause = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

/** Kareleri raflara dizip çizer; yavaş telefonda ekran donmasın diye arada nefes alır. */
async function pack(
  scene: Phaser.Scene,
  key: string,
  h: number,
  list: Job[],
  onStep: (k: number) => void,
): Promise<void> {
  const tex = scene.textures.createCanvas(key, SIZE, h);
  if (!tex) return;
  const ctx = tex.getContext();
  const size = (j: Job): [number, number] => [
    Math.ceil((j.box[2] - j.box[0]) * j.scale) + 2,
    Math.ceil((j.box[3] - j.box[1]) * j.scale) + 2,
  ];
  const order = [...list].sort((a, b) => size(b)[1] - size(a)[1]);
  let x = 0;
  let y = 0;
  let row = 0;
  let last = performance.now();
  for (let i = 0; i < order.length; i++) {
    const j = order[i];
    const [w, hh] = size(j);
    if (x + w > SIZE) {
      x = 0;
      y += row;
      row = 0;
    }
    if (y + hh > h) throw new Error(`Atlas doldu: ${j.name}`);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, hh);
    ctx.clip();
    ctx.translate(x + 1 - j.box[0] * j.scale, y + 1 - j.box[1] * j.scale);
    ctx.scale(j.scale, j.scale);
    j.paint(ctx);
    ctx.restore();
    const f = tex.add(j.name, 0, x, y, w, hh);
    if (f) {
      f.customPivot = true;
      f.pivotX = (1 - j.box[0] * j.scale) / w;
      f.pivotY = (1 - j.box[1] * j.scale) / hh;
    }
    SCALE[j.name] = 1 / j.scale;
    HOME[j.name] = key;
    x += w;
    row = Math.max(row, hh);
    if (performance.now() - last > 24) {
      onStep((i + 1) / order.length);
      await pause();
      last = performance.now();
    }
  }
  tex.refresh();
}

/** `onProgress` 0..1. */
export async function buildAtlas(scene: Phaser.Scene, onProgress: (k: number) => void): Promise<void> {
  await pack(scene, ATLAS, SIZE, jobs(), (k) => onProgress(k * 0.6));
  await pack(scene, BOSS_ATLAS, SIZE / 2, bossJobs(), (k) => onProgress(0.6 + k * 0.4));
}

/** Karenin 1 dünya birimi = 1 piksel olması için gereken ölçek */
export const SCALE: Record<string, number> = {};
/** Karenin bulunduğu doku */
export const HOME: Record<string, string> = {};
