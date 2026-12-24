import Phaser from 'phaser';
import { SCALE } from '../art/atlas';
import { FONT } from '../art/font';
import { TEX } from '../art/scenery';
import { play } from '../audio';
import {
  CARDS,
  COMBO,
  CSS,
  E,
  ENEMIES,
  SECOND,
  SOULS,
  ULT,
  VIEW,
  type BossId,
  type CardDef,
} from '../config';
import { t } from '../i18n';
import { FURY } from '../modes';
import { params } from '../params';
import { save } from '../save';
import type { Goal } from '../meta/goals';
import { evoHint, HEAL } from '../sim/cards';
import { nextBossId } from '../sim/enemies';
import { CutIn } from '../ui/CutIn';
import { GOAL_TINT, HuntHud } from '../ui/HuntHud';
import { button, icon, onTap, plate, style, text, titled, wrap } from '../ui/kit';
import { Prize } from '../ui/Prize';
import { Toast } from '../ui/Toast';
import { fmt, isTouch, safeTop, uiCamera, view } from '../ui/view';
import { INTRO_SEC, type RunScene } from './Run';

const cx = VIEW.w / 2;
const BAR = { x: 64, w: 404 } as const;
const BOSS_W = 380;
/** Kartlar açılınca bu kadar saniye kilitli kalır: koşarken ekrana basan parmak okumadan seçmesin */
const READ = 0.7;
export const KIND: Record<CardDef['kind'], [edge: number, fill: number, ink: string]> = {
  blade: [0x39cdf0, 0x0b2232, '#9beeff'],
  rune: [0xa86bff, 0x1c1238, '#d4b4ff'],
  body: [0xe9b64f, 0x2a1d0f, '#ffdf9a'],
  evo: [0xff5a8a, 0x3a0c26, '#ffd0e0'],
};
/** Boss gelmeden bu kadar saniye önce haber verilir */
const SOON = 15;

/** Dövüşün üstündeki göstergeler, atılma düğmesi, kart ve duraklatma ekranları. */
/** Altın harfle duyurulanlar; tehlikeler kan kırmızısı, yetenek camgöbeği. */
const GOLDEN = new Set(['champion', 'revive', 'timeup', 'goldIn', 'gateOpen', 'sealed', 'awake']);

export class HudScene extends Phaser.Scene {
  private run!: RunScene;
  private bars!: Phaser.GameObjects.Graphics;
  private time$!: Phaser.GameObjects.BitmapText;
  private lv$!: Phaser.GameObjects.BitmapText;
  private kills$!: Phaser.GameObjects.BitmapText;
  private gold$!: Phaser.GameObjects.BitmapText;
  private combo$!: Phaser.GameObjects.BitmapText;
  private comboY = 175;
  private comboL!: Phaser.GameObjects.Text;
  private dbg: Phaser.GameObjects.BitmapText | null = null;
  private bossName!: Phaser.GameObjects.Text;
  private banner!: Phaser.GameObjects.Text;
  private vig!: Phaser.GameObjects.Image;
  private rest$!: Phaser.GameObjects.Text;
  private red!: Phaser.GameObjects.Image;
  private blue!: Phaser.GameObjects.Image;
  private joyBase!: Phaser.GameObjects.Graphics;
  private joyKnob!: Phaser.GameObjects.Graphics;
  private dashBtn!: Phaser.GameObjects.Container;
  private dashArc!: Phaser.GameObjects.Graphics;
  private dashIc!: Phaser.GameObjects.Image;
  private ultBtn!: Phaser.GameObjects.Container;
  private ultArc!: Phaser.GameObjects.Graphics;
  private ultIc!: Phaser.GameObjects.Image;
  private ultGlow!: Phaser.GameObjects.Image;
  private cut!: CutIn;
  private overlay: Phaser.GameObjects.GameObject[] = [];
  private top = 0;
  private hp = 1;
  private restN = -1;
  private toast!: Toast;
  /** Açık Dünya göstergeleri; öteki modlarda yok */
  private wild: HuntHud | null = null;
  private prize: Prize | null = null;
  private soon$!: Phaser.GameObjects.Text;
  /** Kalan yeminler (diriliş hakkı) */
  private oaths: Phaser.GameObjects.Image[] = [];
  private oathN = -1;
  private soonN = -1;
  private last = { t: -1, kills: -1, gold: -1, lv: -1, combo: -1 };

  constructor() {
    super('Hud');
  }

  init(d: { run: RunScene }): void {
    this.run = d.run;
  }

