import type Phaser from 'phaser';
import { generateCharacters } from './characters';
import { generateGround } from './ground';
import { generateItems } from './items';

export { TEX } from './keys';

/** Tüm sprite'lar Preload sahnesinde kodla çizilip dokuya çevrilir. Dış asset yok. */
export function generateAllTextures(scene: Phaser.Scene): void {
  generateCharacters(scene);
  generateItems(scene);
  generateGround(scene);
}
