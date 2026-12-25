import type Phaser from 'phaser';
import { ATLAS, SCALE } from '../art/atlas';
import { portrait } from '../art/film';
import { CSS, ENEMIES, VIEW, type BossId } from '../config';
import { t } from '../i18n';
import { RARE, slotOf, type Item } from '../gear';
import type { Goal } from '../meta/goals';
import { gearFrame, linesOf, rareName } from './Gear';
import { icon, plate, text } from './kit';
import { rewardIcon, rewardName } from './reward';

const W = 452;
const H = 74;

/** Dövüşü bölmeden üstte beliren haber: açılan hedef, alınan ruh. Sıraya girer, üst üste binmez. */
export class Toast {
  private readonly queue: (() => Phaser.GameObjects.Container)[] = [];
  private cur: Phaser.GameObjects.Container | null = null;
  private t = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly y: () => number,
    /** Hangi yandan kayarak gelir: -1 üstten, 1 alttan */
    private readonly from: -1 | 1 = -1,
  ) {}

  private panel(
    edge: number,
    im: Phaser.GameObjects.Image,
    over: string,
    title: string,
    sub: string,
    ink: string,
  ): Phaser.GameObjects.Container {
    const s = this.scene;
    const g = s.add.graphics();
    plate(g, -W / 2, -H / 2, W, H, 0x0a0d1c, edge, { cut: 14, alpha: 0.93, line: 2.5 });
    const x = -W / 2 + 82;
    return s.add.container(VIEW.cx, 0, [
      g,
      im.setPosition(-W / 2 + 40, 0),
      text(s, x, -22, over, 12.5, ink, { ox: 0, max: W - 100 }),
      text(s, x, 1, title, 20, '#ffffff', { ox: 0, title: true, max: W - 100 }),
      text(s, x, 23, sub, 13.5, CSS.ink, { ox: 0, max: W - 100 }),
    ]);
  }

  goal(q: Goal): void {
    this.queue.push(() => {
      const [frame, k] = rewardIcon(q);
      const im = this.scene.add.image(0, 0, ATLAS, frame).setScale(SCALE[frame] * k * 0.8);
      const got = q.give.gold ? 'goal.done' : 'goal.open';
      return this.panel(0xe9b64f, im, t(got), rewardName(q), t(`goal.${q.m}`, { n: goalN(q) }), CSS.gold);
    });
  }

  soul(type: number, lv: number, desc: string): void {
    this.queue.push(() => {
      const id = ENEMIES[type].id as BossId;
      const im = portrait(this.scene, id, 58);
      return this.panel(
        0xb05aff,
        im,
        t('soul.got', { n: lv }),
        t('soul.of', { name: t(`boss.${id}`) }),
        desc,
        CSS.violet,
      );
    });
  }

  /** Alınan eşya; kuşanıldıysa ya da eldekinden güçlüyse yazar. */
  item(it: Item, how: 'worn' | 'better' | 'bag' | 'sold', lv: number): void {
    this.queue.push(() => {
      const { color, ink } = RARE[it.r];
      const note = how === 'worn' ? t('bag.on') : how === 'better' ? `▲ ${t('bag.better')}` : '';
      return this.panel(
        color,
        icon(this.scene, 0, 0, gearFrame(it), 1),
        note ? `${rareName(it.r)}  ·  ${note}` : rareName(it.r),
        t(`gear.${it.id}`),
        `${linesOf(it, lv).main}  ·  ${t(`slot.${['blade', 'armor', 'boots', 'charm'][slotOf(it)]}`)}`,
        ink,
      );
    });
  }

  /** `quiet`: bant ya da pencere açıkken bekler. */
  update(dt: number, quiet: boolean): void {
    if (!this.cur) {
      if (quiet || !this.queue.length) return;
      this.cur = this.queue.shift()!();
      this.t = 0;
    }
    this.t += dt;
    const hold = this.queue.length ? 2 : 3;
    const k = Math.min(1, this.t / 0.22);
    const out = Math.max(0, (this.t - hold) / 0.3);
    const e = 1 - (1 - k) ** 3;
    this.cur
      .setPosition(VIEW.cx, this.y() + this.from * (60 * (1 - e) + 40 * out))
      .setAlpha(Math.max(0, e * (1 - out)));
    if (out >= 1) {
      this.cur.destroy();
      this.cur = null;
    }
  }
}

/** Hedef sayısının yazılışı: süreler dakika:saniye */
export const goalN = (q: { m: string; n: number }): string =>
  q.m === 'time' ? `${Math.floor(q.n / 60)}:${String(q.n % 60).padStart(2, '0')}` : String(q.n);