  create(): void {
    this.overlay = [];
    this.prize = null;
    this.restN = this.soonN = this.oathN = -1;
    this.last = { t: -1, kills: -1, gold: -1, lv: -1, combo: -1 };
    this.hp = 1;
    const y = (this.top = 8 + safeTop());
    const full = (key: string, tint: number, add: boolean): Phaser.GameObjects.Image => {
      const im = this.add.image(cx, VIEW.h / 2, key).setTint(tint);
      return add ? im.setBlendMode(Phaser.BlendModes.ADD).setAlpha(0) : im;
    };
    const vig = (this.vig = full(TEX.vignette, 0xffffff, false));
    this.red = full(TEX.edge, 0xff2036, true);
    this.blue = full(TEX.edge, 0x22c8ff, true);

    this.bars = this.add.graphics();
    const num = (
      x: number,
      yy: number,
      size: number,
      ox: number,
      tint = 0xffffff,
    ): Phaser.GameObjects.BitmapText =>
      this.add.bitmapText(x, yy, FONT, '', size).setOrigin(ox, 0.5).setTint(tint);
    // Seviye mührü
    const g = this.add.graphics();
    g.fillStyle(0x070912, 1);
    g.fillPoints(
      [
        [34, -2],
        [62, 26],
        [34, 54],
        [6, 26],
      ].map(([a, b]) => new Phaser.Math.Vector2(a, b + y)),
      true,
    );
    g.lineStyle(2.5, 0x39cdf0, 1);
    g.strokePoints(
      [
        [34, 2],
        [58, 26],
        [34, 50],
        [10, 26],
      ].map(([a, b]) => new Phaser.Math.Vector2(a, b + y)),
      true,
      true,
    );
    this.lv$ = num(34, y + 25, 25, 0.5, 0xd9fdff);
    const wild = this.run.world.land !== null;
    this.time$ = num(cx, y + 74, 30, 0.5).setVisible(!wild);
    const kl = text(this, 14, y + 74, t('hud.kills'), 15, CSS.dim, { ox: 0, stroke: 4 });
    this.kills$ = num(20 + kl.width, y + 74, 20, 0);
    const coin = icon(this, VIEW.w - 24, y + 74, 'gem_3', 1.15);
    this.gold$ = num(VIEW.w - 38, y + 74, 20, 1, 0xf0c76a);

    // Yeminler: her biri bir diriliş; harcanan söner
    this.oaths = Array.from({ length: this.run.world.p.revives }, (_, i) =>
      icon(this, 30 + i * 38, y + (wild ? 142 : 108), 'ic_oath', 0.56),
    );
    // Açık dünyada sağda harita durur: kombo onun altına iner
    const cy = y + (wild ? 256 : 132);
    this.combo$ = num(VIEW.w - 14, cy, 40, 1, 0x9ff6ff);
    this.comboL = text(this, VIEW.w - 16, cy + 30, t('hud.combo'), 15, CSS.cyan, { ox: 1, stroke: 4 });
    this.comboY = cy - y + 43;
    this.bossName = text(this, cx, y + 106, '', 19, '#ffb3a6', { title: true, stroke: 5 });
    // Boss Yarışı: molada sıradaki boss ve geri sayım
    this.rest$ = text(this, cx, 232, '', 21, CSS.gold, { stroke: 6, max: VIEW.w - 40 }).setVisible(false);
    this.soon$ = text(this, cx, y + 104, '', 17, '#ffb3a6', { stroke: 5 }).setVisible(false);
    this.toast = new Toast(this, () => this.top + (wild ? 200 : 192));
    this.banner = this.add
      .text(cx, 306, '', {
        ...style(38, CSS.ink, true),
        stroke: '#05060c',
        strokeThickness: 8,
        align: 'center',
        wordWrap: wrap(VIEW.w - 50),
      })
      .setOrigin(0.5)
      .setAlpha(0);

    // Duraklat
    const pb = this.add.container(VIEW.w - 32, y + 26);
    const pg = this.add.graphics();
    plate(pg, -22, -22, 44, 44, 0x0c1020, 0x4a5482, { cut: 9, alpha: 0.86 });
    pg.fillStyle(0xc3cbea, 1).fillRect(-8, -9, 5.5, 18).fillRect(2.5, -9, 5.5, 18);
    pb.add(pg).setSize(56, 56).setInteractive({ useHandCursor: true });
    onTap(pb, () => this.run.pause());

    // Atılma
    this.dashArc = this.add.graphics();
    this.dashIc = icon(this, 0, 0, 'ic_dash', 1.15);
    const dg = this.add.graphics();
    dg.fillStyle(0x0a1a2a, 0.78).fillCircle(0, 0, 43);
    dg.lineStyle(2, 0x1f5f78, 1).strokeCircle(0, 0, 43);
    this.dashBtn = this.add.container(0, 0, [dg, this.dashArc, this.dashIc]);
    if (!isTouch()) this.dashBtn.add(text(this, 0, 57, t('hud.dashKey'), 13, CSS.dim, { stroke: 4 }));
    this.dashBtn.setSize(112, 112).setInteractive({ useHandCursor: true });
    this.dashBtn.on('pointerdown', () => this.run.dash());

    // Ulti
    this.ultGlow = icon(this, 0, 0, 'light', 0.9).setTint(0x39cdf0).setBlendMode(Phaser.BlendModes.ADD);
    this.ultArc = this.add.graphics();
    this.ultIc = icon(this, 0, 0, 'ic_ult', 1);
    const ug = this.add.graphics();
    ug.fillStyle(0x140a2a, 0.8).fillCircle(0, 0, 37);
    ug.lineStyle(2, 0x3b2a68, 1).strokeCircle(0, 0, 37);
    this.ultBtn = this.add.container(0, 0, [this.ultGlow, ug, this.ultArc, this.ultIc]);
    if (!isTouch()) this.ultBtn.add(text(this, 0, 50, 'E', 13, CSS.dim, { stroke: 4 }));
    this.ultBtn.setSize(96, 96).setInteractive({ useHandCursor: true });
    this.ultBtn.on('pointerdown', () => this.run.ult());

    this.joyBase = this.add.graphics().setVisible(false);
    this.joyBase.lineStyle(3, 0x9ff6ff, 0.3).strokeCircle(0, 0, 58);
    this.joyBase.fillStyle(0x0a1a2a, 0.25).fillCircle(0, 0, 58);
    this.joyKnob = this.add.graphics().setVisible(false);
    this.joyKnob.fillStyle(0x39cdf0, 0.5).fillCircle(0, 0, 25);
    this.joyKnob.lineStyle(2, 0xd9fdff, 0.85).strokeCircle(0, 0, 25);

    this.wild = wild ? new HuntHud(this, this.run, y) : null;
    this.cut = new CutIn(this);
    this.dbg = params.debug ? num(14, view.bottom - 30, 14, 0, 0x9dff9d) : null;

    // Ekranın boyu değişirse (tarayıcı çubuğu, dönme) üst grup birlikte kayar
    const tops = [
      g,
      this.lv$,
      this.time$,
      kl,
      this.kills$,
      coin,
      this.gold$,
      this.combo$,
      this.comboL,
      this.bossName,
      this.soon$,
      pb,
      ...this.oaths,
      ...(this.wild?.tops ?? []),
    ];
    uiCamera(this, (w, h) => {
      const d = 8 + safeTop() - this.top;
      this.top += d;
      for (const o of tops) o.y += d;
      for (const im of [vig, this.red, this.blue]) im.setDisplaySize(w + 4, h + 4);
      const x = cx + Math.min(w / 2, 620) - 74;
      this.dashBtn.setPosition(x, view.bottom - 118);
      this.ultBtn.setPosition(x + 8, view.bottom - 226);
      this.wild?.btn.setPosition(x - 106, view.bottom - 88);
    });

    const ev = this.run.events;
    const on: [string, (...a: never[]) => void][] = [
      ['cards', () => this.openCards()],
      ['close', () => this.close()],
      ['prize', (got: number[]) => this.openPrize(got)],
      ['skip', () => this.prize?.tap()],
      [
        'goal',
        (q: Goal) => {
          play('goal');
          this.toast.goal(q);
        },
      ],
      [
        'soul',
        (type: number) => {
          const id = ENEMIES[type].id as BossId;
          const lv = this.run.world.souls[type];
          const { v, w } = SOULS[id];
          this.toast.soul(type, lv, t(`soul.${id}`, { v: v[lv - 1], w: w?.[lv - 1] ?? 0 }));
        },
      ],
      ['evo', (i: number) => this.say(t(`card.${CARDS[i].id}.name`), CSS.gold, 1.8, true, 42)],
      ['pause', () => this.openPause()],
      ['down', (cost: number) => this.openDown(cost)],
      [
        'lands',
        () => {
          this.close();
          this.hush();
          this.dim();
          this.wild?.lands((o) => this.put(o));
        },
      ],
      [
        'shop',
        () => {
          this.close();
          this.hush();
          this.dim();
          this.wild?.shop((o) => this.put(o));
        },
      ],
      ['land', () => this.arrive()],
      ['grow', (i: number) => this.wild?.grow(i)],
      [
        'seal',
        (n: number) => {
          this.say(t('hunt.sealed', { n }), CSS.gold, 1.7, true, 40);
          if (n === 3) this.time.delayedCall(2300, () => this.say(t('hunt.awake'), CSS.blood, 2));
        },
      ],
      ['hurt', () => void this.red.setAlpha(0.75)],
      ['combo', (n: number) => this.say(`${n} ${t('hud.combo')}`, CSS.cyan, 0.8, true)],
      [
        'say',
        (k: string) =>
          this.say(
            t(`hud.${k}`),
            GOLDEN.has(k) ? CSS.gold : k === 'ultReady' ? CSS.cyan : k === 'goldOut' ? CSS.dim : CSS.blood,
            k === 'champion' ? 2.6 : k === 'revive' ? 2 : 1.4,
            k === 'champion' || k === 'timeup' || k === 'ultReady' || k === 'goldIn' || k === 'revive',
          ),
      ],
      [
        'rest',
        (n: number) => {
          this.hush();
          this.time.delayedCall(500, () => this.say(t('hud.rest'), CSS.gold, 1.6, true, 42));
          void n;
        },
      ],
      [
        'ult',
        () => {
          this.hush();
          this.cut.start('ult', '', t('ult.name'), t('ult.sub'));
        },
      ],
      [
        'boss',
        (type: number) => {
          const name = t(`boss.${ENEMIES[type].id}`);
          this.bossName.setText(titled(name));
          this.hush();
          if (!params.bot) this.cut.start('boss', ENEMIES[type].id, name, t(`boss.${ENEMIES[type].id}.sub`));
          else this.say(t('hud.boss', { name }), CSS.blood, 1.8);
          this.red.setAlpha(0.9);
        },
      ],
    ];
    for (const [k, f] of on) ev.on(k, f, this);
    this.events.once('shutdown', () => {
      for (const [k, f] of on) ev.off(k, f, this);
    });
    if (save.runs === 0) this.teach();
    if (this.wild) this.arrive();
  }

