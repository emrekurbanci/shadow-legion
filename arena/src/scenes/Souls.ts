import Phaser from 'phaser';
import { portrait } from '../art/film';
import { play } from '../audio';
import { BOSS_IDS, CSS, SOUL_NEED, SOULS, soulLevel, VIEW, type BossId } from '../config';
import { t } from '../i18n';
import { soulSlots } from '../meta/goals';
import { persist, save } from '../save';
import { backdrop, type Backdrop } from '../ui/backdrop';
import { backButton, onTap, plate, style, text, wrap } from '../ui/kit';

const H = 170;

/** Boss ruhları: devrilen her boss'un gücü kuşanılır. */
export class SoulsScene extends Phaser.Scene {
  private bg!: Backdrop;

  constructor() {
    super('Souls');
  }

  create(): void {
    this.bg = backdrop(this, 0.72);
    const slots = soulSlots(save);
    const { cx, wide } = VIEW;
    text(this, cx, wide ? 40 : 62, t('souls.title'), wide ? 36 : 40, CSS.violet, {
      title: true,
      stroke: 7,
      max: 470,
    });
    text(this, cx, wide ? 76 : 104, t('souls.sub'), 16, CSS.ink, { stroke: 4, max: 500 });
    text(
      this,
      cx,
      wide ? 100 : 128,
      slots < 2 ? t('souls.slot2') : t('souls.slots', { a: save.worn.length, b: slots }),
      14.5,
      CSS.gold,
      { stroke: 4, max: 500 },
    );
    BOSS_IDS.forEach((id, i) => this.cell(id, i));
    backButton(this, t('set.back'), 896, () => this.scene.start('Menu'), { h: 58 });
    this.input.keyboard?.once('keydown-ESC', () => this.scene.start('Menu'));
  }

  private cell(id: BossId, i: number): void {
    const { cx, wide } = VIEW;
    const cols = wide ? 4 : 2;
    const W = wide ? 230 : 252;
    const x = cx + ((i % cols) - (cols - 1) / 2) * (W + 9);
    const y = (wide ? 222 : 236) + Math.floor(i / cols) * (H + (wide ? 16 : 9));
    const kills = save.souls[id] ?? 0;
    const lv = soulLevel(kills);
    const on = save.worn.includes(id);
    const g = this.add.graphics();
    plate(g, -W / 2, -H / 2, W, H, on ? 0x1d1038 : 0x0d1122, on ? 0xc79bff : lv ? 0x5a4a8a : 0x2c3358, {
      cut: 12,
      alpha: 0.96,
      line: on ? 3 : 1.5,
    });
    plate(g, -W / 2 + 11, -H / 2 + 11, 74, 74, 0x05060c, on ? 0xc79bff : 0x39406a, { cut: 8 });
    const im = portrait(this, id, 70).setPosition(-W / 2 + 48, -H / 2 + 48);
    // Devrilmemiş boss karaltı olarak durur
    if (!lv) im.setTint(0x20264a).setTintMode(Phaser.TintModes.MULTIPLY).setAlpha(0.85);
    const c = this.add.container(x, y, [g, im]);
    c.add(
      text(this, -W / 2 + 96, -H / 2 + 26, t(`boss.${id}`), 17, lv ? '#ffffff' : CSS.dim, {
        title: true,
        ox: 0,
        max: W - 106,
      }),
    );
    // Seviye: üç taş
    const pips = this.add.graphics();
    for (let k = 0; k < SOUL_NEED.length; k++) {
      const px = -W / 2 + 104 + k * 22;
      const py = -H / 2 + 52;
      const q = [
        [0, -8],
        [8, 0],
        [0, 8],
        [-8, 0],
      ].map(([a, b]) => new Phaser.Math.Vector2(px + a, py + b));
      pips.fillStyle(k < lv ? 0xc79bff : 0x232a48, 1).fillPoints(q, true);
    }
    c.add(pips);
    const need = SOUL_NEED[lv];
    if (lv > 0 && need)
      c.add(
        text(this, W / 2 - 12, -H / 2 + 52, t('souls.next', { n: need - kills }), 12.5, CSS.dim, {
          ox: 1,
          max: 76,
        }),
      );
    const { v, w } = SOULS[id];
    const at = Math.max(0, lv - 1);
    c.add(
      this.add
        .text(
          -W / 2 + 13,
          -H / 2 + 92,
          lv ? t(`soul.${id}`, { v: v[at], w: w?.[at] ?? 0 }) : t('souls.lock'),
          {
            ...style(13.5, lv ? CSS.ink : CSS.dim),
            fontStyle: '500',
            wordWrap: wrap(W - 26),
          },
        )
        .setOrigin(0, 0),
    );
    if (!lv) return;
    c.add(
      text(
        this,
        W / 2 - 14,
        H / 2 - 16,
        on ? t('souls.worn') : t('souls.wear'),
        13.5,
        on ? CSS.violet : CSS.gold,
        {
          ox: 1,
          max: 150,
        },
      ),
    );
    c.setSize(W, H).setInteractive({ useHandCursor: true });
    onTap(
      c,
      () => {
        if (on) save.worn = save.worn.filter((q) => q !== id);
        else {
          save.worn.push(id);
          // Yuva doluysa en eskisi çıkar
          while (save.worn.length > soulSlots(save)) save.worn.shift();
        }
        persist();
        play(on ? 'click' : 'goal');
        this.scene.restart();
      },
      { press: 0.97, drift: 40 },
    );
  }

  update(time: number): void {
    this.bg.update(time / 1000);
  }
}
