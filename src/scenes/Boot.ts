import Phaser from 'phaser';
import { initSave } from '../meta/save';
import { readNativeSave, writeNativeSave } from '../native';

/** Türkçe harfler fontun ayrı (latin-ext) parçasındadır; adıyla istenmezse yüklenmeden çizilir. */
const GLYPHS = 'AaĞğŞşİıÇçÖöÜü';

/** Fontları bekler (Cinzel yerel paketlenmiştir; ağ gerekmez), sonra Preload'a geçer. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    const go = (): void => {
      void readNativeSave().then((txt) => {
        initSave(txt, writeNativeSave);
        this.scene.start('Preload');
      });
    };
    if (typeof document !== 'undefined' && document.fonts?.load) {
      const wait = Promise.all([
        document.fonts.load('600 24px Cinzel', GLYPHS),
        document.fonts.load('800 24px Cinzel', GLYPHS),
      ]);
      const timeout = new Promise<void>((r) => setTimeout(r, 2500));
      Promise.race([wait, timeout]).then(go, go);
    } else {
      go();
    }
  }
}
