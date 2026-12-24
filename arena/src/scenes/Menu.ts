import Phaser from 'phaser';
import { setMood } from '../audio';
import { CSS, FORGE, forgeCost, VIEW } from '../config';
import { t } from '../i18n';
import { save } from '../save';
import { KeyView } from '../ui/KeyView';
import { button, icon, plate, text } from '../ui/kit';
import { Motes, Vista } from '../ui/Vista';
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
  if (save.seen) scene.scene.start('Run');
  else scene.scene.start('Story', { kind: 'intro', next: 'Run' });
}

export class MenuScene extends Phaser.Scene {
  private vista!: Vista;
  private hero!: KeyView;
  private fire!: Motes;

  constructor() {
    super('Menu');
  }

  create(): void {
    setMood('menu');
    this.cameras.main.fadeIn(260, 4, 5, 11);
    let w0 = view.w;
    uiCamera(this, (w) => {
      // Manzara ekran genişliğine göre kurulur: ekran dönünce baştan
      if (w !== w0) this.scene.restart();
      w0 = w;
    });
    this.vista = new Vista(this, 'night', -20);
    this.hero = new KeyView(this, cx - 2, 432, 0.98);
    this.fire = new Motes(this, 26, 0xff9a4a, 0, 42);

    const shade = this.add.graphics();
    shade.fillGradientStyle(0x04050b, 0x04050b, 0x04050b, 0x04050b, 0, 0, 0.95, 0.95);
    shade.fillRect(cx - 1000, 560, 2000, 190);
    shade.fillStyle(0x04050b, 0.95).fillRect(cx - 1000, 750, 2000, 240);
    shade.fillGradientStyle(0x04050b, 0x04050b, 0x04050b, 0x04050b, 0.86, 0.86, 0, 0);
    shade.fillRect(cx - 1000, -10, 2000, 250);

    // Başlık
    const top = 88 + safeTop();
    const title = text(this, cx, top, 'SHADOWFALL', 62, '#eafcff', { title: true, stroke: 9 });
    title.setShadow(0, 0, '#1fc8ff', 22, true, true);
    if (title.width > VIEW.w - 24) title.setScale((VIEW.w - 24) / title.width);
    text(this, cx, top + 50, 'A  R  E  N  A', 28, CSS.gold, { title: true, stroke: 7 });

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

    const go = button(this, cx, 772, 380, 84, t('menu.play'), () => startRun(this), { size: 36 });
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
    this.input.keyboard?.once('keydown-ENTER', () => startRun(this));
    this.input.keyboard?.once('keydown-SPACE', () => startRun(this));
  }

  update(time: number, ms: number): void {
    const s = time / 1000;
    const dt = Math.min(ms, 60) / 1000;
    this.vista.update(s, dt, 0, 1, 40);
    this.vista.orbAt(cx + 34, 300, 1.2);
    this.hero.update(s, 1);
    this.fire.update(s, dt);
  }
}
