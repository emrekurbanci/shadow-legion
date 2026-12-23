import Phaser from 'phaser';

export type G = Phaser.GameObjects.Graphics;

export function newGraphics(scene: Phaser.Scene): G {
  return scene.make.graphics({ x: 0, y: 0 }, false) as G;
}

/** Çizimi dokuya çevirir ve Graphics'i yok eder. */
export function bake(g: G, key: string, w: number, h: number): void {
  g.generateTexture(key, w, h);
  g.destroy();
}
