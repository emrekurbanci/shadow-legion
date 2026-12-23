import Phaser from 'phaser';
import { setAudio } from '../audio';
import { readRival, submitBest } from '../board';
import { getLang, initLang } from '../i18n';
import { initSave, save } from '../meta/save';
import { readNativeSave, writeNativeSave } from '../native';
import { startTelemetry } from '../telemetry';

/** Türkçe harfler fontun ayrı (latin-ext) parçasındadır; adıyla istenmezse yüklenmeden çizilir. */
const GLYPHS = 'AaĞğŞşİıÇçÖöÜüÉéÈèÀàÊêÎîŒœÑñÁáÍíÓóÚúÙùÌìÒò¡';

/** Fontları bekler (Cinzel yerel paketlenmiştir; ağ gerekmez), sonra Preload'a geçer. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    const go = (): void => {
      void readNativeSave().then((txt) => {
        initSave(txt, writeNativeSave);
        initLang(save.settings.lang);
        setAudio(save.settings.sfx, save.settings.music);
        startTelemetry(getLang());
        readRival();
        // Geçen sefer bağlantı yoktuysa rekor şimdi tabloya gider
        void submitBest();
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
