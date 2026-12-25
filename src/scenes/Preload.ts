import Phaser from 'phaser';
import { generateAllTextures } from '../art';
import { boardOn } from '../board';
import { params } from '../params';
import { loaded } from '../portal';

/** Tüm dokuları kodla üretir (dış asset yok), ardından Menü'ye (veya autostart ile Run'a) geçer. */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('Preload');
  }

  create(): void {
    generateAllTextures(this);
    loaded();
    if (params.autostart) this.scene.start('Run', { tower: params.tower });
    else if (params.board && boardOn) this.scene.start('Board', { fresh: true });
    else this.scene.start('Menu');
  }
}
