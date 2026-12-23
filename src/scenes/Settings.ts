import Phaser from 'phaser';
import { groundKey } from '../art';
import { setAudio } from '../audio';
import { CSS, VIEW } from '../config';
import { getLang, LANG_NAMES, LANGS, setLang, t } from '../i18n';
import { persist, save } from '../meta/save';
import { fit, makeButton, textStyle } from '../ui/Button';
import { tele } from '../telemetry';
import { backdrop } from '../ui/screen';

/** Dil, ses ve müzik ayarları. */
export class SettingsScene extends Phaser.Scene {
  constructor() {
    super('Settings');
  }

  create(): void {
    const cx = VIEW.w / 2;
    backdrop(this, groundKey(save.chapters.selected), 0.62);
    const title = { ...textStyle(42, CSS.gold, true), stroke: '#000', strokeThickness: 5 };
    fit(this.add.text(cx, 130, t('set.title'), title).setOrigin(0.5), VIEW.w - 40);

    const s = save.settings;
    (['sfx', 'music'] as const).forEach((k, i) => {
      makeButton(
        this,
        cx + (i === 0 ? -122 : 122),
        250,
        `${t(k === 'sfx' ? 'set.sound' : 'set.music')}  ${s[k] ? '✓' : '✕'}`,
        () => {
          s[k] = !s[k];
          setAudio(s.sfx, s.music);
          persist();
          this.scene.restart();
        },
        { w: 228, h: 70, tone: s[k] ? 'shadow' : 'dim' },
      );
    });

    LANGS.forEach((l, i) => {
      makeButton(
        this,
        cx + ((i % 3) - 1) * 166,
        390 + Math.floor(i / 3) * 90,
        LANG_NAMES[l],
        () => {
          s.lang = l;
          setLang(l);
          persist();
          this.scene.restart();
        },
        { w: 154, h: 74, fontSize: 21, tone: l === getLang() ? 'gold' : 'dim' },
      );
    });

    // Sayaçların çalıştığı web sürümünde ne sayıldığı açıkça yazsın
    if (tele.status !== 'none') {
      makeButton(this, cx, 700, t('set.privacy'), () => window.open('privacy.html', '_blank', 'noopener'), {
        w: 228,
        h: 56,
        fontSize: 18,
        tone: 'dim',
      });
    }

    makeButton(this, 56, 905, '‹', () => this.scene.start('Menu'), { w: 80, h: 70, fontSize: 36 });
    this.input.keyboard?.once('keydown-ESC', () => this.scene.start('Menu'));
  }
}
