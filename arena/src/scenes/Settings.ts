import Phaser from 'phaser';
import { setAudio } from '../audio';
import { buzz, canBuzz } from '../buzz';
import { CSS, VIEW } from '../config';
import { getLang, LANG_NAMES, LANGS, setLang, t } from '../i18n';
import { persist, save } from '../save';
import { backdrop, type Backdrop } from '../ui/backdrop';
import { hasFilm } from './Story';
import { backButton, button, text } from '../ui/kit';

export class SettingsScene extends Phaser.Scene {
  private bg!: Backdrop;

  constructor() {
    super('Settings');
  }

  create(): void {
    this.bg = backdrop(this, 0.74);
    const { cx, wide } = VIEW;
    // Yatayda iki sütun: solda ayarlar, sağda diller
    const a = wide ? cx - 232 : cx;
    const b = wide ? cx + 232 : cx;
    text(this, cx, wide ? 44 : 100, t('menu.settings'), wide ? 38 : 44, CSS.cyan, {
      title: true,
      stroke: 7,
      max: 480,
    });
    const keys = (['sfx', 'music', 'shake', 'buzz'] as const).filter((k) => k !== 'buzz' || canBuzz());
    const row = keys.length > 3 ? 60 : 74;
    keys.forEach((k, i) => {
      const label = t(
        ({ sfx: 'set.sound', music: 'set.music', shake: 'set.shake', buzz: 'set.buzz' } as const)[k],
      );
      button(
        this,
        a,
        (wide ? 146 : 194) + i * row,
        380,
        row - 10,
        `${label}   ${save[k] ? '✓' : '✕'}`,
        () => {
          save[k] = !save[k];
          setAudio(save.sfx, save.music);
          if (k === 'buzz') buzz(40);
          persist();
          this.scene.restart();
        },
        { tone: save[k] ? 'cyan' : 'dim', size: 22 },
      );
    });
    text(this, b, wide ? 140 : 446, t('set.lang'), 24, CSS.ink, { title: true });
    const step = wide ? 150 : 168;
    LANGS.forEach((l, i) => {
      button(
        this,
        b + ((i % 3) - 1) * step,
        (wide ? 200 : 506) + Math.floor(i / 3) * 70,
        step - 10,
        58,
        LANG_NAMES[l],
        () => {
          save.lang = l;
          setLang(l);
          persist();
          this.scene.restart();
        },
        { tone: l === getLang() ? 'gold' : 'dim', size: 18 },
      );
    });
    if (hasFilm('intro'))
      button(
        this,
        a,
        wide ? 382 : 744,
        380,
        58,
        t('set.story'),
        () => this.scene.start('Story', { kind: 'intro', next: 'Settings' }),
        { tone: 'gold', size: 21 },
      );
    backButton(this, t('set.back'), 830, () => this.scene.start('Menu'), { h: 64, size: 24, tone: 'cyan' });
    this.input.keyboard?.once('keydown-ESC', () => this.scene.start('Menu'));
  }

  update(time: number): void {
    this.bg.update(time / 1000);
  }
}
