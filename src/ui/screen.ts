import type Phaser from 'phaser';
import { TEX } from '../art';
import { VIEW } from '../config';

/** Arka planların genişliği: en geniş ekrandan (16:9) büyük */
export const MAX_W = 1800;

/** Yükseklik hep 960; genişlik ekrana göre 540 (telefon) ile 1707 (16:9 bilgisayar) arası. */
export function screenWidth(w: number, h: number): number {
  return Math.round(Math.max(VIEW.w, Math.min(1707, (VIEW.h * w) / Math.max(1, h))));
}

/** WebGL yoksa Phaser Canvas'a düşer; orada resimler renklendirilemez (tint yok). */
export function noTint(scene: Phaser.Scene): boolean {
  return scene.game.renderer.type === 1; // Phaser.CANVAS
}

/** Dokunmatik mi (telefon/tablet), fare-klavye mi? Yalnızca ipucu metni için. */
export function isTouch(): boolean {
  return typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
}

/**
 * Arayüz 540 birimlik ortalanmış sütunda çizilir; geniş ekranda kamera kaydırılır.
 * `onWidth` açılışta ve pencere boyutu değişince çağrılır.
 */
export function centerColumn(scene: Phaser.Scene, onWidth?: (w: number) => void): void {
  const apply = (): void => {
    const w = scene.scale.gameSize.width;
    scene.cameras.main.scrollX = -(w - VIEW.w) / 2;
    onWidth?.(w);
  };
  apply();
  scene.scale.on('resize', apply);
  scene.events.once('shutdown', () => scene.scale.off('resize', apply));
}

/** Tam ekran taş zemin + kenar karartması. */
export function backdrop(scene: Phaser.Scene, key: string, dark = 0): Phaser.GameObjects.TileSprite {
  const cx = VIEW.w / 2;
  const cy = VIEW.h / 2;
  const ground = scene.add.tileSprite(cx, cy, MAX_W, VIEW.h, key);
  if (dark > 0) scene.add.rectangle(cx, cy, MAX_W, VIEW.h, 0x07050b, dark);
  const v = scene.add.image(cx, cy, TEX.vignette);
  centerColumn(scene, (w) => v.setDisplaySize(w + 2, VIEW.h));
  return ground;
}
