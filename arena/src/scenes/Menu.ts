import Phaser from 'phaser';
import { setMood } from '../audio';
import { CSS, FORGE, forgeCost, VIEW } from '../config';
import { t } from '../i18n';
import { save } from '../save';
import { button, icon, plate, text } from '../ui/kit';
import { Motes, Night, Stand } from '../ui/Night';
import { hasFilm, warmFilm } from './Story';
import { fmt, isTouch, safeTop, uiCamera, view } from '../ui/view';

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

/** Koşuya başla; hikâye hiç izlenmediyse önce o oynar. */
export function startRun(scene: Phaser.Scene): void {
  if (save.film || !hasFilm('intro')) scene.scene.start('Run');
  else scene.scene.start('Story', { kind: 'intro', next: 'Run' });
}

export class MenuScene extends Phaser.Scene {
  private night!: Night;
  private hero!: Stand;
  private fire!: Motes;

  constructor() {
    super('Menu');
  }

  create(): void {
    setMood('menu');
    if (!save.film) warmFilm('intro');
    this.cameras.main.fadeIn(260, 4, 5, 11);
    const size = view.w * view.h;
    uiCamera(this, (w, h) => {
      // Manzara ekranın ölçüsüne göre kurulur: ekran dönünce baştan
      if (w * h !== size) this.scene.restart();
    });
    // Uzun ekranda alttaki grup aşağı iner, şövalye büyür
    const low = view.bottom - VIEW.h;
    this.night = new Night(this, -20);
    this.hero = new Stand(this, cx, view.bottom - 2, 452 + low * 0.7, -10);
    this.fire = new Motes(this, 26, 0xff9a4a, 0, 42);

    const shade = this.add.graphics();
    shade.fillGradientStyle(0x04050b, 0x04050b, 0x04050b, 0x04050b, 0, 0, 0.95, 0.95);
    shade.fillRect(cx - 1000, 560 + low, 2000, 190);
    shade.fillStyle(0x04050b, 0.95).fillRect(cx - 1000, 750 + low, 2000, 240);
    shade.fillGradientStyle(0x04050b, 0x04050b, 0x04050b, 0x04050b, 0.86, 0.86, 0, 0);
    shade.fillRect(cx - 1000, view.top - 10, 2000, 250);

    // Başlık
    const top = 88 + safeTop();
    const title = text(this, cx, top, 'SHADOWFALL', 62, '#eafcff', { title: true, stroke: 9 });
    title.setShadow(0, 0, '#1fc8ff', 22, true, true);
    if (title.width > VIEW.w - 24) title.setScale((VIEW.w - 24) / title.width);
    text(this, cx, top + 50, 'A  R  E  N  A', 28, CSS.gold, { title: true, stroke: 7 });

    const b = save.best;
    if (save.runs > 0) {
      const s = text(this, cx, 704 + low, t('menu.best', { t: fmt(b.t), k: b.kills }), 17, CSS.ink, {
        stroke: 5,
        max: 460,
      });
      if (save.champ > 0)
        text(this, cx, s.y - 26, t('menu.champ', { n: save.champ }), 16, CSS.gold, { stroke: 5, max: 460 });
    } else
      text(this, cx, 706 + low, t(isTouch() ? 'menu.hintTouch' : 'menu.hintKeys'), 16, CSS.ink, {
        stroke: 5,
        max: 510,
      });

    // İlk koşu doğrudan başlar; sonrasında yer ve mod seçilir
    const fight = (): void => {
      if (save.runs === 0) startRun(this);
      else this.scene.start('Modes');
    };
    const go = button(this, cx, 772 + low, 380, 84, t('menu.play'), fight, { size: 36 });
    this.tweens.add({ targets: go, scale: 1.035, duration: 720, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const f = button(this, cx - 98, 874 + low, 184, 64, t('menu.forge'), () => this.scene.start('Forge'), {
      tone: 'gold',
      size: 20,
    });
    if (canForge()) f.add(this.add.circle(84, -26, 8, 0xff3d4e).setStrokeStyle(2, 0xffffff));
    button(this, cx + 98, 874 + low, 184, 64, t('menu.settings'), () => this.scene.start('Settings'), {
      tone: 'dim',
      size: 20,
    });
    purse(this);
    this.input.keyboard?.once('keydown-ENTER', fight);
    this.input.keyboard?.once('keydown-SPACE', fight);
  }

  update(time: number, ms: number): void {
    const s = time / 1000;
    const dt = Math.min(ms, 60) / 1000;
    this.night.update(s, 10 * Math.sin(s * 0.23));
    this.hero.update(dt);
    this.fire.update(s, dt);
  }
}
