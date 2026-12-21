import Phaser from 'phaser';
import { generateAllTextures } from '../art';
import { params } from '../params';

/** Tüm dokuları kodla üretir (dış asset yok), ardından Menü'ye (veya autostart ile Run'a) geçer. */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('Preload');
  }

  create(): void {
    generateAllTextures(this);
    this.scene.start(params.autostart ? 'Run' : 'Menu');
  }
}