  /** Açık Dünya: diyarın adı ve seviyesi; ilk gelişte ne yapılacağı. */
  private arrive(): void {
    const w = this.run.world;
    const l = w.land!;
    const big = text(this, cx, 330, t(`land.${l.biome.id}`), 44, '#ffffff', {
      title: true,
      stroke: 9,
      max: 500,
    });
    const sub = text(this, cx, 376, t('hunt.range', { a: l.base, b: l.base + 5 }), 19, CSS.gold, {
      stroke: 6,
    });
    for (const o of [big, sub]) {
      o.setAlpha(0);
      this.tweens.add({
        targets: o,
        alpha: 1,
        duration: 420,
        delay: 420,
        hold: 1500,
        yoyo: true,
        onComplete: () => o.destroy(),
      });
    }
    if (w.hunt!.t > 20 || l.tier > 1) return;
    [
      [3200, 'hunt.tip1'],
      [7200, 'hunt.tip2'],
      [11600, 'hunt.tip3'],
    ].forEach(([at, k]) =>
      this.time.delayedCall(at as number, () => this.say(t(k as string), CSS.cyan, 3, false, 25)),
    );
  }

  /** İlk koşu: yürüme, sonra atılma öğretilir. */
  private teach(): void {
    const tip = text(this, cx, 640, t(isTouch() ? 'menu.hintTouch' : 'menu.hintKeys'), 21, CSS.ink, {
      stroke: 7,
      wrap: 440,
    });
    const hand = this.add.graphics();
    hand.fillStyle(0x9ff6ff, 0.9).fillCircle(0, 0, 17);
    hand.lineStyle(3, 0xffffff, 1).strokeCircle(0, 0, 25);
    hand.setPosition(cx - 60, 740).setVisible(isTouch());
    this.tweens.add({ targets: hand, x: cx + 60, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const poll = this.time.addEvent({
      delay: 80,
      loop: true,
      callback: () => {
        if (this.run.hold) return;
        poll.remove();
        hand.destroy();
        this.tweens.add({
          targets: tip,
          alpha: 0,
          delay: 1600,
          duration: 400,
          onComplete: () => tip.destroy(),
        });
        this.time.delayedCall(9000, () => this.say(t('hud.dashTip'), CSS.cyan, 2.6, false, 25));
      },
    });
  }

  /** Yazıyı hemen kaldırır (kesme bandı başlarken). */
  private hush(): void {
    this.tweens.killTweensOf(this.banner);
    this.banner.setAlpha(0);
  }

  private say(s: string, color: string, hold: number, glow = false, size = 36): void {
    // Kesme bandı sürerken araya yazı girmesin
    const u = this.run.world.ultT;
    if (this.run.intro.t >= 0 || (u >= 0 && u < ULT.hit)) return;
    this.tweens.killTweensOf(this.banner);
    this.banner.setText(titled(s)).setFontSize(size).setColor(color).setAlpha(1).setScale(1.25);
    this.tweens.add({ targets: this.banner, scale: 1, duration: 200, ease: 'Back.out' });
    this.tweens.add({ targets: this.banner, alpha: 0, delay: hold * 1000, duration: 380 });
    if (glow) this.blue.setAlpha(0.5);
  }

  update(_t: number, ms: number): void {
    const w = this.run.world;
    const p = w.p;
    const dt = ms / 1000;
    const L = this.last;
    const y = this.top;
    // Barlar
    this.hp += (Math.max(0, p.hp / p.maxHp) - this.hp) * Math.min(1, dt * 9);
    const real = Math.max(0, p.hp / p.maxHp);
    const g = this.bars.clear();
    g.fillStyle(0x05060c, 0.9).fillRect(BAR.x - 2, y + 6, BAR.w + 4, 22);
    g.fillStyle(0x2a0d18, 1).fillRect(BAR.x, y + 8, BAR.w, 18);
    g.fillStyle(0xffc9a0, 0.8).fillRect(BAR.x, y + 8, BAR.w * Math.max(real, this.hp), 18);
    g.fillStyle(0xd62c3f, 1).fillRect(BAR.x, y + 8, BAR.w * real, 18);
    g.fillStyle(0xff7a72, 0.55).fillRect(BAR.x, y + 8, BAR.w * real, 6);
    g.fillStyle(0x05060c, 0.9).fillRect(BAR.x - 2, y + 31, BAR.w + 4, 11);
    g.fillStyle(0x120d2c, 1).fillRect(BAR.x, y + 33, BAR.w, 7);
    g.fillStyle(0x9a4dff, 1).fillRect(BAR.x, y + 33, BAR.w * Math.min(1, p.xp / p.need), 7);
    g.fillStyle(0xe3c8ff, 0.6).fillRect(BAR.x, y + 33, BAR.w * Math.min(1, p.xp / p.need), 2.4);
    const b = w.boss;
    this.bossName.setVisible(b !== null);
    if (b) {
      const x = cx - BOSS_W / 2;
      g.fillStyle(0x05060c, 0.92).fillRect(x - 3, y + 120, BOSS_W + 6, 16);
      g.fillStyle(0x3a0d16, 1).fillRect(x, y + 123, BOSS_W, 10);
      g.fillStyle(0xff4a2e, 1).fillRect(x, y + 123, BOSS_W * Math.max(0, b.hp / b.maxHp), 10);
      g.fillStyle(0xffc27a, 0.6).fillRect(x, y + 123, BOSS_W * Math.max(0, b.hp / b.maxHp), 3);
    }
    // Kombo
    const c = w.comboN;
    const show = c >= 10;
    this.combo$.setVisible(show);
    this.comboL.setVisible(show);
    if (show) {
      if (c !== L.combo) this.combo$.setText(String(c)).setScale(1.16);
      this.combo$.setScale(Math.max(1, this.combo$.scale - dt * 1.6));
      const k = Math.max(0, w.comboT / COMBO.window);
      g.fillStyle(0x05060c, 0.8).fillRect(VIEW.w - 104, y + this.comboY, 90, 6);
      g.fillStyle(0x39cdf0, 1).fillRect(VIEW.w - 14 - 90 * k, y + this.comboY + 1, 90 * k, 4);
    }
    L.combo = c;
    const fury = w.mode === 'fury';
    const left = FURY.sec - w.t;
    const sec = fury ? Math.max(0, Math.ceil(left)) : Math.floor(w.t);
    if (sec !== L.t) {
      L.t = sec;
      this.time$.setText(fmt(sec));
      // Son saniyeler: sayı kızarır ve atar
      if (fury && sec <= 10 && sec > 0) {
        this.time$.setTint(0xff5a4e).setScale(1.35);
        play('tick');
      }
    }
    if (this.time$.scale > 1) this.time$.setScale(Math.max(1, this.time$.scale - dt * 1.2));
    this.vig.setAlpha(this.run.place.vignette);
    // Mola: sıradaki boss ve kalan süre
    const rest = w.mode === 'boss' && w.boss === null && w.restT > 0 && !w.over;
    this.rest$.setVisible(rest && this.run.state !== 'cards');
    if (rest) {
      const n = Math.ceil(w.restT);
      if (n !== this.restN) {
        this.restN = n;
        const name = t(`boss.${nextBossId(w)}`);
        this.rest$.setText(`${t('hud.next', { name })}  ${n}`);
        this.rest$.setScale(Math.min(1, (VIEW.w - 40) / this.rest$.width));
      }
    }
    // Hayatta Kal: boss'a son saniyeler
    const eta = w.mode === 'war' && !b ? Math.ceil(w.nextBoss - w.t) : 99;
    const near = eta > 0 && eta <= SOON;
    this.soon$.setVisible(near);
    if (near && eta !== this.soonN) {
      this.soonN = eta;
      this.soon$.setText(t('hud.soon', { n: eta })).setScale(eta <= 5 ? 1.2 : 1);
    }
    this.wild?.update(dt, y);
    this.arrows(g);
    const ui = ['cards', 'chest', 'paused', 'lands', 'travel'].includes(this.run.state);
    this.toast.update(dt, ui || this.run.intro.t >= 0 || w.ultT >= 0);
    this.prize?.update(dt);
    if (w.kills !== L.kills) this.kills$.setText(String((L.kills = w.kills)));
    const gold = Math.floor(w.gold);
    if (gold !== L.gold) this.gold$.setText(String((L.gold = gold)));
    if (p.lv !== L.lv) this.lv$.setText(String((L.lv = p.lv)));
    if (p.revives !== this.oathN) {
      this.oathN = p.revives;
      this.oaths.forEach((o, i) => {
        const on = i < p.revives;
        o.setAlpha(on ? 1 : 0.28);
        if (on) o.clearTint();
        else o.setTint(0x4a5482);
      });
    }
    if (this.dbg) {
      const f = this.run.perf;
      this.dbg.setText(
        `${f.fps.toFixed(0)} ${f.worst.toFixed(0)} ${w.enemies.count} ${w.fx.count} x${view.k}`,
      );
    }

    // Atılma dolumu
    const spare = p.dashN;
    const k = spare >= w.st.dashMax ? 1 : 1 - Math.max(0, p.dashCd) / w.st.dashCd;
    const a = this.dashArc.clear();
    // Birden çok hakkı varsa üstünde noktalar
    for (let i = 0; w.st.dashMax > 1 && i < w.st.dashMax; i++)
      a.fillStyle(i < spare ? 0x7df3ff : 0x24485a, 1).fillCircle(
        (i - (w.st.dashMax - 1) / 2) * 15,
        -56,
        i < spare ? 5 : 4,
      );
    a.lineStyle(5, k >= 1 || spare > 0 ? 0x7df3ff : 0x2b7d99, 1);
    a.beginPath();
    a.arc(0, 0, 43, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k, false);
    a.strokePath();
    this.dashIc.setAlpha(spare > 0 ? 1 : 0.35);
    this.dashIc.setScale(SCALE.ic_dash * (spare > 0 ? 1.15 + 0.05 * Math.sin(w.t * 6) : 1));

    // Ulti dolumu
    const ready = w.ult >= 1;
    const u = this.ultArc.clear();
    u.lineStyle(5, ready ? 0xd9fdff : 0x8a5cff, 1);
    u.beginPath();
    u.arc(0, 0, 37, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.001, w.ult), false);
    u.strokePath();
    this.ultIc
      .setAlpha(ready ? 1 : 0.35)
      .setScale(SCALE.ic_ult * (ready ? 1.04 + 0.07 * Math.sin(w.t * 7) : 0.92));
    this.ultGlow.setAlpha(ready ? 0.6 + 0.3 * Math.sin(w.t * 7) : 0);
    const it = this.run.intro.t;
    if (it >= 0) this.cut.update(it, INTRO_SEC, dt);
    else this.cut.update(w.ultT, ULT.cutIn, this.run.state === 'paused' ? 0 : dt);

    const low = real < 0.3 && real > 0 ? 0.34 + 0.18 * Math.sin(w.t * 7) : 0;
    this.red.setAlpha(Math.max(low, this.red.alpha - dt * 1.9));
    if (this.blue.alpha > 0) this.blue.setAlpha(Math.max(0, this.blue.alpha - dt * 1.6));

    const j = this.run.joy;
    this.joyBase.setVisible(j.active);
    this.joyKnob.setVisible(j.active);
    if (j.active) {
      const off = cx - view.w / 2;
      const q = j.knob();
      this.joyBase.setPosition(j.ox + off, j.oy + view.top);
      this.joyKnob.setPosition(j.ox + off + q.dx, j.oy + view.top + q.dy);
    }
  }

  /** Ekran dışındaki hazine iblisi ve boss için kenarda ok. */
  private arrows(g: Phaser.GameObjects.Graphics): void {
    const w = this.run.world;
    for (let i = 0; i < w.enemies.count; i++) {
      const e = w.enemies.items[i];
      const gold = e.type === E.gold;
      if (!gold && e !== w.boss) continue;
      this.arrow(g, e.x, e.y, gold ? 0xffc83a : 0xff4a2e);
    }
    // Açık dünyada sıradaki iş her zaman gösterilir
    const goal = w.land?.goal;
    if (goal && !w.boss) this.arrow(g, goal.x, goal.y, GOAL_TINT[goal.kind]);
  }
  private arrow(g: Phaser.GameObjects.Graphics, ax: number, ay: number, tint: number): void {
    const w = this.run.world;
    const dx = (ax - w.p.x) / w.viewHW;
    const dy = (ay - w.p.y) / w.viewHH;
    const m = Math.max(Math.abs(dx), Math.abs(dy));
    if (m < 1) return;
    const [hw, hh] = [view.w / 2 - 34, VIEW.h / 2 - 150];
    const x = cx + (dx / m) * hw;
    const y = VIEW.h / 2 + 20 + (dy / m) * hh;
    const a = Math.atan2(dy * w.viewHH, dx * w.viewHW);
    const s = 13 + 3 * Math.sin(w.t * 9);
    const pt = (r: number, q: number): Phaser.Math.Vector2 =>
      new Phaser.Math.Vector2(x + Math.cos(a + q) * r, y + Math.sin(a + q) * r);
    g.fillStyle(0x05060c, 0.85).fillPoints([pt(s * 1.75, 0), pt(s * 1.4, 2.35), pt(s * 1.4, -2.35)], true);
    g.fillStyle(tint, 1).fillPoints([pt(s * 1.3, 0), pt(s, 2.3), pt(s, -2.3)], true);
  }

  // ---------- pencereler ----------
  /** İkramiyeli sandık */
  private openPrize(got: number[]): void {
    this.close();
    const { picks } = this.run.world;
    // Aynı kart iki kez çıktıysa seviyeler sırayla yazılır
    const levels = got.map((c, i) => (c < 0 ? 0 : picks[c] - got.slice(i + 1).filter((x) => x === c).length));
    this.prize = new Prize(this, got, levels, KIND, () => this.run.closePrize());
    this.overlay.push(...this.prize.parts);
  }

  private close(): void {
    this.prize = null;
    this.tweens.killTweensOf(this.overlay);
    for (const o of this.overlay) o.destroy();
    this.overlay = [];
  }

  private put<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.overlay.push(o);
    return o;
  }

