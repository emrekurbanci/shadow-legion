import Phaser from 'phaser';
import { FLAME_FRAMES, SCALE } from '../art/atlas';
import { ARENAS } from '../arenas';
import { FLAT, STAGE } from '../art/pictures';
import { TEX } from '../art/scenery';
import { VIEW } from '../config';
import { icon } from './kit';
import { uiCamera, view } from './view';

export interface Backdrop {
  sigil: Phaser.GameObjects.Image;
  update(t: number): void;
}

/** Menülerin arkasındaki arena: üst duvar, kapı, rün çemberi. `dark` ek karartma. */
export function backdrop(scene: Phaser.Scene, dark = 0): Backdrop {
  // Dünyanın (0, -400) noktası ekranın ortasına gelir
  const { cx, cy } = VIEW;
  const u = view.k / view.s;
  const k = Math.max(1.12 / u, (view.w + 30) / STAGE.w, (view.h / 2 + 4) / 470);
  const at = (x: number, y: number): [number, number] => [cx + x * k, cy + (y + 400) * k];
  // Bellekte hangi arena varsa o
  const place = Object.values(ARENAS).find((a) => scene.textures.exists(a.stage)) ?? ARENAS.keep;
  scene.add
    .image(...at(STAGE.x, STAGE.y), place.stage)
    .setOrigin(0)
    .setDisplaySize(STAGE.w * k, STAGE.h * k);
  const lit = scene.add
    .image(...at(0, 0), TEX.sigilLit)
    .setScale(k / 1.75, (k * FLAT) / 1.75)
    .setBlendMode(Phaser.BlendModes.ADD);
  const gate = icon(scene, ...at(0, -650), 'light', 2.4 / u)
    .setTint(place.gate)
    .setBlendMode(Phaser.BlendModes.ADD);
  const walls = place.lamp === 'brazier' ? [-5, -3, -1, 1, 3, 5] : [];
  const flames = walls.map((i) => icon(scene, ...at(i * 100, -736), 'flame_0', k * 0.8));
  const vig = scene.add.image(cx, cy, TEX.vignette);
  // Gündüz arenasında yazılar okunsun diye biraz daha karartılır
  const d = place.bright ? Math.max(0.5, dark + 0.12) : dark;
  if (d > 0) scene.add.rectangle(cx, cy, 2400, 1240, 0x04050b, d);
  uiCamera(scene, (w, h) => vig.setDisplaySize(w + 4, h + 4));
  return {
    sigil: lit,
    update(t) {
      lit.setAlpha(0.55 + 0.2 * Math.sin(t * 1.7));
      gate.setAlpha(0.3 + 0.12 * Math.sin(t * 2.6));
      flames.forEach((f, i) =>
        f.setFrame(`flame_${Math.floor(t * 15 + i * 1.7) % FLAME_FRAMES}`).setScale(SCALE.flame_0 * k * 0.8),
      );
    },
  };
}
