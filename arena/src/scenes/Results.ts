import Phaser from 'phaser';
import { SCALE } from '../art/atlas';
import { portrait } from '../art/film';
import { play, setMood } from '../audio';
import { CARDS, CSS, soulLevel, VIEW } from '../config';
import { order, RARE } from '../gear';
import { t } from '../i18n';
import { nearest } from '../meta/goals';
import { canReward, interlude, playtime, reward } from '../portal';
import { persist, save, type RunResult, type Spoils } from '../save';
import { backdrop, type Backdrop } from '../ui/backdrop';
import { gearFrame } from '../ui/Gear';
import { button, icon, meter, plate, text, tile, videoButton } from '../ui/kit';
import { rewardIcon, rewardName } from '../ui/reward';
import { goalN } from '../ui/Toast';
import { fmt } from '../ui/view';
import { unarmed } from './Armory';
import { bagNews } from './Bag';
import { giftReady } from './Goals';
import { KIND } from './Hud';
import { canForge, prepare, startRun } from './Menu';

export interface ResultData {
  run: RunResult;
  picks: number[];
  spoils: Spoils | null;
  day: boolean;
  /** Bu koşuda ödüllü video önerildi: ikinci bir reklam araya girmez */
  ad?: boolean;
}

/** Koşu sonu: ne oldu, ne açıldı, sıradaki hedefe ne kaldı. */
export class ResultsScene extends Phaser.Scene {
  private bg!: Backdrop;
  /** Sonuç sütununun ortası ve yukarı kayması */
  private cx = 0;
  private up = 0;

  constructor() {
    super('Results');
  }

  create(d: ResultData): void {
    const { run: r, spoils } = d;
    setMood('menu');
    playtime(false);
    this.bg = backdrop(this, 0.66);
    this.cameras.main.fadeIn(300, 4, 5, 11);
    if (r.champion) this.time.delayedCall(250, () => play('champion'));
    const gold$ = r.champion || r.done || r.mode === 'hunt';
    const title =
      r.mode === 'hunt' ? 'res.hunt' : r.done ? 'hud.timeup' : r.champion ? 'res.champ' : 'res.dead';
    // Yatayda solda sonuç ve düğmeler, sağda açılanlar ve sıradaki hedefler
    const { wide } = VIEW;
    const cx = (this.cx = wide ? VIEW.cx - 232 : VIEW.cx);
    const up = (this.up = wide ? 14 : 0);
    const moon = r.tally?.moon ?? 0;
    const mode = d.day ? t('mode.day') : t(`mode.${r.mode}`);
    text(this, cx, 36 - up, moon ? `${mode}  ·  ${t('moon.name', { n: moon })}` : mode, 16, CSS.dim, {
      title: true,
      stroke: 5,
      max: 500,
    });
    text(this, cx, 78 - up, t(title), wide ? 40 : 44, gold$ ? CSS.gold : CSS.blood, {
      title: true,
      stroke: 8,
      max: 480,
    });

    // Modun ölçüsü büyük, gerisi üç kutuda
    const all = {
      time: ['res.time', fmt(r.t)],
      kills: ['res.kills', String(r.kills)],
      level: ['res.level', String(r.lv)],
      combo: ['res.combo', String(r.combo)],
      boss: ['res.bosses', String(r.bosses)],
      land: ['res.land', String(r.land ?? 1)],
      eaten: ['res.eaten', String(r.eaten ?? 0)],
    } as const;
    const [big, ...boxes] = {
      hunt: [all.land, all.time, all.kills, all.eaten],
      war: [all.time, all.kills, all.level, all.combo],
      boss: [all.boss, all.time, all.kills, all.level],
      fury: [all.kills, all.time, all.level, all.combo],
    }[r.mode];
    text(this, cx, 150 - up * 1.4, big[1], 60, '#ffffff', { title: true, stroke: 8 });
    text(
      this,
      cx,
      191 - up * 1.4,
      spoils?.record ? t('res.record') : t(big[0]),
      16,
      spoils?.record ? CSS.gold : CSS.dim,
      {
        stroke: 4,
      },
    );
    boxes.forEach(([k, v], i) => {
      const x = cx + (i - 1) * (wide ? 156 : 164);
      const y = 212 - up * 1.4;
      const g = this.add.graphics();
      plate(g, x - 76, y, 152, 64, 0x0b0f1e, 0x3a4470, { cut: 9, alpha: 0.9 });
      text(this, x, y + 22, v, 26, CSS.ink, { title: true });
      text(this, x, y + 49, t(k), 13.5, CSS.dim, { max: 140 });
    });
    this.purse(r.gold, spoils?.bonus ?? 0, spoils !== null && r.mode !== 'hunt' && !d.ad);
    const y = this.opened(d);
    this.next(y);

    let busy = false;
    const again = (): void => {
      if (busy) return;
      busy = true;
      // Sıradaki koşu inerken portalın reklamı oynar; yoksa beklenmez
      const ready = Promise.all([d.day ? null : prepare(this), d.ad ? null : interlude()]);
      void ready.then(() => {
        if (!this.scene.isActive()) return;
        if (unarmed()) this.scene.start('Armory', { to: 'Run', day: d.day });
        else if (d.day) this.scene.start('Run', { day: true });
        else startRun(this);
      });
    };
    button(
      this,
      cx,
      wide ? 406 : 786,
      400,
      wide ? 72 : 78,
      t(r.mode === 'hunt' ? 'res.back' : 'res.again'),
      again,
      {
        size: 29,
        wait: 0.6,
      },
    );
    const row = [
      ['g_bag', 'menu.bag', 'Bag', 'gold', bagNews()],
      ['ic_edge', 'menu.forge', 'Forge', 'gold', canForge()],
      ['ic_soul', 'menu.souls', 'Souls', 'cyan', (spoils?.souls.length ?? 0) > 0],
      ['ic_goal', 'menu.goals', 'Goals', 'cyan', giftReady()],
      ['ic_gate', 'res.menu', 'Menu', 'dim', false],
    ] as const;
    row.forEach(([ic, key, scene, tone, dot], i) =>
      tile(
        this,
        cx + (i - 2) * (wide ? 97 : 103),
        wide ? 490 : 888,
        wide ? 91 : 97,
        76,
        ic,
        t(key),
        () => this.scene.start(scene),
        {
          tone,
          dot,
        },
      ),
    );
    this.time.delayedCall(600, () => {
      this.input.keyboard?.once('keydown-ENTER', again);
      this.input.keyboard?.once('keydown-SPACE', again);
    });
  }

