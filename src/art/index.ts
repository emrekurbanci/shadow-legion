import type Phaser from 'phaser';
import { generateAtlas } from './atlas';
import { generateFont } from './font';
import { generateGround } from './ground';
import { generateUi } from './ui';

export { groundKey } from './ground';
export { ATLAS, FONT_KEY, FR, TEX, WALK_FRAMES } from './keys';

/** Tüm görseller açılışta kodla üretilir. Dış asset yok. */
export function generateAllTextures(scene: Phaser.Scene): void {
  generateAtlas(scene);
  generateFont(scene);
  generateUi(scene);
  generateGround(scene);
}
