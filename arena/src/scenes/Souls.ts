import Phaser from 'phaser';
import { portrait } from '../art/film';
import { play } from '../audio';
import { BOSS_IDS, CSS, isAlly, SOUL_NEED, SOULS, soulLevel, VIEW, type BossId } from '../config';
import { t } from '../i18n';
import { allyOf, soulSlots, trial } from '../meta/goals';
import { canReward, reward } from '../portal';
import { persist, save } from '../save';
import { backdrop, type Backdrop } from '../ui/backdrop';
import { backButton, onTap, plate, style, text, videoButton, wrap } from '../ui/kit';

const H = 178;
const VIOLET = 0xc79bff;
const BLUE = 0x5ad0ff;

/** Boss ruhları: devrilen her boss'un gücü kuşanılır, birinin gölgesi de yanında dövüşür. */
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
    backButton(this, t('set.back'), 922, () => this.scene.start('Menu'), { h: 48 });
    this.input.keyboard?.once('keydown-ESC', () => this.scene.start('Menu'));
  }

  private cell(id: BossId, i: number): void {
    const { cx, wide } = VIEW;
    const cols = wide ? 4 : 2;
    const W = wide ? 230 : 256;
    const x = cx + ((i % cols) - (cols - 1) / 2) * (W + 8);
    const y = (wide ? 214 : 238) + Math.floor(i / cols) * (H + (wide ? 12 : 6));
    const kills = save.souls[id] ?? 0;
    const lv = soulLevel(kills);
    const on = save.worn.includes(id);
    const mate = lv > 0 && !trial.ally && allyOf(save)?.id === id;
    const edge = mate || trial.ally === id ? BLUE : on ? VIOLET : lv ? 0x5a4a8a : 0x2c3358;
    const g = this.add.graphics();
    plate(g, -W / 2, -H / 2, W, H, mate ? 0x0a1a3c : on ? 0x1d1038 : 0x0d1122, edge, {
      cut: 12,
      alpha: 0.96,
      line: on || mate ? 3 : 1.5,
    });
    plate(g, -W / 2 + 10, -H / 2 + 10, 66, 66, 0x05060c, mate ? BLUE : on ? VIOLET : 0x39406a, { cut: 8 });
    const im = portrait(this, id, 62).setPosition(-W / 2 + 43, -H / 2 + 43);
    // Devrilmemiş boss karaltı, gölge olan mavi durur
    if (!lv) im.setTint(0x20264a).setTintMode(Phaser.TintModes.MULTIPLY).setAlpha(0.85);
    else if (mate) im.setTint(0x6ab4ff).setTintMode(Phaser.TintModes.MULTIPLY);
    const c = this.add.container(x, y, [g, im]);
    c.add(
      text(this, -W / 2 + 87, -H / 2 + 26, t(`boss.${id}`), 17, lv ? '#ffffff' : CSS.dim, {
        title: true,
        ox: 0,
        max: W - 97,
      }),
    );
    // Seviye: üç taş
    const pips = this.add.graphics();
    for (let k = 0; k < SOUL_NEED.length; k++) {
      const px = -W / 2 + 95 + k * 22;
      const py = -H / 2 + 53;
      const q = [
        [0, -8],
        [8, 0],
        [0, 8],
        [-8, 0],
      ].map(([a, b]) => new Phaser.Math.Vector2(px + a, py + b));
      pips.fillStyle(k < lv ? VIOLET : 0x232a48, 1).fillPoints(q, true);
    }
    c.add(pips);
    const need = SOUL_NEED[lv];
    if (lv > 0 && need)
      c.add(
        text(this, W / 2 - 12, -H / 2 + 53, t('souls.next', { n: need - kills }), 12.5, CSS.dim, {
          ox: 1,
          max: 80,
        }),
      );
    const { v, w } = SOULS[id];
    const at = Math.max(0, lv - 1);
    // Altta düğmeler ve gölgenin satırı durur: uzun açıklama küçülerek sığar
    const room = lv && isAlly(id) ? 36 : 52;
    const say = this.add.text(-W / 2 + 12, -H / 2 + 82, '', {
      ...style(13.5, lv ? CSS.ink : CSS.dim),
      fontStyle: '500',
      wordWrap: wrap(W - 24),
    });
    say.setText(lv ? t(`soul.${id}`, { v: v[at], w: w?.[at] ?? 0 }) : t('souls.lock'));
    for (let q = 13; say.height > room && q > 10; q -= 0.5) say.setFontSize(q);
    c.add(say);
    if (lv && isAlly(id))
      c.add(text(this, -W / 2 + 12, H / 2 - 52, t(`ally.${id}`), 13, CSS.cyan, { ox: 0, max: W - 24 }));
    if (!lv) {
      // Portalda: henüz devrilmemiş boss'un gölgesi videoyla bir koşu denenir
      if (!isAlly(id)) return;
      if (trial.ally === id) text(this, x, y + H / 2 - 24, t('souls.trial'), 16, CSS.cyan, { max: W - 24 });
      else if (canReward())
        videoButton(
          this,
          x,
          y + H / 2 - 27,
          W - 20,
          38,
          t('ad.try'),
          () => {
            void reward().then((ok) => {
              if (!ok || !this.scene.isActive()) return;
              trial.ally = id;
              play('arise');
              this.scene.restart();
            });
          },
          15,
        );
      return;
    }
    // Solda gölgesi, sağda gücü: ikisi birbirinden bağımsız seçilir
    const pair = isAlly(id);
    const bw = pair ? (W - 26) / 2 : W - 20;
    if (pair)
      this.pick(
        x - W / 2 + 10 + bw / 2,
        y + H / 2 - 24,
        bw,
        t(mate ? 'souls.allyOn' : 'souls.ally'),
        mate,
        BLUE,
        () => {
          save.ally = mate ? 'off' : id;
          play(mate ? 'click' : 'arise');
        },
      );
    this.pick(
      x + W / 2 - 10 - bw / 2,
      y + H / 2 - 24,
      bw,
      t(on ? 'souls.worn' : 'souls.wear'),
      on,
      VIOLET,
      () => {
        if (on) save.worn = save.worn.filter((q) => q !== id);
        else {
          save.worn.push(id);
          // Yuva doluysa en eskisi çıkar
          while (save.worn.length > soulSlots(save)) save.worn.shift();
        }
        play(on ? 'click' : 'goal');
      },
    );
  }

  /** Kutunun altındaki seçim düğmesi: seçiliyken dolu renkle parlar. */
  private pick(
    x: number,
    y: number,
    w: number,
    label: string,
    on: boolean,
    tint: number,
    act: () => void,
  ): void {
    const g = this.add.graphics();
    plate(g, -w / 2, -17, w, 34, on ? tint : 0x080b18, tint, { cut: 8, alpha: on ? 0.95 : 0.9, line: 1.5 });
    const ink = on ? '#05060c' : `#${tint.toString(16).padStart(6, '0')}`;
    const c = this.add
      .container(x, y, [g, text(this, 0, 0, label, 14.5, ink, { max: w - 14 })])
      .setSize(w, 40)
      .setInteractive({ useHandCursor: true });
    onTap(
      c,
      () => {
        act();
        persist();
        this.scene.restart();
      },
      { press: 0.95, drift: 40 },
    );
  }

  update(time: number): void {
    this.bg.update(time / 1000);
  }
}