  private dim(a = 0.78): void {
    this.put(this.add.rectangle(cx, VIEW.h / 2, 2400, 1240, 0x04050b, a).setInteractive());
  }

  private openCards(): void {
    this.close();
    this.dim(0.74);
    const run = this.run;
    const chest = run.fromChest;
    this.put(
      text(this, cx, 178, t(chest ? 'lv.chest' : 'lv.title'), 36, chest ? CSS.gold : CSS.cyan, {
        title: true,
        stroke: 6,
        max: VIEW.w - 40,
      }),
    );
    if (chest) this.put(icon(this, cx, 112, 'gem_4', 1.7));
    // Okuma süresi: kartlar soluk gelir, çizgi dolunca parlar ve seçilir olur
    const bar = this.put(this.add.rectangle(cx, 208, 230, 3, chest ? 0xe9b64f : 0x39cdf0));
    this.tweens.add({ targets: bar.setScale(0, 1), scaleX: 1, duration: READ * 1000 });
    const H = 156;
    run.choices.forEach((ci, i) => {
      const c = this.card(ci, i, H);
      const y = 300 + i * (H + 16);
      const at = READ * 1000;
      c.setPosition(cx, y + 40).setAlpha(0);
      this.tweens.add({ targets: c, y, duration: 190, delay: i * 65, ease: 'Cubic.out' });
      this.tweens.add({ targets: c, alpha: 0.7, duration: 190, delay: i * 65 });
      this.tweens.add({ targets: c, alpha: 1, duration: 90, delay: at - 90 });
      this.tweens.add({ targets: c, scale: 1.03, duration: 80, delay: at - 60 + i * 40, yoyo: true });
      this.put(c);
    });
  }

