import Phaser from 'phaser';
import { HERO, HERO_FRAMES, HERO_K } from '../art/hero';
import { setMood } from '../audio';
import { CSS, FORGE, forgeCost, VIEW } from '../config';
import { t } from '../i18n';
import { save } from '../save';
import { backdrop, type Backdrop } from '../ui/backdrop';
import { button, icon, plate, text } from '../ui/kit';
import { fmt, isTouch, safeTop } from '../ui/view';

const cx = VIEW.w / 2;

/** Alınabilecek kalıcı güç var mı (Demirhane düğmesindeki nokta). */
export const canForge = (): boolean =>
  FORGE.some((f, i) => save.forge[f.id] < f.max && save.gold >= forgeCost(i, save.forge[f.id]));

/** Sağ üstte altın. */
export function purse(scene: Phaser.Scene): Phaser.GameObjects.Text {
  const y = 34 + safeTop();
  const g = scene.add.graphics();
  const tx = text(scene, VIEW.w - 28, y, String(save.gold), 21, CSS.gold, { ox: 1 });
  const w = tx.width + 58;
  plate(g, VIEW.w - 14 - w, y - 19, w, 38, 0x0b0f1e, 0x7a5a24, { cut: 9, alpha: 0.85 });
  icon(scene, VIEW.w - w + 6, y, 'gem_3', 1.25);
  return tx;
}

export class MenuScene extends Phaser.Scene {
  private bg!: Backdrop;
  private hero!: Phaser.GameObjects.Image;
  private blade!: Phaser.GameObjects.Image;

  constructor() {
    super('Menu');
  }

  create(): void {
    setMood('menu');
    this.bg = backdrop(this);
    this.cameras.main.fadeIn(260, 4, 5, 11);

    // Şövalye ve omzuna yaslı Ula
    const K = 3.15;
    icon(this, cx, 652, 'shade', K * 0.9);
    this.blade = this.add
      .image(cx + 46, 652 - 34 * K, 'ula_big')
      .setOrigin(30 / 112, 0.5)
      .setScale(K / HERO_K)
      .setRotation(-0.92);
    this.hero = this.add.image(cx, 652, HERO, 'h0').setScale(K / HERO_K);

    // Başlık
    const top = 96 + safeTop();
    const title = text(this, cx, top, 'SHADOWFALL', 62, '#eafcff', { title: true, stroke: 9 });
    title.setShadow(0, 0, '#1fc8ff', 22, true, true);
    if (title.width > VIEW.w - 24) title.setScale((VIEW.w - 24) / title.width);
    text(this, cx, top + 52, 'A  R  E  N  A', 28, CSS.gold, { title: true, stroke: 7 });

    const b = save.best;
    if (save.runs > 0) {
      const s = text(this, cx, 704, t('menu.best', { t: fmt(b.t), k: b.kills }), 17, CSS.ink, {
        stroke: 5,
        max: 460,
      });
      if (save.champ > 0)
        text(this, cx, s.y - 26, t('menu.champ', { n: save.champ }), 16, CSS.gold, { stroke: 5, max: 460 });
    } else
      text(this, cx, 706, t(isTouch() ? 'menu.hintTouch' : 'menu.hintKeys'), 16, CSS.ink, {
        stroke: 5,
        max: 510,
      });

    const go = button(this, cx, 772, 380, 84, t('menu.play'), () => this.play(), { size: 36 });
    this.tweens.add({ targets: go, scale: 1.035, duration: 720, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const f = button(this, cx - 98, 874, 184, 64, t('menu.forge'), () => this.scene.start('Forge'), {
      tone: 'gold',
      size: 20,
    });
    if (canForge()) f.add(this.add.circle(84, -26, 8, 0xff3d4e).setStrokeStyle(2, 0xffffff));
    button(this, cx + 98, 874, 184, 64, t('menu.settings'), () => this.scene.start('Settings'), {
      tone: 'dim',
      size: 20,
    });
    purse(this);
    this.input.keyboard?.once('keydown-ENTER', () => this.play());
    this.input.keyboard?.once('keydown-SPACE', () => this.play());
  }

  private play(): void {
    this.scene.start('Run');
  }

  update(time: number): void {
    const s = time / 1000;
    this.bg.update(s);
    this.hero.setFrame(`h${Math.floor(s * 3.2) % HERO_FRAMES}`);
    this.blade.setRotation(-0.92 + Math.sin(s * 1.6) * 0.025);
  }
}
