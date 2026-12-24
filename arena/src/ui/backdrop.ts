import Phaser from 'phaser';
import { FLAME_FRAMES, SCALE } from '../art/atlas';
import { HD, TEX } from '../art/scenery';
import { VIEW } from '../config';
import { icon } from './kit';
import { uiCamera } from './view';

const cx = VIEW.w / 2;

export interface Backdrop {
  sigil: Phaser.GameObjects.Image;
  update(t: number): void;
}

/** Menülerin arkasındaki arena: duvar, kapı, zemin, rün çemberi, iki meşale. `dark` ek karartma. */
export function backdrop(scene: Phaser.Scene, dark = 0): Backdrop {
  const wallY = 432;
  scene.add.tileSprite(cx, wallY + 320, 1800, 640, TEX.floor).setTileScale(1 / HD);
  const wall = scene.add.tileSprite(cx, wallY - 230 * 0.75, 1800, 230 * 1.5, TEX.top).setTileScale(1.5 / HD);
  wall.tilePositionX = 640 * 0.5 - 1800 / 1.5 / 2 + 160;
  scene.add.rectangle(cx, 20, 1800, 80, 0x05060c);
  scene.add
    .image(cx, wallY, TEX.gate)
    .setOrigin(0.5, 1)
    .setScale(1.55 / HD);
  const sig = (key: string): Phaser.GameObjects.Image =>
    scene.add.image(cx, 640, key).setScale(1.42 / 1.75, 0.62 / 1.75);
  sig(TEX.sigil).setAlpha(0.8);
  const shade = scene.add.graphics();
  shade.fillGradientStyle(0x04050b, 0x04050b, 0x04050b, 0x04050b, 0.15, 0.15, 0.86, 0.86);
  shade.fillRect(cx - 900, wallY, 1800, 560);
  shade.fillGradientStyle(0x04050b, 0x04050b, 0x04050b, 0x04050b, 0.92, 0.92, 0, 0);
  shade.fillRect(cx - 900, 0, 1800, 300);
  const lit = sig(TEX.sigilLit).setBlendMode(Phaser.BlendModes.ADD);
  const glow = (x: number, y: number, k: number, tint: number, a: number): Phaser.GameObjects.Image =>
    icon(scene, x, y, 'light', k).setTint(tint).setAlpha(a).setBlendMode(Phaser.BlendModes.ADD);
  const gate = glow(cx, wallY - 20, 2.4, 0xff4a22, 0.5);
  const flames = [-1, 1].map((d) => {
    const x = cx + d * 214;
    const l = glow(x, 540, 2.3, 0xff8a2e, 0.6);
    icon(scene, x, 612, 'brazier', 1.9);
    return { l, f: icon(scene, x, 612 - 42 * 1.9, 'flame_0', 1.9) };
  });
  const vig = scene.add.image(cx, VIEW.h / 2, TEX.vignette);
  const d = dark > 0 ? scene.add.rectangle(cx, VIEW.h / 2, 1800, VIEW.h, 0x04050b, dark) : null;
  void d;
  uiCamera(scene, (w) => vig.setDisplaySize(w + 4, VIEW.h + 4));
  return {
    sigil: lit,
    update(t) {
      lit.setAlpha(0.55 + 0.2 * Math.sin(t * 1.7));
      gate.setAlpha(0.45 + 0.12 * Math.sin(t * 2.6));
      flames.forEach(({ l, f }, i) => {
        f.setFrame(`flame_${Math.floor(t * 11 + i * 3) % FLAME_FRAMES}`).setScale(SCALE.flame_0 * 1.9);
        l.setAlpha(0.55 + 0.09 * Math.sin(t * 9 + i * 2) * Math.sin(t * 5.1 + i));
      });
    },
  };
}
