import Phaser from 'phaser';

/** Fontları bekler (Cinzel yerel paketlenmiştir; ağ gerekmez), sonra Preload'a geçer. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    const go = (): void => {
      this.scene.start('Preload');
    };
    if (typeof document !== 'undefined' && document.fonts?.load) {
      const wait = Promise.all([
        document.fonts.load('600 24px Cinzel'),
        document.fonts.load('800 24px Cinzel'),
      ]);
      const timeout = new Promise<void>((r) => setTimeout(r, 2500));
      Promise.race([wait, timeout]).then(go, go);
    } else {
      go();
    }
  }
}