  private card(ci: number, i: number, H: number): Phaser.GameObjects.Container {
    const heal = ci === HEAL;
    const d = heal ? null : CARDS[ci];
    const id = d?.id ?? 'heal';
    const [edge, fill, ink] = KIND[d?.kind ?? 'body'];
    const W = VIEW.w - 44;
    const lv = d ? this.run.world.picks[ci] : 0;
    const g = this.add.graphics();
    plate(g, -W / 2, -H / 2, W, H, fill, edge, { cut: 16, line: 3 });
    g.lineStyle(1, edge, 0.3).strokeRect(-W / 2 + 8, -H / 2 + 8, W - 16, H - 16);
    plate(g, -W / 2 + 18, -50, 100, 100, 0x070912, edge, { cut: 12 });
    const x = -W / 2 + 136;
    const c = this.add.container(0, 0, [
      g,
      icon(this, -W / 2 + 68, 0, `ic_${id}`, 1.32),
      text(this, x, -48, t(`card.${id}.name`), 23, ink, { title: true, ox: 0, max: W - 230 }),
      this.add
        .text(x, -26, t(`card.${id}.desc`, { v: d?.show ?? 0 }), {
          ...style(17, CSS.ink),
          fontStyle: '500',
          wordWrap: wrap(W - 156),
        })
        .setOrigin(0, 0),
    ]);
    const hint = d && !d.from ? evoHint(this.run.world, ci) : -1;
    if (d?.from) {
      // Evrim: iki kaynağı altta görünür
      const y = H / 2 - 28;
      d.from.forEach((q, k) => c.add(icon(this, x + 14 + k * 58, y, `ic_${q}`, 0.62)));
      c.add(text(this, x + 43, y, '+', 20, CSS.gold));
      c.add(text(this, W / 2 - 20, -48, t('lv.evo'), 16, CSS.gold, { ox: 1 }));
      this.tweens.add({
        targets: c.list[1],
        scale: SCALE[`ic_${id}`] * 1.5,
        duration: 480,
        yoyo: true,
        repeat: -1,
      });
    } else if (d) {
      if (hint >= 0) {
        const q = CARDS[hint].id;
        c.add([
          icon(this, W / 2 - 34, H / 2 - 28, `ic_${q}`, 0.6),
          text(this, W / 2 - 58, H / 2 - 27, t('lv.hint'), 13.5, '#ffb0cc', { ox: 1, max: 150 }),
        ]);
      }
      const pips = this.add.graphics();
      for (let k = 0; k < d.max; k++) {
        const px = x + 9 + k * 22;
        const q = [
          [0, -8],
          [8, 0],
          [0, 8],
          [-8, 0],
        ].map(([a, b]) => new Phaser.Math.Vector2(px + a, H / 2 - 26 + b));
        pips.fillStyle(k < lv ? edge : k === lv ? 0xffffff : 0x2a3050, k === lv ? 0.9 : 1);
        pips.fillPoints(q, true);
      }
      c.add(pips);
      c.add(
        text(
          this,
          W / 2 - 20,
          -48,
          lv === 0 ? t('lv.new') : t('lv.level', { n: lv + 1 }),
          15,
          lv === 0 ? CSS.gold : CSS.dim,
          { ox: 1 },
        ),
      );
    }
    c.setSize(W, H).setInteractive({ useHandCursor: true });
    const pick = (): void => {
      play('click');
      this.run.pick(i);
    };
    onTap(c, pick, { press: 0.97, wait: READ, drift: 40 });
    return c;
  }

