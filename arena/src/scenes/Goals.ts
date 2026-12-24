import Phaser from 'phaser';
import { play } from '../audio';
import { CSS, VIEW } from '../config';
import { t } from '../i18n';
import { ALL_QUESTS, claimQuests, dayOf, GIFTS, questValue, takeGift, turnDay } from '../meta/daily';
import { claim, doneGoal, GOALS, nearest, pending, valueOf, type Goal } from '../meta/goals';
import { persist, save } from '../save';
import { backdrop, type Backdrop } from '../ui/backdrop';
import { button, icon, meter, plate, text } from '../ui/kit';
import { rewardIcon, rewardName } from '../ui/reward';
import { goalN } from '../ui/Toast';
import { fmt } from '../ui/view';
import { purse } from './Menu';

const cx = VIEW.w / 2;
const PER = 5;

/** Günün hediyesi, günlük görevler ve uzun hedefler. */
export class GoalsScene extends Phaser.Scene {
  private bg!: Backdrop;
  private page = 0;

  constructor() {
    super('Goals');
  }

  init(d: { page?: number }): void {
    this.page = d.page ?? 0;
  }

  create(): void {
    turnDay(save);
    // Koşusuz da dolan hedefler (gün sayısı) burada işlenir
    claim(save, pending(save));
    claimQuests(save);
    persist();
    this.bg = backdrop(this, 0.74);
    purse(this);
    text(this, 24, 40, t('goals.title'), 34, CSS.gold, { title: true, stroke: 7, ox: 0, max: 330 });
    this.today();
    this.list();
    button(this, cx, 912, 260, 54, t('set.back'), () => this.scene.start('Menu'), { tone: 'dim', size: 20 });
    this.input.keyboard?.once('keydown-ESC', () => this.scene.start('Menu'));
  }

  private today(): void {
    const g = this.add.graphics();
    plate(g, 20, 72, 500, 330, 0x0d1122, 0xe9b64f, { cut: 14, alpha: 0.95 });
    text(this, 38, 96, t('goals.today'), 18, '#ffdf9a', { title: true, ox: 0, max: 200 });
    const at = save.days % GIFTS.length;
    const got = save.day.gift;
    // Bugün alındıysa alınan basamak sonuncudur
    const cur = got ? (at + GIFTS.length - 1) % GIFTS.length : at;
    GIFTS.forEach((v, i) => {
      const x = 58 + i * 70.6;
      const on = i === cur && !got;
      const past = i < cur || (i === cur && got);
      plate(g, x - 31, 118, 62, 76, on ? 0x3a2a10 : 0x12162a, on ? 0xffd45e : 0x343d66, {
        cut: 7,
        line: on ? 2.5 : 1.5,
      });
      icon(this, x, 146, i === 6 ? 'gem_4' : 'gem_3', i === 6 ? 0.62 : 1.5).setAlpha(past ? 0.3 : 1);
      text(this, x, 179, past ? '✓' : String(v), 15, past ? '#8df0ae' : on ? CSS.gold : CSS.dim);
    });
    if (got) text(this, cx, 220, t('goals.tomorrow', { n: GIFTS[at] }), 15, CSS.dim, { max: 460 });
    else {
      const b = button(
        this,
        cx,
        224,
        250,
        44,
        t('goals.take', { n: GIFTS[at] }),
        () => {
          takeGift(save);
          persist();
          play('chest');
          this.scene.restart({ page: this.page });
        },
        { tone: 'gold', size: 18 },
      );
      this.tweens.add({ targets: b, scale: 1.05, duration: 520, yoyo: true, repeat: -1 });
    }
    const { quests } = dayOf(save.day.id);
    quests.forEach((q, i) => {
      const y = 262 + i * 42;
      const v = questValue(save, q);
      const ok = save.day.done[i];
      const n = goalN(q);
      text(this, 38, y, t(`goal.${q.m}`, { n }), 15, ok ? '#8df0ae' : CSS.ink, { ox: 0, max: 330 });
      meter(g, 38, y + 13, 340, 7, ok ? 1 : v / q.n, ok ? 0x4fc37a : 0xe9b64f);
      text(this, 390, y + 9, ok ? '✓' : q.m === 'time' ? fmt(v) : `${Math.floor(v)}`, 15, CSS.dim, { ox: 0 });
      text(this, 484, y + 5, `+${q.gold}`, 16, ok ? CSS.dim : CSS.gold, { ox: 1 });
      icon(this, 499, y + 5, 'gem_3', 0.9).setAlpha(ok ? 0.4 : 1);
    });
    text(this, cx, 388, t('goals.all', { n: ALL_QUESTS }), 13.5, CSS.dim, { max: 460 });
  }

  /** Önce en yakınlar, sonra ötekiler, en sonda bitenler. */
  private list(): void {
    const near = nearest(save, 3).map((x) => x.q);
    const open = GOALS.filter((q) => !doneGoal(save, q.id) && !near.includes(q));
    const done = GOALS.filter((q) => doneGoal(save, q.id));
    const all = [...near, ...open, ...done];
    const pages = Math.ceil(all.length / PER);
    this.page = (this.page + pages) % pages;
    text(this, 24, 428, t('goals.count', { a: done.length, b: GOALS.length }), 16, CSS.gold, { ox: 0 });
    all.slice(this.page * PER, this.page * PER + PER).forEach((q, i) => this.row(q, 486 + i * 78));
    const go = (d: number): void => void this.scene.restart({ page: this.page + d });
    button(this, 66, 866, 84, 48, '‹', () => go(-1), { size: 28 });
    button(this, VIEW.w - 66, 866, 84, 48, '›', () => go(1), { size: 28 });
    text(this, cx, 866, `${this.page + 1} / ${pages}`, 17, CSS.dim);
  }

  private row(q: Goal, y: number): void {
    const ok = doneGoal(save, q.id);
    const g = this.add.graphics();
    const edge = ok ? 0x2f6a48 : q.give.gold ? 0x4a5482 : 0xe9b64f;
    plate(g, 20, y - 35, 500, 70, ok ? 0x0c1a16 : 0x0d1122, edge, { cut: 10, alpha: 0.95 });
    const [frame, k] = rewardIcon(q);
    icon(this, 56, y, frame, k * 0.72).setAlpha(ok ? 0.5 : 1);
    text(this, 94, y - 15, t(`goal.${q.m}`, { n: goalN(q) }), 16.5, ok ? '#8df0ae' : '#ffffff', {
      ox: 0,
      max: 412,
    });
    text(this, 94, y + 9, rewardName(q), 13.5, q.give.gold ? CSS.gold : CSS.cyan, { ox: 0, max: 250 });
    if (ok) {
      text(this, 502, y + 9, '✓', 18, '#8df0ae', { ox: 1 });
      return;
    }
    const v = Math.min(q.n, valueOf(q.m, save));
    meter(g, 94, y + 21, 408, 6, v / q.n, q.give.gold ? 0x8a5cff : 0xe9b64f);
    const a = q.m === 'time' ? `${fmt(v)} / ${fmt(q.n)}` : `${Math.floor(v)} / ${q.n}`;
    text(this, 502, y + 7, a, 14, CSS.dim, { ox: 1 });
  }

  update(time: number): void {
    this.bg.update(time / 1000);
  }
}

/** Bugün yapılacak bir şey var mı (menüdeki nokta) */
export function giftReady(): boolean {
  turnDay(save);
  return !save.day.gift;
}
