import type Phaser from 'phaser';
import { ARMS, paintArm } from '../hero3d/arms';
import { CARDS } from '../config';
import { beam, cold, crack, hook, link, MENU_ICONS, orb, rock, slit, web } from './hazards';
import { bolt, chest, coin, crystal, healOrb, ICONS, shard, softDot, star } from './items';
import { FRAMES, foreArm, heroine, poseOf, upperArm, type Mode } from './heroine';
import { ula } from './ula';
import { line, oval, TAU, type Ctx } from './pen';

/** Dünyadaki her şey tek dokuda: yüzlerce düşman tek çizim çağrısında birleşir. */
export const ATLAS = 'sfa';
const SIZE = 2048;

export const FLAME_FRAMES = 12;
export const BALL_FRAMES = 8;

type Box = readonly [x0: number, y0: number, x1: number, y1: number];
interface Job {
  name: string;
  /** Dünya biriminde çizim alanı; (0,0) sprite'ın tutunma noktası */
  box: Box;
  scale: number;
  paint: (ctx: Ctx) => void;
}

const square = (r: number): Box => [-r, -r, r, r];

/** Önceden boyanmış parça: resmin (x,y,w,h) bölgesi, (ax,ay) tutunma noktası, `k` piksel/birim. */
const cut = (
  name: string,
  im: CanvasImageSource,
  [x, y, w, h]: readonly number[],
  ax: number,
  ay: number,
  k: number,
): Job => ({
  name,
  box: [-ax / k, -ay / k, (w - ax) / k, (h - ay) / k],
  scale: Math.min(2, k),
  paint: (c) => c.drawImage(im, x, y, w, h, -ax / k, -ay / k, w / k, h / k),
});