  /** Altın sayacı; hedef ve görev ödülleri ayrıca yazılır. */
  private purse(gold: number, bonus: number, twice: boolean): void {
    const { cx } = this;
    const y = 290 - this.up * 1.3;
    const g = this.add.graphics();
    plate(g, cx - 160, y, 320, 54, 0x2a1d0f, 0xe9b64f, { cut: 12, alpha: 0.94 });
    const num = text(this, cx + 14, y + 27, '0', 29, CSS.gold, { title: true });
    const ic = icon(this, cx - 30, y + 27, 'gem_3', 1.5);
    const place = (): void => void ic.setX(cx - num.width / 2 - 10);
    const n = { v: 0 };
    const roll = (v: number, delay: number): void =>
      void this.tweens.add({
        targets: n,
        v,
        delay,
        duration: 650,
        ease: 'Cubic.out',
        onUpdate: () => {
          num.setText(String(Math.round(n.v)));
          place();
          play('coin');
        },
      });
    roll(gold, 300);
    place();
    // Portalda: videoyla koşunun altını ikiye katlanır
    if (twice && gold >= 20 && canReward()) {
      const [vx, vy, vw] = VIEW.wide ? [cx, y + 76, 320] : [cx, 738, 400];
      const v = videoButton(this, vx, vy, vw, VIEW.wide ? 36 : 50, t('ad.double'), () => {
        void reward().then((ok) => {
          if (!this.scene.isActive()) return;
          v.destroy();
          if (!ok) {
            text(this, vx, vy, t('ad.none'), 15, CSS.gold, { stroke: 5, max: 460 });
            return;
          }
          save.gold += gold;
          persist();
          play('chest');
          num.setColor('#fff3c4');
          roll(gold * 2, 100);
        });
      });
      return;
    }
    if (!bonus) return;
    const b = text(this, cx + 150, y + 66, `${t('res.bonus')} +${bonus}`, 15, CSS.gold, { ox: 1, stroke: 5 });
    b.setAlpha(0);
    this.tweens.add({ targets: b, alpha: 1, y: y + 62, delay: 1000, duration: 260 });
  }