  /** Düştü: altınla kalkmak ister mi? Süre dolarsa koşu biter. */
  private openDown(cost: number): void {
    this.close();
    this.hush();
    const run = this.run;
    const shade = this.put(this.add.rectangle(cx, VIEW.h / 2, 2400, 1240, 0x04050b, 0).setInteractive());
    this.tweens.add({ targets: shade, fillAlpha: 0.25, duration: 500 });
    const show = <
      T extends Phaser.GameObjects.Text | Phaser.GameObjects.Container | Phaser.GameObjects.Image,
    >(
      o: T,
      delay: number,
    ): T => {
      this.put(o);
      const y = o.y;
      o.setAlpha(0).setY(y + 26);
      this.tweens.add({ targets: o, alpha: 1, y, delay, duration: 260, ease: 'Cubic.out' });
      return o;
    };
    show(text(this, cx, 226, t('res.dead'), 58, CSS.blood, { title: true, stroke: 9, max: 480 }), 260);
    show(text(this, cx, 288, t('down.sub'), 20, CSS.ink, { stroke: 6, wrap: 440 }), 380);
    const go = show(
      button(this, cx, 664, 400, 104, t('down.rise'), () => run.answer(true), {
        size: 38,
        tone: 'gold',
        icon: 'ic_oath',
        iconScale: 1.15,
        wait: 0.9,
      }),
      520,
    );
    go.add([
      icon(this, -28, 74, 'gem_3', 1.2),
      text(this, -10, 74, String(cost), 22, CSS.gold, { stroke: 5, ox: 0 }),
    ]);
    this.tweens.add({ targets: go, scale: 1.04, duration: 520, yoyo: true, repeat: -1, delay: 900 });
    show(
      button(this, cx, 806, 260, 58, t('pause.quit'), () => run.answer(false), {
        tone: 'dim',
        size: 19,
        wait: 0.9,
      }),
      700,
    );
    show(text(this, cx, 858, t('down.once'), 14, CSS.dim, { stroke: 4, max: 480 }), 700);
    const bar = this.put(this.add.rectangle(cx, 594, 380, 5, 0xe9b64f));
    this.tweens.add({
      targets: bar,
      scaleX: 0,
      delay: 900,
      duration: SECOND.wait * 1000,
      onComplete: () => run.answer(false),
    });
  }

