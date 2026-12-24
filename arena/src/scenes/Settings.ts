import Phaser from 'phaser';
import { setAudio } from '../audio';
import { CSS, VIEW } from '../config';
import { getLang, LANG_NAMES, LANGS, setLang, t } from '../i18n';
import { persist, save } from '../save';
import { backdrop, type Backdrop } from '../ui/backdrop';
import { hasFilm } from './Story';
import { button, text } from '../ui/kit';

const cx = VIEW.w / 2;

export class SettingsScene extends Phaser.Scene {
  private bg!: Backdrop;

  constructor() {
    super('Settings');
  }

  create(): void {
    this.bg = backdrop(this, 0.74);
    text(this, cx, 100, t('menu.settings'), 44, CSS.cyan, { title: true, stroke: 7, max: 480 });
    (['sfx', 'music', 'shake'] as const).forEach((k, i) => {
      const label = t(k === 'sfx' ? 'set.sound' : k === 'music' ? 'set.music' : 'set.shake');
      button(
        this,
        cx,
        200 + i * 74,
        380,
        62,
        `${label}   ${save[k] ? '✓' : '✕'}`,
        () => {
          save[k] = !save[k];
          setAudio(save.sfx, save.music);
          persist();
          this.scene.restart();
        },
        { tone: save[k] ? 'cyan' : 'dim', size: 22 },
      );
    });
    text(this, cx, 446, t('set.lang'), 24, CSS.ink, { title: true });
    LANGS.forEach((l, i) => {
      button(
        this,
        cx + ((i % 3) - 1) * 168,
        506 + Math.floor(i / 3) * 70,
        158,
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
        cx,
        744,
        380,
        58,
        t('set.story'),
        () => this.scene.start('Story', { kind: 'intro', next: 'Settings' }),
        { tone: 'gold', size: 21 },
      );
    button(this, cx, 830, 300, 64, t('set.back'), () => this.scene.start('Menu'), { size: 24 });
    this.input.keyboard?.once('keydown-ESC', () => this.scene.start('Menu'));
  }

  update(time: number): void {
    this.bg.update(time / 1000);
  }
}