  /** Bu koşuda açılanlar: ruhlar, kartlar, modlar, yerler. Hiçbiri yoksa koşunun kartları. */
  private opened(d: ResultData): number {
    const s = d.spoils;
    const cx = VIEW.wide ? VIEW.cx + 236 : VIEW.cx;
    const dy = VIEW.wide ? -330 : 0;
    const list: { im: () => Phaser.GameObjects.Image; name: string; edge: number; lv?: number }[] = [];
    // En özel olan başta: ruh, iyi eşyalar, Kızıl Ay, sonra yer, mod ve kartlar
    for (const { id, n } of s?.souls ?? [])
      list.push({
        im: () => portrait(this, id, 56).setY(-14),
        name: t(`boss.${id}`),
        lv: soulLevel(n),
        edge: 0xb05aff,
      });
    const loot = [...(d.run.loot ?? [])].sort(order);
    for (const it of loot.slice(0, Math.max(2, 5 - list.length)))
      list.push({
        im: () => icon(this, 0, -14, gearFrame(it), 0.92),
        name: t(`gear.${it.id}`),
        edge: RARE[it.r].color,
      });
    if (s?.moon)
      list.push({
        im: () => icon(this, 0, -14, 'orb', 1.5),
        name: t('moon.name', { n: s.moon }),
        edge: 0xff3a4a,
      });
    const got = (s?.goals ?? []).filter((q) => !q.give.gold);
    for (const q of [...got].sort((a, b) => Number(!!a.give.card) - Number(!!b.give.card))) {
      const [f, k] = rewardIcon(q);
      list.push({ im: () => icon(this, 0, -14, f, k * 0.95), name: rewardName(q), edge: 0xe9b64f });
    }
    if (!list.length) {
      const own = CARDS.map((c, i) => [c, d.picks[i]] as const).filter(([, k]) => k > 0);
      own.slice(0, 16).forEach(([c, k], i) => {
        const row = Math.min(8, own.length - Math.floor(i / 8) * 8);
        const x = cx + ((i % 8) - (row - 1) / 2) * 57;
        const y = 398 + dy + Math.floor(i / 8) * 58;
        const g = this.add.graphics();
        plate(g, x - 25, y - 25, 50, 50, 0x0b0f1e, KIND[c.kind][0], { cut: 7, line: 1.5 });
        icon(this, x, y - 2, `ic_${c.id}`, 0.62);
        text(this, x + 17, y + 16, String(k), 13, '#fff', { stroke: 4 });
      });
      return (own.length > 8 ? 512 : 456) + dy;
    }
    const only = loot.length > 0 && !s?.souls.length && !s?.moon && !got.length;
    text(this, cx, 384 + dy, t(only ? 'bag.got' : 'res.new'), 18, CSS.gold, { title: true, stroke: 5 });
    const shown = list.slice(0, 5);
    const W = Math.min(120, (VIEW.wide ? 460 : 496) / shown.length - 7);
    shown.forEach((q, i) => {
      const g = this.add.graphics();
      plate(g, -W / 2, -56, W, 112, 0x12162a, q.edge, { cut: 10, line: 2.5 });
      const c = this.add.container(cx + (i - (shown.length - 1) / 2) * (W + 7), 458 + dy, [
        g,
        q.im(),
        text(this, 0, 36, q.name, 13.5, '#ffffff', { wrap: W - 10, max: W - 8 }),
      ]);
      // Ruhun seviyesi: köşede üç taş
      if (q.lv) {
        const pips = this.add.graphics();
        for (let k = 0; k < 3; k++)
          pips.fillStyle(k < q.lv ? 0xe2c4ff : 0x2c3358, 1).fillCircle(W / 2 - 12, -44 + k * 12, 4);
        c.add(pips);
      }
      c.setScale(0).setAlpha(0);
      this.tweens.add({
        targets: c,
        scale: 1,
        alpha: 1,
        delay: 700 + i * 260,
        duration: 300,
        ease: 'Back.out',
        onStart: () => play(i ? 'buy' : 'chest'),
      });
    });
    return 530 + dy;
  }

  /** En yakın hedefler: bir koşu daha için sebep. */
  private next(y: number): void {
    const n = Math.min(3, Math.floor(((VIEW.wide ? 536 : 738) - y) / 66));
    const list = nearest(save, n);
    if (!list.length) return;
    const x = VIEW.wide ? VIEW.cx + 12 : 20;
    const W = VIEW.wide ? 456 : 500;
    const R = x + W - 14;
    text(this, x + 4, y + 8, t('res.next'), 16, CSS.cyan, { title: true, ox: 0, stroke: 4 });
    list.forEach(({ q, v, k }, i) => {
      const yy = y + 52 + i * 66;
      const g = this.add.graphics();
      plate(g, x, yy - 29, W, 59, 0x0b0f1e, q.give.gold ? 0x4a5482 : 0xe9b64f, { cut: 10, alpha: 0.93 });
      const [frame, s] = rewardIcon(q);
      this.add.existing(icon(this, x + 32, yy, frame, s * 0.66)).setScale(SCALE[frame] * s * 0.66);
      text(this, x + 66, yy - 12, t(`goal.${q.m}`, { n: goalN(q) }), 15.5, '#ffffff', {
        ox: 0,
        max: W - 200,
      });
      const left = q.n - v;
      text(
        this,
        R,
        yy - 13,
        t('goals.left', { n: q.m === 'time' ? fmt(Math.ceil(left)) : Math.ceil(left) }),
        14.5,
        CSS.gold,
        {
          ox: 1,
          max: 116,
        },
      );
      text(this, R, yy + 3, rewardName(q), 13.5, q.give.gold ? CSS.dim : CSS.cyan, { ox: 1, max: 200 });
      const bar = this.add.graphics();
      const m = { k: 0 };
      this.tweens.add({
        targets: m,
        k,
        delay: 500 + i * 120,
        duration: 600,
        ease: 'Cubic.out',
        onUpdate: () => {
          bar.clear();
          meter(bar, x + 66, yy + 15, W - 82, 7, m.k, k > 0.8 ? 0xffc83a : 0x39cdf0);
        },
      });
    });
  }

  update(time: number): void {
    this.bg.update(time / 1000);
  }
}