  private openPause(): void {
    this.close();
    this.dim();
    this.put(
      text(this, cx, 170, t('pause.title'), 42, CSS.cyan, { title: true, stroke: 6, max: VIEW.w - 40 }),
    );
    const picks = this.run.world.picks;
    const own = CARDS.map((c, i) => [c.id, picks[i]] as const).filter(([, n]) => n > 0);
    // Açık dünyada üstte altı güç, altında kartlar
    const from = this.wild ? this.wild.powers((o) => this.put(o)) : 222;
    const room = this.wild ? 168 : 360;
    if (own.length === 0) this.put(text(this, cx, from + 108 * (room / 360), t('pause.empty'), 18, CSS.dim));
    // Kart çoğaldıkça kareler küçülür: düğmelerin altına inmez
    const cols = this.wild ? (own.length > 14 ? 9 : 7) : own.length > 15 ? 6 : 5;
    const rows = Math.ceil(own.length / cols);
    const cell = Math.min(92, 500 / cols, room / Math.max(1, rows));
    const k = cell / 92;
    own.forEach(([id, n], i) => {
      const x = cx + ((i % cols) - (Math.min(cols, own.length) - 1) / 2) * cell;
      const y = from + cell / 2 + Math.floor(i / cols) * cell;
      const h = 38 * k;
      const g = this.put(this.add.graphics());
      plate(g, x - h, y - h, h * 2, h * 2, 0x0b0f1e, KIND[CARDS.find((c) => c.id === id)!.kind][0], {
        cut: 9 * k,
      });
      this.put(icon(this, x, y - 3 * k, `ic_${id}`, 0.9 * k));
      this.put(text(this, x + 26 * k, y + 26 * k, String(n), 17 * k + 1, '#fff', { stroke: 5 }));
    });
    this.put(button(this, cx, 640, 330, 72, t('pause.resume'), () => this.run.pause(), { size: 27 }));
    if (this.wild) {
      this.put(
        button(this, cx - 88, 730, 166, 58, t('hunt.home'), () => this.run.goHome(), {
          size: 18,
          icon: 'ic_home',
          iconScale: 0.55,
        }),
      );
      this.put(
        button(this, cx + 88, 730, 166, 58, t('hunt.quit'), () => this.run.quit(), { tone: 'dim', size: 18 }),
      );
      return;
    }
    this.put(
      button(this, cx, 730, 330, 58, t('pause.quit'), () => this.run.quit(), { tone: 'dim', size: 20 }),
    );
  }
}