/** `props`: alevler, ateş topları ve üç boyutlu meşale (kod: forge3d/arena). `flat`: iki boyutlu yedek şövalye. */
function jobs(props: CanvasImageSource, lamps: CanvasImageSource, flat: boolean): Job[] {
  const blue = cold(props, FLAME_FRAMES * 112, 176);
  const one = (name: string, box: Box, paint: (c: Ctx) => void, scale = 2): Job => ({
    name,
    box,
    scale,
    paint,
  });
  return [
    ...(flat ? (Object.keys(FRAMES) as Mode[]) : []).flatMap((m) =>
      Array.from({ length: FRAMES[m] }, (_, i) =>
        one(`${m}_${i}`, m === 'dash' ? [-38, -78, 50, 7] : [-32, -103, 36, 7], (c) =>
          heroine(c, poseOf(m, i)),
        ),
      ),
    ),
    ...(flat ? [one('arm_u', [-9, -10, 18, 9], upperArm), one('arm_f', [-6, -8, 18, 7], foreArm)] : []),
    ...Array.from({ length: FLAME_FRAMES }, (_, i) =>
      cut(`flame_${i}`, props, [i * 112, 0, 112, 176], 56, 150, 2.7),
    ),
    ...Array.from({ length: BALL_FRAMES }, (_, i) =>
      cut(`ball_${i}`, props, [i * 144, 176, 144, 96], 104, 48, 2.9),
    ),
    ...Array.from({ length: FLAME_FRAMES }, (_, i) =>
      cut(`cold_${i}`, blue, [i * 112, 0, 112, 176], 56, 150, 3.6),
    ),
    cut('brazier', props, [0, 274, 91, 137], 48.5, 116.5, 2),
    cut('brazier_x', props, [95, 274, 91, 137], 48.5, 116.5, 2),
    cut('lantern', lamps, [0, 0, 91, 151], 45.5, 127.5, 2),
    cut('lantern_x', lamps, [95, 0, 116, 125], 34.5, 101.5, 2),
    cut('bowl', lamps, [215, 0, 103, 132], 51.5, 109.5, 2),
    cut('bowl_x', lamps, [322, 0, 103, 132], 51.5, 109.5, 2),
    one('petal', [-7, -5, 7, 5], (c) => {
      const g = c.createLinearGradient(-6, 0, 6, 0);
      g.addColorStop(0, '#f58fb4');
      g.addColorStop(1, '#ffe3ec');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(-6, 0);
      c.bezierCurveTo(-3, -5, 4, -5, 6, -1.4);
      c.lineTo(4.4, 0);
      c.lineTo(6, 1.4);
      c.bezierCurveTo(4, 5, -3, 5, -6, 0);
      c.fill();
    }),
    ...(flat ? [one('ula', [-28, -22, 76, 22], ula)] : []),
    ...(flat ? ARMS : []).map((id) => one(`arm_${id}`, [-38, -42, 78, 58], (c) => paintArm(c, id, 56))),
    one('bolt_0', [-34, -336, 34, 10], (c) => bolt(c, 0), 1.5),
    one('bolt_1', [-34, -336, 34, 10], (c) => bolt(c, 1), 1.5),
    ...CARDS.map((k) => one(`ic_${k.id}`, square(33), (c) => ICONS[k.id](c))),
    ...Object.entries(MENU_ICONS).map(([k, f]) => one(`ic_${k}`, square(33), f)),
    one('ic_heal', square(33), (c) => ICONS.heal(c)),
    one('ic_chest', square(33), (c) => ICONS.chest(c)),
    one('ic_ult', square(33), (c) => ICONS.ult(c)),
    one('ic_boss', square(33), (c) => ICONS.boss(c)),
    one('ic_clock', square(33), (c) => ICONS.clock(c)),
    one('gem_0', [-14, -16, 14, 16], (c) => crystal(c, false)),
    one('gem_1', [-19, -24, 19, 24], (c) => crystal(c, true)),
    one('gem_2', [-21, -20, 21, 21], healOrb),
    one('gem_3', square(12), coin),
    one('gem_4', [-34, -34, 34, 28], chest),
    one('shard', [-16, -24, 16, 22], shard),
    one('orb', square(22), orb),
    one('rock', square(38), rock, 1.6),
    one('link', [-3, -8, 27, 8], link),
    one('hook', [-13, -27, 32, 27], hook),
    // Canavar özü: beyaz; hangi güce gidiyorsa o renge boyanır
    one('ess', square(15), (c) => {
      softDot(c, 15, [
        [0, 0.95],
        [0.34, 0.5],
        [1, 0],
      ]);
      c.fillStyle = '#fff';
      c.beginPath();
      c.moveTo(0, -9);
      c.quadraticCurveTo(1.4, -1.4, 7.5, 0);
      c.quadraticCurveTo(1.4, 1.4, 0, 9);
      c.quadraticCurveTo(-1.4, 1.4, -7.5, 0);
      c.quadraticCurveTo(-1.4, -1.4, 0, -9);
      c.fill();
    }),
    one('web', square(102), web, 1),
    one('crack', square(104), crack, 1),
    one('beam', [0, -26, 128, 26], beam, 0.75),
    one('slit', [-128, -19, 128, 19], slit, 1),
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
    // Yerdeki eşyadan göğe uzanan ışık: dibi dolu, tepesi söner, kenarları yumuşak
    one(
      'ray',
      [-15, -150, 15, 3],
      (c) => {
        const g = c.createLinearGradient(-14, 0, 14, 0);
        for (const [k, a] of [
          [0, 0],
          [0.28, 0.5],
          [0.42, 1],
          [0.58, 1],
          [0.72, 0.5],
          [1, 0],
        ])
          g.addColorStop(k, `rgba(255,255,255,${a})`);
        c.fillStyle = g;
        c.fillRect(-14, -149, 28, 150);
        const v = c.createLinearGradient(0, -149, 0, 2);
        v.addColorStop(0, 'rgba(0,0,0,0)');
        v.addColorStop(0.55, 'rgba(0,0,0,0.62)');
        v.addColorStop(0.95, 'rgba(0,0,0,1)');
        v.addColorStop(1, 'rgba(0,0,0,0.4)');
        c.globalCompositeOperation = 'destination-in';
        c.fillStyle = v;
        c.fillRect(-15, -150, 30, 153);
      },
      1.25,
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
export async function buildAtlas(
  scene: Phaser.Scene,
  flat: boolean,
  onProgress: (k: number) => void,
): Promise<void> {
  const props = scene.textures.get('props').getSourceImage() as HTMLImageElement;
  const lamps = scene.textures.get('lamps').getSourceImage() as HTMLImageElement;
  await pack(scene, ATLAS, flat ? SIZE * 1.25 : SIZE * 0.625, jobs(props, lamps, flat), onProgress);
}

/** Karenin 1 dünya birimi = 1 piksel olması için gereken ölçek */
export const SCALE: Record<string, number> = {};
/** Karenin bulunduğu doku */
export const HOME: Record<string, string> = {};
