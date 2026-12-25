import Phaser from 'phaser';
import { ATLAS, SCALE } from '../art/atlas';
import { ownEyes } from '../art/film';
import { FONT } from '../art/font';
import { TEX } from '../art/scenery';
import { play } from '../audio';
import {
  CARDS,
  CHOICES,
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
import { getLang, t } from '../i18n';
import { slotOf, type FormId, type Item } from '../gear';
import { FURY } from '../modes';
import { params } from '../params';
import { canReward } from '../portal';
import { save } from '../save';
import type { Goal } from '../meta/goals';
import { evoHint, HEAL } from '../sim/cards';
import { nextBossId } from '../sim/enemies';
import { CutIn } from '../ui/CutIn';
import { ultName } from '../ui/Gear';
import { GOAL_TINT, HuntHud } from '../ui/HuntHud';
import { button, icon, onTap, plate, style, text, titled, videoButton, wrap } from '../ui/kit';
import { Prize } from '../ui/Prize';
import { Toast } from '../ui/Toast';
import { HAPPEN_ICON, HAPPEN_TINT } from '../ui/Wild';
import { stick } from '../ui/Joystick';
import { css, fmt, isTouch, safeSide, safeTop, uiCamera, view } from '../ui/view';
import { INTRO_SEC, type RunScene } from './Run';

const BOSS_W = 380;
/** Ulti kesmesinin kenarları silahın ışığında yanar */
const ULT_TONE: Partial<Record<FormId, number>> = { katana: 0xff86ba, scythe: 0x5cf0a4, hammer: 0xffb040 };
/** Göstergelerin yeri (y: üst kenardan). Dikte üstte tam en, yatayda köşelerde durur. */
interface Spots {
  /** Seviye mührünün kayması, can çubuğu */
  lv: number;
  bar: { x: number; w: number };
  time: { y: number; size: number };
  kills: { x: number; y: number };
  gold: { x: number; y: number };
  oath: { x: number; y: number };
  combo: { x: number; y: number };
  /** Boss adı; çubuğu 14 birim altında */
  boss: number;
  rest: number;
  say: number;
  /** Dikeyde üstten, yatayda alttan */
  toast: number;
  pause: number;
}
function spots(wild: boolean): Spots {
  if (!VIEW.wide)
    return {
      lv: 0,
      bar: { x: 64, w: 404 },
      time: { y: 74, size: 30 },
      kills: { x: 14, y: 74 },
      gold: { x: VIEW.w - 24, y: 74 },
      oath: { x: 30, y: wild ? 142 : 108 },
      // Açık dünyada sağda harita durur: kombo onun altına iner
      combo: { x: VIEW.w - 14, y: wild ? 256 : 132 },
      boss: 106,
      rest: 224,
      say: 306,
      toast: wild ? 218 : 192,
      pause: VIEW.w - 32,
    };
  const side = safeSide();
  const [L, R] = [view.left + side + 6, view.right - side - 6];
  return {
    lv: L,
    bar: { x: L + 64, w: 270 },
    time: { y: 24, size: 34 },
    kills: { x: L + 14, y: 70 },
    // Boss çubuğu ortada aynı hizada durur: altın ona değmesin
    gold: { x: L + (wild ? 322 : 226), y: 70 },
    oath: { x: L + 30, y: wild ? 146 : 108 },
    combo: { x: R - 12, y: wild ? 150 : 86 },
    boss: wild ? 28 : 62,
    rest: 118,
    say: 158,
    toast: 50,
    pause: R - 30,
  };
}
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
const GOLDEN = new Set([
  'champion',
  'revive',
  'timeup',
  'goldIn',
  'gateOpen',
  'sealed',
  'awake',
  'prey',
  'won',
  'dawn',
]);
/** Camgöbeği ve soluk duyurulanlar; uzun cümleler küçük harfle */
const COOL = new Set(['ultReady', 'star', 'dusk']);
const FAINT = new Set(['goldOut', 'missed']);
const LONG = new Set(['star', 'prey', 'curse', 'hold', 'dusk']);

export class HudScene extends Phaser.Scene {
  private run!: RunScene;
  private bars!: Phaser.GameObjects.Graphics;
  /** Olayın okundaki simge */
  private hint!: Phaser.GameObjects.Image;
  private time$!: Phaser.GameObjects.BitmapText;
  private lv$!: Phaser.GameObjects.BitmapText;
  private kills$!: Phaser.GameObjects.BitmapText;
  private gold$!: Phaser.GameObjects.BitmapText;
  private combo$!: Phaser.GameObjects.BitmapText;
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
  private at!: Spots;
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
    const { cx, cy, wide } = VIEW;
    const wild = this.run.world.land !== null;
    const at = (this.at = spots(wild));
    const full = (key: string, tint: number, add: boolean): Phaser.GameObjects.Image => {
      const im = this.add.image(cx, cy, key).setTint(tint);
      return add ? im.setBlendMode(Phaser.BlendModes.ADD).setAlpha(0) : im;
    };
    const vig = (this.vig = full(TEX.vignette, 0xffffff, false));
    this.red = full(TEX.edge, 0xff2036, true);
    this.blue = full(TEX.edge, 0x22c8ff, true);

    this.bars = this.add.graphics();
    this.hint = this.add.image(0, 0, ATLAS, 'px').setVisible(false);
    const num = (
      x: number,
      yy: number,
      size: number,
      ox: number,
      tint = 0xffffff,
    ): Phaser.GameObjects.BitmapText =>
      this.add.bitmapText(x, yy, FONT, '', size).setOrigin(ox, 0.5).setTint(tint);
    // Seviye mührü
    const g = this.add.graphics().setX(at.lv);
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
    this.lv$ = num(at.lv + 34, y + 25, 25, 0.5, 0xd9fdff);
    this.time$ = num(cx, y + at.time.y, at.time.size, 0.5).setVisible(!wild);
    const kl = text(this, at.kills.x, y + at.kills.y, t('hud.kills'), 15, CSS.dim, { ox: 0, stroke: 4 });
    this.kills$ = num(at.kills.x + 6 + kl.width, y + at.kills.y, 20, 0);
    const coin = icon(this, at.gold.x, y + at.gold.y, 'gem_3', 1.15);
    this.gold$ = num(at.gold.x - 14, y + at.gold.y, 20, 1, 0xf0c76a);

    // Yeminler: her biri bir diriliş; harcanan söner
    this.oaths = Array.from({ length: this.run.world.p.revives }, (_, i) =>
      icon(this, at.oath.x + i * 38, y + at.oath.y, 'ic_oath', 0.56),
    );
    const { x: ox, y: oy } = at.combo;
    this.combo$ = num(ox, y + oy, 40, 1, 0x9ff6ff);
    this.comboL = text(this, ox - 2, y + oy + 30, t('hud.combo'), 15, CSS.cyan, { ox: 1, stroke: 4 });
    this.bossName = text(this, cx, y + at.boss, '', 19, '#ffb3a6', { title: true, stroke: 5 });
    // Boss Yarışı: molada sıradaki boss ve geri sayım
    this.rest$ = text(this, cx, y + at.rest, '', 21, CSS.gold, { stroke: 6, max: 500 }).setVisible(false);
    this.soon$ = text(this, cx, y + at.boss - 2, '', 17, '#ffb3a6', { stroke: 5 }).setVisible(false);
    // Yatayda ortada boss çubuğu ve duyurular durur: haber alttan çıkar
    this.toast = wide
      ? new Toast(this, () => view.bottom - at.toast, 1)
      : new Toast(this, () => this.top + at.toast);
    this.banner = this.add
      .text(cx, at.say, '', {
        ...style(38, CSS.ink, true),
        stroke: '#05060c',
        strokeThickness: 8,
        align: 'center',
        wordWrap: wrap(wide ? 780 : VIEW.w - 50),
      })
      .setOrigin(0.5)
      .setAlpha(0);

    // Duraklat
    const pb = this.add.container(at.pause, y + 26);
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

    this.wild = wild ? new HuntHud(this, this.run, y, wide ? { x: at.lv, right: at.pause } : null) : null;
    this.cut = new CutIn(this, ownEyes(this, save.suit));
    this.dbg = params.debug ? num(view.left + 14, view.bottom - 30, 14, 0, 0x9dff9d) : null;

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
    const { w: w0 } = view;
    uiCamera(this, (w, h) => {
      // Yatayda köşelere tutunan parçalar yeni ene göre baştan kurulur
      if (wide && w !== w0) {
        this.scene.restart(this.scene.settings.data);
        return;
      }
      const d = 8 + safeTop() - this.top;
      this.top += d;
      for (const o of tops) o.y += d;
      for (const im of [vig, this.red, this.blue]) im.setDisplaySize(w + 4, h + 4);
      if (!wide) {
        const x = cx + Math.min(w / 2, 620) - 74;
        this.dashBtn.setPosition(x, view.bottom - 118);
        this.ultBtn.setPosition(x + 8, view.bottom - 226);
        this.wild?.btn.setPosition(x - 106, view.bottom - 88);
        return;
      }
      // Parmak ölçüsü: tablette ve bilgisayarda düğmeler büyüyüp ekranı kapatmasın
      const k = Math.max(0.64, Math.min(1.15, css(47) / 43));
      const x = view.right - safeSide() - 20 * k;
      const low = view.bottom - (isTouch() ? 14 : 30) * k;
      this.dashBtn.setPosition(x - 52 * k, low - 56 * k).setScale(k);
      this.ultBtn.setPosition(x - 42 * k, low - 160 * k).setScale(k);
      this.wild?.btn.setPosition(x - 162 * k, low - 46 * k).setScale(k);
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
      [
        'item',
        (it: Item, how: 'worn' | 'better' | 'bag' | 'sold') =>
          this.toast.item(it, how, this.run.world.slotLv[slotOf(it)]),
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
      [
        'atlas',
        () => {
          this.close();
          this.hush();
          this.dim();
          this.wild?.atlas((o) => this.put(o));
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
            GOLDEN.has(k) ? CSS.gold : COOL.has(k) ? CSS.cyan : FAINT.has(k) ? CSS.dim : CSS.blood,
            k === 'champion' ? 2.6 : k === 'revive' || LONG.has(k) ? 2 : 1.4,
            k === 'champion' || k === 'timeup' || k === 'ultReady' || k === 'goldIn' || k === 'revive',
            LONG.has(k) ? 28 : 36,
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
        (form: FormId) => {
          this.hush();
          // Alt satırda eldeki silahın adı
          const it = this.run.world.worn[0];
          const arm = it ? t(`gear.${it.id}`).toLocaleUpperCase(getLang()) : t('ult.sub');
          this.cut.start('ult', '', ultName(form), arm, ULT_TONE[form]);
        },
      ],
      [
        'ally',
        (type: number) => {
          const id = ENEMIES[type].id;
          this.hush();
          this.cut.start('ally', id, t('hud.ally'), t('ally.joined', { name: t(`boss.${id}`) }));
          this.blue.setAlpha(0.9);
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
    this.nudged = false;
    if (save.runs === 0 && this.run.hold) this.teach();
    if (this.wild && this.run.state === 'play' && this.run.world.t < 1) this.arrive();
    // Ekran döndüyse açık olan pencere yeni yerleşimle geri gelir
    const { state } = this.run;
    if (state === 'cards') this.openCards();
    else if (state === 'paused') this.openPause();
    else if (state === 'chest') this.openPrize(this.run.prize);
    else if (state === 'down') this.openDown(this.run.offer);
    else if (state === 'lands') ev.emit(this.run.shown);
    if (this.run.world.boss) this.bossName.setText(titled(t(`boss.${ENEMIES[this.run.world.boss.type].id}`)));
  }

  /** Açık Dünya: diyarın adı ve seviyesi; ilk gelişte ne yapılacağı. */
  private arrive(): void {
    const w = this.run.world;
    const l = w.land!;
    const { cx, wide } = VIEW;
    const big = text(this, cx, wide ? 186 : 330, t(`land.${l.biome.id}`), 44, '#ffffff', {
      title: true,
      stroke: 9,
      max: 500,
    });
    const sub = text(
      this,
      cx,
      wide ? 232 : 376,
      t('hunt.range', { a: l.base, b: l.base + 5 }),
      19,
      CSS.gold,
      {
        stroke: 6,
      },
    );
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
    const { cx, wide } = VIEW;
    const tip = text(
      this,
      cx,
      wide ? 408 : 640,
      t(isTouch() ? 'menu.hintTouch' : 'menu.hintKeys'),
      21,
      CSS.ink,
      {
        stroke: 7,
        wrap: wide ? 760 : 440,
      },
    );
    const hand = this.add.graphics();
    hand.fillStyle(0x9ff6ff, 0.9).fillCircle(0, 0, 17);
    hand.lineStyle(3, 0xffffff, 1).strokeCircle(0, 0, 25);
    hand.setPosition(cx - 60, wide ? 470 : 740).setVisible(isTouch());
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

  private nudged = false;
  /** İlk ulti dolunca düğmenin yanında ok zıplar; kullanılınca gider. */
  private nudge(): void {
    this.nudged = true;
    const { x, y, scaleX: k } = this.ultBtn;
    const left = x - 44 * k - 40;
    const tip = text(this, 0, 0, t('hud.ultTip'), 24, CSS.gold, { title: true, stroke: 8, ox: 1, max: 330 });
    const g = this.add.graphics();
    g.fillStyle(0x05060c, 1).fillTriangle(8, -17, 8, 17, 36, 0);
    g.fillStyle(0xffd36a, 1).fillTriangle(12, -11, 12, 11, 30, 0);
    const box = this.add.container(left, y, [tip, g]);
    this.tweens.add({
      targets: box,
      x: left + 12,
      duration: 300,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut',
    });
    const ring = this.add.graphics().setPosition(x, y);
    ring.lineStyle(4, 0xffd36a, 1).strokeCircle(0, 0, 38 * k);
    this.tweens.add({ targets: ring, scale: 1.75, alpha: 0, duration: 760, repeat: -1 });
    const poll = this.time.addEvent({
      delay: 60,
      loop: true,
      callback: () => {
        const { state, world } = this.run;
        const show = state === 'play' || state === 'slow';
        box.setVisible(show);
        ring.setVisible(show);
        if (world.ult >= 1 && !world.over) return;
        poll.remove();
        box.destroy();
        ring.destroy();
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
    // Uzun ipucu ekrandan taşmasın: yalnız kısa duyuru büyük doğar
    const pop = size < 30 ? 1.05 : 1.25;
    this.banner.setText(titled(s)).setFontSize(size).setColor(color).setAlpha(1).setScale(pop);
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
    const { bar: BAR, boss: by, combo: cb } = this.at;
    const { cx } = VIEW;
    if (save.runs === 0 && w.ult >= 1 && !this.nudged && !params.bot) this.nudge();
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
      const yy = y + by + 17;
      g.fillStyle(0x05060c, 0.92).fillRect(x - 3, yy - 3, BOSS_W + 6, 16);
      g.fillStyle(0x3a0d16, 1).fillRect(x, yy, BOSS_W, 10);
      g.fillStyle(0xff4a2e, 1).fillRect(x, yy, BOSS_W * Math.max(0, b.hp / b.maxHp), 10);
      g.fillStyle(0xffc27a, 0.6).fillRect(x, yy, BOSS_W * Math.max(0, b.hp / b.maxHp), 3);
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
      g.fillStyle(0x05060c, 0.8).fillRect(cb.x - 90, y + cb.y + 43, 90, 6);
      g.fillStyle(0x39cdf0, 1).fillRect(cb.x - 90 * k, y + cb.y + 44, 90 * k, 4);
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
        this.rest$.setScale(Math.min(1, 500 / this.rest$.width));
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
        `${f.fps.toFixed(0)} ${f.worst.toFixed(0)} ${w.enemies.count} ${w.fx.count} x${view.k.toFixed(2)}`,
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
      const q = j.knob();
      const k = stick() / 58;
      this.joyBase.setPosition(j.ox + view.left, j.oy + view.top).setScale(k);
      this.joyKnob.setPosition(j.ox + view.left + q.dx, j.oy + view.top + q.dy).setScale(k);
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
    // Olayın oku simgeli: hedefinkiyle karışmaz
    const h = w.land?.happen;
    const at = h && !w.boss ? this.arrow(g, h.x, h.y, HAPPEN_TINT[h.kind], true) : null;
    this.hint.setVisible(at !== null);
    if (!h || !at) return;
    const [key, frame, k] = HAPPEN_ICON[h.kind];
    g.fillStyle(0x05060c, 0.85).fillCircle(at[0], at[1], 22);
    g.lineStyle(2.5, HAPPEN_TINT[h.kind], 1).strokeCircle(at[0], at[1], 21);
    this.hint
      .setTexture(key, frame)
      .setPosition(at[0], at[1])
      .setScale(SCALE[frame] * k);
  }
  /** Ekran dışındaki yeri kenarda gösterir; `badge` ise içeride simgeye yer açar ve o yeri döner. */
  private arrow(
    g: Phaser.GameObjects.Graphics,
    ax: number,
    ay: number,
    tint: number,
    badge = false,
  ): [number, number] | null {
    const w = this.run.world;
    const dx = (ax - w.p.x) / w.viewHW;
    const dy = (ay - w.p.y) / w.viewHH;
    const m = Math.max(Math.abs(dx), Math.abs(dy));
    if (m < 1) return null;
    const { cx, cy, wide } = VIEW;
    const [hw, hh] = [view.w / 2 - 34, wide ? view.h / 2 - 84 : cy - 150];
    const x = cx + (dx / m) * hw;
    const y = cy + 20 + (dy / m) * hh;
    const a = Math.atan2(dy * w.viewHH, dx * w.viewHW);
    const s = 13 + 3 * Math.sin(w.t * 9);
    const pt = (r: number, q: number): Phaser.Math.Vector2 =>
      new Phaser.Math.Vector2(x + Math.cos(a + q) * r, y + Math.sin(a + q) * r);
    g.fillStyle(0x05060c, 0.85).fillPoints([pt(s * 1.75, 0), pt(s * 1.4, 2.35), pt(s * 1.4, -2.35)], true);
    g.fillStyle(tint, 1).fillPoints([pt(s * 1.3, 0), pt(s, 2.3), pt(s, -2.3)], true);
    return badge ? [x - Math.cos(a) * 34, y - Math.sin(a) * 34] : null;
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
    this.put(this.add.rectangle(VIEW.cx, VIEW.cy, 2400, 1240, 0x04050b, a).setInteractive());
  }

  /** Kart seçimi: dikte alt alta, yatayda yan yana. */
  private openCards(): void {
    this.close();
    this.dim(0.74);
    const run = this.run;
    const { cx, wide } = VIEW;
    const chest = run.fromChest;
    const title = this.put(
      text(this, cx, wide ? 58 : 178, t(chest ? 'lv.chest' : 'lv.title'), 36, chest ? CSS.gold : CSS.cyan, {
        title: true,
        stroke: 6,
        max: 500,
      }),
    );
    if (chest)
      this.put(
        icon(this, wide ? cx - title.displayWidth / 2 - 40 : cx, wide ? 56 : 112, 'gem_4', wide ? 1.2 : 1.7),
      );
    // Okuma süresi: kartlar soluk gelir, çizgi dolunca parlar ve seçilir olur
    const bar = this.put(this.add.rectangle(cx, wide ? 88 : 208, 230, 3, chest ? 0xe9b64f : 0x39cdf0));
    this.tweens.add({ targets: bar.setScale(0, 1), scaleX: 1, duration: READ * 1000 });
    const H = 156;
    const n = run.choices.length;
    run.choices.forEach((ci, i) => {
      const c = wide ? this.tall(ci, i) : this.card(ci, i, H);
      const x = wide ? cx + (i - (n - 1) / 2) * 304 : cx;
      const y = wide ? 292 : 300 + i * (H + 16);
      const at = READ * 1000;
      c.setPosition(x, y + 40).setAlpha(0);
      this.tweens.add({ targets: c, y, duration: 190, delay: i * 65, ease: 'Cubic.out' });
      this.tweens.add({ targets: c, alpha: 0.7, duration: 190, delay: i * 65 });
      this.tweens.add({ targets: c, alpha: 1, duration: 90, delay: at - 90 });
      this.tweens.add({ targets: c, scale: 1.03, duration: 80, delay: at - 60 + i * 40, yoyo: true });
      this.put(c);
    });
    this.again(cx, wide ? 503 : 300 + n * (H + 16) - 8);
  }

  /** Kartları yenileme düğmesi: kalan hak yazar; bitince portalda videoyla açılır. */
  private again(x: number, y: number): void {
    const { run } = this;
    const { rolls } = run.world;
    // Seçilecek başka kart yoksa yenilemenin anlamı yok
    if (run.choices.length < CHOICES || run.choices.some((i) => i === HEAL)) return;
    const go = (): void => run.reroll();
    if (rolls > 0) {
      const key = isTouch() ? '' : ' [R]';
      this.put(
        button(this, x, y, 236, 48, `${t('lv.reroll')}${key}  ·  ${rolls}`, go, {
          tone: 'dim',
          size: 18,
          wait: READ,
        }),
      );
    } else if (canReward()) this.put(videoButton(this, x, y, 260, 48, t('lv.reroll'), go, 17, READ));
  }

  /** Kartın bilgileri: iki yerleşimde de aynı */
  private facts(ci: number): {
    d: CardDef | null;
    id: string;
    edge: number;
    fill: number;
    ink: string;
    lv: number;
    hint: number;
  } {
    const d = ci === HEAL ? null : CARDS[ci];
    const [edge, fill, ink] = KIND[d?.kind ?? 'body'];
    return {
      d,
      id: d?.id ?? 'heal',
      edge,
      fill,
      ink,
      lv: d ? this.run.world.picks[ci] : 0,
      hint: d && !d.from ? evoHint(this.run.world, ci) : -1,
    };
  }

  /** Seviye taşları; sıradaki beyaz yanar. */
  private pips(x: number, y: number, d: CardDef, lv: number, edge: number): Phaser.GameObjects.Graphics {
    const g = this.add.graphics();
    for (let k = 0; k < d.max; k++) {
      const q = [
        [0, -8],
        [8, 0],
        [0, 8],
        [-8, 0],
      ].map(([a, b]) => new Phaser.Math.Vector2(x + k * 22 + a, y + b));
      g.fillStyle(k < lv ? edge : k === lv ? 0xffffff : 0x2a3050, k === lv ? 0.9 : 1);
      g.fillPoints(q, true);
    }
    return g;
  }

  /** Evrimin simgesi atar. */
  private beat(o: Phaser.GameObjects.GameObject, scale: number): void {
    this.tweens.add({ targets: o, scale, duration: 480, yoyo: true, repeat: -1 });
  }

  private arm(
    c: Phaser.GameObjects.Container,
    i: number,
    w: number,
    h: number,
  ): Phaser.GameObjects.Container {
    c.setSize(w, h).setInteractive({ useHandCursor: true });
    const pick = (): void => {
      play('click');
      this.run.pick(i);
    };
    onTap(c, pick, { press: 0.97, wait: READ, drift: 40 });
    return c;
  }

  /** Yatay ekranın kartı: simge üstte, yazı ortada. */
  private tall(ci: number, i: number): Phaser.GameObjects.Container {
    const { d, id, edge, fill, ink, lv, hint } = this.facts(ci);
    const [W, H] = [288, 344];
    const g = this.add.graphics();
    plate(g, -W / 2, -H / 2, W, H, fill, edge, { cut: 18, line: 3 });
    g.lineStyle(1, edge, 0.3).strokeRect(-W / 2 + 8, -H / 2 + 8, W - 16, H - 16);
    plate(g, -54, -H / 2 + 24, 108, 108, 0x070912, edge, { cut: 13 });
    const pic = icon(this, 0, -H / 2 + 78, `ic_${id}`, 1.42);
    const c = this.add.container(0, 0, [
      g,
      pic,
      text(this, 0, -H / 2 + 172, t(`card.${id}.name`), 22, ink, { title: true, max: W - 34 }),
      this.add
        .text(0, -H / 2 + 192, t(`card.${id}.desc`, { v: d?.show ?? 0 }), {
          ...style(16.5, CSS.ink),
          fontStyle: '500',
          align: 'center',
          wordWrap: wrap(W - 36),
        })
        .setOrigin(0.5, 0),
    ]);
    const note = !d ? '' : d.from ? t('lv.evo') : lv === 0 ? t('lv.new') : t('lv.level', { n: lv + 1 });
    if (note)
      c.add(
        text(this, 0, -H / 2 + 147, note, 14.5, d?.from || lv === 0 ? CSS.gold : CSS.dim, { max: W - 40 }),
      );
    // Bilgisayarda sayı tuşuyla da seçilir
    if (!isTouch()) {
      plate(g, -W / 2 + 14, -H / 2 + 14, 28, 26, 0x070912, 0x4a5482, { cut: 6, line: 1.5 });
      c.add(text(this, -W / 2 + 28, -H / 2 + 27, String(i + 1), 15, CSS.dim));
    }
    if (d?.from) {
      d.from.forEach((q, k) => c.add(icon(this, -30 + k * 60, H / 2 - 38, `ic_${q}`, 0.68)));
      c.add(text(this, 0, H / 2 - 38, '+', 20, CSS.gold));
      this.beat(pic, SCALE[`ic_${id}`] * 1.6);
    } else if (d) {
      c.add(this.pips(-(d.max - 1) * 11, H / 2 - (hint >= 0 ? 58 : 34), d, lv, edge));
      if (hint >= 0) {
        const tx = text(this, -16, H / 2 - 28, t('lv.hint'), 14, '#ffb0cc', { max: 190 });
        c.add([tx, icon(this, tx.displayWidth / 2 + 4, H / 2 - 28, `ic_${CARDS[hint].id}`, 0.54)]);
      }
    }
    return this.arm(c, i, W, H);
  }

  private card(ci: number, i: number, H: number): Phaser.GameObjects.Container {
    const { d, id, edge, fill, ink, lv, hint } = this.facts(ci);
    const W = VIEW.w - 44;
    const g = this.add.graphics();
    plate(g, -W / 2, -H / 2, W, H, fill, edge, { cut: 16, line: 3 });
    g.lineStyle(1, edge, 0.3).strokeRect(-W / 2 + 8, -H / 2 + 8, W - 16, H - 16);
    plate(g, -W / 2 + 18, -50, 100, 100, 0x070912, edge, { cut: 12 });
    const x = -W / 2 + 136;
    const pic = icon(this, -W / 2 + 68, 0, `ic_${id}`, 1.32);
    const c = this.add.container(0, 0, [
      g,
      pic,
      text(this, x, -48, t(`card.${id}.name`), 23, ink, { title: true, ox: 0, max: W - 230 }),
      this.add
        .text(x, -26, t(`card.${id}.desc`, { v: d?.show ?? 0 }), {
          ...style(17, CSS.ink),
          fontStyle: '500',
          wordWrap: wrap(W - 156),
        })
        .setOrigin(0, 0),
    ]);
    if (d?.from) {
      // Evrim: iki kaynağı altta görünür
      const y = H / 2 - 28;
      d.from.forEach((q, k) => c.add(icon(this, x + 14 + k * 58, y, `ic_${q}`, 0.62)));
      c.add(text(this, x + 43, y, '+', 20, CSS.gold));
      c.add(text(this, W / 2 - 20, -48, t('lv.evo'), 16, CSS.gold, { ox: 1 }));
      this.beat(pic, SCALE[`ic_${id}`] * 1.5);
    } else if (d) {
      if (hint >= 0) {
        const q = CARDS[hint].id;
        c.add([
          icon(this, W / 2 - 34, H / 2 - 28, `ic_${q}`, 0.6),
          text(this, W / 2 - 58, H / 2 - 27, t('lv.hint'), 13.5, '#ffb0cc', { ox: 1, max: 150 }),
        ]);
      }
      c.add(this.pips(x + 9, H / 2 - 26, d, lv, edge));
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
    return this.arm(c, i, W, H);
  }

  /** Düştü: altınla ya da videoyla kalkmak ister mi? Süre dolarsa koşu biter. */
  private openDown(cost: number): void {
    this.close();
    this.hush();
    const run = this.run;
    const { cx, cy, wide } = VIEW;
    const ad = run.offerAd;
    // Yatayda şövalye ortada görünür kalsın: yazı üstte, düğmeler altta
    const Y = wide
      ? { title: 78, sub: 128, bar: 352, rise: ad ? 396 : 404, row: cost ? 470 : 412, once: 524 }
      : { title: 226, sub: 288, bar: 594, rise: 664, row: cost ? 800 : 670, once: cost ? 918 : 790 };
    const shade = this.put(this.add.rectangle(cx, cy, 2400, 1240, 0x04050b, 0).setInteractive());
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
    show(text(this, cx, Y.title, t('res.dead'), 58, CSS.blood, { title: true, stroke: 9, max: 480 }), 260);
    const sub = show(
      text(this, cx, Y.sub, t('down.sub'), 20, CSS.ink, { stroke: 6, wrap: wide ? 700 : 440 }),
      380,
    );
    if (cost > 0) {
      const go = show(
        button(this, cx, Y.rise, 400, wide ? (ad ? 66 : 76) : 104, t('down.rise'), () => run.answer(true), {
          size: wide ? 32 : 38,
          tone: 'gold',
          icon: 'ic_oath',
          iconScale: wide ? 0.95 : 1.15,
          wait: 0.9,
        }),
        520,
      );
      go.add([
        icon(this, wide ? 224 : -28, wide ? 0 : 74, 'gem_3', 1.2),
        text(this, wide ? 242 : -10, wide ? 0 : 74, String(cost), 22, CSS.gold, { stroke: 5, ox: 0 }),
      ]);
      this.tweens.add({ targets: go, scale: 1.04, duration: 520, yoyo: true, repeat: -1, delay: 900 });
    }
    const bar = this.put(this.add.rectangle(cx, Y.bar, 380, 5, 0xe9b64f));
    // Süre kalan yerden sürer: video açılırken durur
    const count = (delay: number): void =>
      void this.tweens.add({
        targets: bar,
        scaleX: 0,
        delay,
        duration: Math.max(1.2, SECOND.wait * bar.scaleX) * 1000,
        onComplete: () => run.answer(false),
      });
    if (!ad)
      show(
        button(this, cx, wide ? 486 : 806, 260, wide ? 48 : 58, t('pause.quit'), () => run.answer(false), {
          tone: 'dim',
          size: 19,
          wait: 0.9,
        }),
        520,
      );
    else {
      // İzlemek de vazgeçmek de aynı boyda ve aynı anda belirir
      const [w, h] = wide ? [320, 62] : [400, 66];
      const at = (n: number): [number, number] =>
        wide ? [cx + (n - 0.5) * 336, Y.row] : [cx, Y.row + n * 74];
      const watch = (): void => {
        this.tweens.killTweensOf(bar);
        void run.answerAd().then((ok) => {
          if (ok || run.state !== 'down') return;
          sub.setText(t('ad.none')).setColor(CSS.gold);
          count(600);
        });
      };
      show(videoButton(this, ...at(0), w, h, t('ad.rise'), watch), 520);
      show(
        button(this, ...at(1), w, h, t('pause.quit'), () => run.answer(false), { tone: 'dim', size: 20 }),
        520,
      );
    }
    show(
      text(this, cx, ad ? Y.once : wide ? 526 : 858, t('down.once'), 14, CSS.dim, { stroke: 4, max: 480 }),
      520,
    );
    count(900);
  }

  /** Duraklatma: eldeki kartlar ve düğmeler. Yatayda kartlar solda, düğmeler sağda. */
  private openPause(): void {
    this.close();
    this.dim();
    const { wide } = VIEW;
    const cx = wide ? VIEW.cx - 206 : VIEW.cx;
    this.put(
      text(this, wide ? VIEW.cx + 270 : cx, wide ? 116 : 170, t('pause.title'), wide ? 36 : 42, CSS.cyan, {
        title: true,
        stroke: 6,
        max: wide ? 340 : 500,
      }),
    );
    const picks = this.run.world.picks;
    const own = CARDS.map((c, i) => [c.id, picks[i]] as const).filter(([, n]) => n > 0);
    // Açık dünyada üstte altı güç, altında kartlar
    const up = wide ? -188 : 0;
    const from = this.wild ? this.wild.powers((o) => this.put(o), cx, up) : wide ? 74 : 222;
    const room = this.wild ? (wide ? 236 : 168) : wide ? 420 : 360;
    if (own.length === 0) this.put(text(this, cx, from + 108 * (room / 360), t('pause.empty'), 18, CSS.dim));
    // Kart çoğaldıkça kareler küçülür: düğmelerin altına inmez
    const cols = this.wild ? (own.length > 14 ? 9 : 7) : own.length > 15 ? 6 : 5;
    const rows = Math.ceil(own.length / cols);
    const cell = Math.min(92, 500 / cols, room / Math.max(1, rows));
    const k = cell / 92;
    const y0 = wide && !this.wild ? VIEW.cy - (rows * cell) / 2 : from;
    own.forEach(([id, n], i) => {
      const x = cx + ((i % cols) - (Math.min(cols, own.length) - 1) / 2) * cell;
      const y = y0 + cell / 2 + Math.floor(i / cols) * cell;
      const h = 38 * k;
      const g = this.put(this.add.graphics());
      plate(g, x - h, y - h, h * 2, h * 2, 0x0b0f1e, KIND[CARDS.find((c) => c.id === id)!.kind][0], {
        cut: 9 * k,
      });
      this.put(icon(this, x, y - 3 * k, `ic_${id}`, 0.9 * k));
      this.put(text(this, x + 26 * k, y + 26 * k, String(n), 17 * k + 1, '#fff', { stroke: 5 }));
    });
    const bx = wide ? VIEW.cx + 270 : cx;
    const by = wide ? 212 : 640;
    this.put(button(this, bx, by, 330, 72, t('pause.resume'), () => this.run.pause(), { size: 27 }));
    if (this.wild) {
      this.put(
        button(this, bx - 88, by + 90, 166, 58, t('hunt.home'), () => this.run.goHome(), {
          size: 18,
          icon: 'ic_home',
          iconScale: 0.55,
        }),
      );
      this.put(
        button(this, bx + 88, by + 90, 166, 58, t('hunt.quit'), () => this.run.quit(), {
          tone: 'dim',
          size: 18,
        }),
      );
      this.put(this.wild.bag(bx, by + 164, 342, 62));
      return;
    }
    this.put(
      button(this, bx, by + 90, 330, 58, t('pause.quit'), () => this.run.quit(), { tone: 'dim', size: 20 }),
    );
  }
}
