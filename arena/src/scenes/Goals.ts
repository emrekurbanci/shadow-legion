import Phaser from 'phaser';
import { Rng } from '../../../src/systems/Rng';
import { CSS, VIEW } from '../config';
import { openChest, stash } from '../gear';
import { t } from '../i18n';
import { ALL_QUESTS, claimQuests, dayOf, GIFTS, questValue, takeGift, turnDay } from '../meta/daily';
import { claim, doneGoal, GOALS, nearest, pending, valueOf, type Goal } from '../meta/goals';
import { persist, save } from '../save';
import { backdrop, type Backdrop } from '../ui/backdrop';
import { reveal } from '../ui/Gear';
import { backButton, button, icon, meter, plate, text } from '../ui/kit';
import { rewardIcon, rewardName } from '../ui/reward';
import { goalN } from '../ui/Toast';
import { fmt } from '../ui/view';
import { purse } from './Menu';

const PER = 5;
/** Sağdaki (dikte alttaki) hedef satırının eni */
const rowW = (): number => (VIEW.wide ? 420 : 500);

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
    if (VIEW.wide)
      text(this, VIEW.cx, 40, t('goals.title'), 34, CSS.gold, { title: true, stroke: 7, max: 330 });
    else text(this, 24, 40, t('goals.title'), 34, CSS.gold, { title: true, stroke: 7, ox: 0, max: 330 });
    this.today();
    this.list();
    backButton(this, t('set.back'), 912, () => this.scene.start('Menu'), { w: 260, h: 54, size: 20 });
    this.input.keyboard?.once('keydown-ESC', () => this.scene.start('Menu'));
  }

  private today(): void {
    // Levha tek parça çizilir, sonra yerine kayar: dikte üstte, yatayda solda
    const from = this.children.length;
    const cx = 270;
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
        `${t('goals.take', { n: GIFTS[at] })}  ${t('goals.item')}`,
        () => this.gift(at === GIFTS.length - 1 ? 3 : 0),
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
    if (!VIEW.wide) return;
    for (const o of this.children.list.slice(from) as Phaser.GameObjects.Image[])
      o.setPosition(o.x - 12, o.y + 22);
  }

  /** Günün hediyesi: altın ve bir eşya; yedinci gün en az destansı. */
  private gift(least: number): void {
    if (save.day.gift) return;
    takeGift(save);
    const it = openChest(save.gear, new Rng(), least);
    stash(save.gear, it);
    persist();
    reveal(this, 'chest', [it], save.gear.lv, () => this.scene.restart({ page: this.page }));
  }

  /** Önce en yakınlar, sonra ötekiler, en sonda bitenler. */
  private list(): void {
    const near = nearest(save, 3).map((x) => x.q);
    const open = GOALS.filter((q) => !doneGoal(save, q.id) && !near.includes(q));
    const done = GOALS.filter((q) => doneGoal(save, q.id));
    const all = [...near, ...open, ...done];
    const pages = Math.ceil(all.length / PER);
    this.page = (this.page + pages) % pages;
    // Dikte levhanın altında, yatayda sağında
    const { wide } = VIEW;
    const x0 = wide ? 528 : 20;
    const W = rowW();
    text(this, x0 + 4, wide ? 84 : 428, t('goals.count', { a: done.length, b: GOALS.length }), 16, CSS.gold, {
      ox: 0,
      stroke: 4,
    });
    const step = wide ? 74 : 78;
    all
      .slice(this.page * PER, this.page * PER + PER)
      .forEach((q, i) => this.row(q, x0, (wide ? 136 : 486) + i * step));
    const go = (d: number): void => void this.scene.restart({ page: this.page + d });
    const y = wide ? 500 : 866;
    button(this, x0 + 46, y, 84, 48, '‹', () => go(-1), { size: 28 });
    button(this, x0 + W - 46, y, 84, 48, '›', () => go(1), { size: 28 });
    text(this, x0 + W / 2, y, `${this.page + 1} / ${pages}`, 17, CSS.dim);
  }

  private row(q: Goal, x: number, y: number): void {
    const ok = doneGoal(save, q.id);
    const W = rowW();
    const R = x + W - 18;
    const g = this.add.graphics();
    const edge = ok ? 0x2f6a48 : q.give.gold ? 0x4a5482 : 0xe9b64f;
    plate(g, x, y - 35, W, 70, ok ? 0x0c1a16 : 0x0d1122, edge, { cut: 10, alpha: 0.95 });
    const [frame, k] = rewardIcon(q);
    icon(this, x + 36, y, frame, k * 0.72).setAlpha(ok ? 0.5 : 1);
    text(this, x + 74, y - 15, t(`goal.${q.m}`, { n: goalN(q) }), 16.5, ok ? '#8df0ae' : '#ffffff', {
      ox: 0,
      max: W - 88,
    });
    text(this, x + 74, y + 9, rewardName(q), 13.5, q.give.gold ? CSS.gold : CSS.cyan, {
      ox: 0,
      max: W - 200,
    });
    if (ok) {
      text(this, R, y + 9, '✓', 18, '#8df0ae', { ox: 1 });
      return;
    }
    const v = Math.min(q.n, valueOf(q.m, save));
    meter(g, x + 74, y + 21, W - 92, 6, v / q.n, q.give.gold ? 0x8a5cff : 0xe9b64f);
    const a = q.m === 'time' ? `${fmt(v)} / ${fmt(q.n)}` : `${Math.floor(v)} / ${q.n}`;
    text(this, R, y + 7, a, 14, CSS.dim, { ox: 1 });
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
