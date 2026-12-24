import Phaser from 'phaser';
import { SCALE } from '../art/atlas';
import { play, setMood } from '../audio';
import { CARDS, CSS, VIEW } from '../config';
import { t } from '../i18n';
import type { RunResult } from '../save';
import { backdrop, type Backdrop } from '../ui/backdrop';
import { button, icon, plate, text } from '../ui/kit';
import { fmt } from '../ui/view';
import { KIND } from './Hud';
import { canForge } from './Menu';

const cx = VIEW.w / 2;

export class ResultsScene extends Phaser.Scene {
  private bg!: Backdrop;

  constructor() {
    super('Results');
  }

  create(d: { run: RunResult; record: boolean; picks: number[]; boss: number }): void {
    const { run: r } = d;
    setMood('menu');
    this.bg = backdrop(this, 0.62);
    this.cameras.main.fadeIn(300, 4, 5, 11);
    if (r.champion) this.time.delayedCall(250, () => play('champion'));
    const gold$ = r.champion || r.done;
    const title = r.done ? 'hud.timeup' : r.champion ? 'res.champ' : 'res.dead';
    text(this, cx, 116, t(title), 50, gold$ ? CSS.gold : CSS.blood, {
      title: true,
      stroke: 8,
      max: VIEW.w - 40,
    });
    text(this, cx, 66, t(`mode.${r.mode}`), 18, CSS.dim, { title: true, stroke: 5 });
    if (d.record) text(this, cx, 172, t('res.record'), 21, CSS.gold, { stroke: 5 });

    // Modun ölçüsü büyük, gerisi üç kutuda
    const all = {
      time: ['res.time', fmt(r.t)],
      kills: ['res.kills', String(r.kills)],
      level: ['res.level', String(r.lv)],
      combo: ['res.combo', String(r.combo)],
      boss: ['res.bosses', String(r.bosses)],
    } as const;
    const [big, ...boxes] = {
      war: [all.time, all.kills, all.level, all.combo],
      boss: [all.boss, all.time, all.kills, all.level],
      fury: [all.kills, all.time, all.level, all.combo],
    }[r.mode];
    text(this, cx, 236, big[1], 72, '#ffffff', { title: true, stroke: 8 });
    text(this, cx, 286, t(big[0]), 16, CSS.dim, { stroke: 4 });
    boxes.forEach(([k, v], i) => {
      const x = cx + (i - 1) * 164;
      const g = this.add.graphics();
      plate(g, x - 76, 318, 152, 84, 0x0b0f1e, 0x3a4470, { cut: 10, alpha: 0.9 });
      text(this, x, 348, v, 31, CSS.ink, { title: true });
      text(this, x, 382, t(k), 14, CSS.dim, { max: 140 });
    });

    // Altın sayacı
    const g = this.add.graphics();
    plate(g, cx - 150, 428, 300, 76, 0x2a1d0f, 0xe9b64f, { cut: 12, alpha: 0.94 });
    text(this, cx, 450, t('res.gold'), 15, '#ffdf9a', { max: 270 });
    const gold = text(this, cx + 14, 478, '0', 30, CSS.gold, { title: true });
    const ic = icon(this, cx - 30, 478, 'gem_3', 1.5);
    const place = (): void => void ic.setX(cx - gold.width / 2 - 10);
    const n = { v: 0 };
    this.tweens.add({
      targets: n,
      v: r.gold,
      delay: 350,
      duration: 700,
      ease: 'Cubic.out',
      onUpdate: () => {
        gold.setText(String(Math.round(n.v)));
        place();
        play('coin');
      },
    });
    place();

    // Bu koşunun güçleri
    const own = CARDS.map((c, i) => [c, d.picks[i]] as const).filter(([, k]) => k > 0);
    const cols = Math.min(8, Math.max(own.length, 1));
    own.forEach(([c, k], i) => {
      const x = cx + ((i % cols) - (Math.min(cols, own.length - Math.floor(i / cols) * cols) - 1) / 2) * 62;
      const y = 556 + Math.floor(i / cols) * 62;
      const q = this.add.graphics();
      plate(q, x - 27, y - 27, 54, 54, 0x0b0f1e, KIND[c.kind][0], { cut: 7, line: 1.5 });
      this.add.existing(icon(this, x, y - 2, `ic_${c.id}`, 0.68)).setScale(SCALE[`ic_${c.id}`] * 0.68);
      text(this, x + 18, y + 18, String(k), 14, '#fff', { stroke: 4 });
    });

    button(this, cx, 730, 380, 80, t('res.again'), () => this.scene.start('Run'), {
      size: 30,
      wait: 0.6,
    });
    const f = button(this, cx - 98, 830, 184, 62, t('menu.forge'), () => this.scene.start('Forge'), {
      tone: 'gold',
      size: 20,
      wait: 0.6,
    });
    if (canForge()) f.add(this.add.circle(84, -25, 8, 0xff3d4e).setStrokeStyle(2, 0xffffff));
    button(this, cx + 98, 830, 184, 62, t('res.menu'), () => this.scene.start('Menu'), {
      tone: 'dim',
      size: 20,
      wait: 0.6,
    });
    this.time.delayedCall(600, () => {
      this.input.keyboard?.once('keydown-ENTER', () => this.scene.start('Run'));
      this.input.keyboard?.once('keydown-SPACE', () => this.scene.start('Run'));
    });
  }

  update(time: number): void {
    this.bg.update(time / 1000);
  }
}
