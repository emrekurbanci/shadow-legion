import Phaser from 'phaser';
import { CARDS, CSS, FONT, PALETTE, RUN, VIEW } from '../config';
import { isBossFloor } from '../meta/tower';
import { ATLAS, FONT_KEY, FR, TEX } from '../art';
import { play, setAudio } from '../audio';
import { persist, save } from '../meta/save';
import { params } from '../params';
import { centerColumn, MAX_W, noTint } from '../ui/screen';
import { t } from '../i18n';
import { fmtTime } from '../meta/time';
import { HEAL_CARD } from '../systems/LevelUp';
import { fit, makeButton, onTap, textStyle, wrap, videoButton } from '../ui/Button';
import { safeTopGame } from '../ui/safeArea';
import type { RunScene } from './Run';

type Bar = Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle;

const PAD = 14;
const BAR_W = VIEW.w - PAD * 2;
const BOSS_W = 360;
/** Kartlar açılınca bu kadar saniye kilitli kalır: koşarken ekrana basan parmak okumadan seçmesin */
const READ_SEC = 0.7;
/** Sayaçlar en fazla bu sıklıkta (sn) yenilenir */
const TEXT_EVERY = 0.25;

/** Koşu sırasında üstte çalışan arayüz sahnesi: HUD, joystick görseli, level-up ve duraklatma menüleri. */
export class HudScene extends Phaser.Scene {
  private run!: RunScene;
  /** Çentik payı (oyun birimi) */
  private oy = 0;
  private hpFill!: Bar;
  private xpFill!: Bar;
  private bossFill!: Bar;
  private bossUi: (Bar | Phaser.GameObjects.Text)[] = [];
  private bossName!: Phaser.GameObjects.Text;
  private dbg: Phaser.GameObjects.BitmapText | null = null;
  private textT = 0;
  private lvText!: Phaser.GameObjects.BitmapText;
  private timeText!: Phaser.GameObjects.BitmapText;
  /** Kule: kat etiketi ve kat ilerleme çubuğu */
  private floorLabel: Phaser.GameObjects.Text | null = null;
  private floorBar: Bar[] = [];
  private killText!: Phaser.GameObjects.BitmapText;
  private killLabel!: Phaser.GameObjects.Text;
  private armyText!: Phaser.GameObjects.BitmapText;
  private banner!: Phaser.GameObjects.Text;
  private bannerHold = 0;
  private lowHp!: Phaser.GameObjects.Image;
  private legionGlow!: Phaser.GameObjects.Image;
  private joyBase!: Phaser.GameObjects.Image;
  private joyKnob!: Phaser.GameObjects.Image;
  private overlay: Phaser.GameObjects.GameObject[] = [];
  private last = { lv: -1, t: -1, kills: -1, army: -1, limit: -1 };

  constructor() {
    super('Hud');
  }

  init(data: { run: RunScene }): void {
    this.run = data.run;
  }

  create(): void {
    this.overlay = [];
    this.last = { lv: -1, t: -1, kills: -1, army: -1, limit: -1 };
    const cx = VIEW.w / 2;

    this.lowHp = this.add
      .image(cx, VIEW.h / 2, TEX.edge)
      .setDisplaySize(VIEW.w, VIEW.h)
      .setTint(0xff2a44)
      .setAlpha(0)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.legionGlow = this.add
      .image(cx, VIEW.h / 2, TEX.edge)
      .setDisplaySize(VIEW.w, VIEW.h)
      .setTint(0x9a6bff)
      .setAlpha(0)
      .setBlendMode(Phaser.BlendModes.ADD);

    centerColumn(this, (w) => {
      this.lowHp.setDisplaySize(w, VIEW.h);
      this.legionGlow.setDisplaySize(w, VIEW.h);
    });
    this.oy = safeTopGame();
    const top = 22 + this.oy;
    this.textT = 0;
    // Barlar: atlas'tan tek piksel, yalnızca genişliği değişir (Graphics her karede yeniden üçgenlenirdi)
    const plain = noTint(this);
    const bar = (x: number, y: number, w: number, h: number, c: number, a = 1): Bar =>
      plain
        ? this.add.rectangle(x, y, Math.max(1, w), h, c, a).setOrigin(0)
        : this.add.image(x, y, ATLAS, FR.px).setOrigin(0).setDisplaySize(w, h).setTint(c).setAlpha(a);
    bar(PAD - 2, top - 2, BAR_W + 4, 18, 0x000000, 0.75);
    bar(PAD, top, BAR_W, 14, 0x3a1220);
    this.hpFill = bar(PAD, top, BAR_W, 14, PALETTE.blood);
    bar(PAD - 2, top + 18, BAR_W + 4, 10, 0x000000, 0.75);
    bar(PAD, top + 20, BAR_W, 6, 0x12303a);
    this.xpFill = bar(PAD, top + 20, 0, 6, PALETTE.xp);

    const bt = (x: number, y: number, size: number, c: number, ox: number): Phaser.GameObjects.BitmapText =>
      this.add.bitmapText(x, y, FONT_KEY, '', size).setOrigin(ox, 0).setTint(c);
    // Etiketler sabit yazı (her dil/alfabe), sayılar bitmap font (sık değişir)
    const lab = (x: number, y: number, s: string, size: number, c: string): Phaser.GameObjects.Text =>
      this.add.text(x, y, s, { ...textStyle(size, c), stroke: '#000', strokeThickness: 4 }).setOrigin(0, 0.5);
    const ly = top + 45;
    const l1 = lab(PAD, ly, t('hud.level'), 18, CSS.gold);
    const l2 = lab(PAD, ly + 28, t('hud.army'), 18, CSS.shadowLight);
    this.killLabel = lab(0, ly, t('hud.kills'), 18, CSS.ink).setOrigin(1, 0.5);
    this.lvText = bt(PAD + l1.width + 6, top + 32, 19, PALETTE.gold, 0);
    this.timeText = bt(cx, top + 32, 22, PALETTE.ink, 0.5);
    this.killText = bt(VIEW.w - PAD, top + 32, 19, PALETTE.ink, 1);
    this.armyText = bt(PAD + l2.width + 6, top + 60, 19, PALETTE.shadowLight, 0);
    this.floorLabel = null;
    this.floorBar = [];
    if (this.run.world.tower) {
      this.floorLabel = lab(cx, ly, t('hud.floor'), 18, CSS.ink).setOrigin(1, 0.5);
      this.timeText.setOrigin(0, 0).setFontSize(26).setTint(PALETTE.gold);
      this.timeText.y = top + 29;
      const bw = 150;
      this.floorBar = [
        bar(cx - bw / 2 - 2, top + 62, bw + 4, 10, 0x000000, 0.75),
        bar(cx - bw / 2, top + 64, bw, 6, 0x2a1a4a),
        bar(cx - bw / 2, top + 64, 0, 6, PALETTE.shadow),
      ];
      this.setFloor(this.run.world.floor);
    }
    this.dbg = params.debug ? bt(PAD, VIEW.h - 90, 15, 0x9dff9d, 0) : null;

    // Boss can barı
    const by = top + 100;
    const bx = cx - BOSS_W / 2;
    this.bossName = lab(cx, by - 17, '', 19, '#ff8a9a').setOrigin(0.5);
    this.bossFill = bar(bx, by, BOSS_W, 12, 0xff2e63);
    this.bossUi = [
      bar(bx - 3, by - 3, BOSS_W + 6, 18, 0x000000, 0.85),
      bar(bx, by, BOSS_W, 12, 0x3a1220),
      this.bossFill,
      this.bossName,
    ];
    this.bossFill.setDepth(1);
    for (const o of this.bossUi) o.setVisible(false);

    this.banner = this.add
      .text(cx, 260, '', {
        ...textStyle(38, CSS.shadowLight, true),
        stroke: '#1a0c33',
        strokeThickness: 7,
        align: 'center',
        wordWrap: wrap(VIEW.w - 60),
      })
      .setOrigin(0.5)
      .setAlpha(0);

    // Duraklat butonu
    const pb = this.add.image(VIEW.w - 38, 118 + this.oy, TEX.pause);
    pb.setInteractive({ useHandCursor: true });
    onTap(pb, () => this.run.togglePause());

    if (this.run.world.tower && save.tower.runs === 0)
      this.showBanner(t('tower.hint'), CSS.shadowLight, 4, 24);

    this.joyBase = this.add.image(0, 0, TEX.joyBase).setVisible(false).setAlpha(0.8);
    this.joyKnob = this.add.image(0, 0, TEX.joyKnob).setVisible(false);

    this.run.events.on('levelup-open', this.openLevelUp, this);
    this.run.events.on('levelup-close', this.closeOverlay, this);
    this.run.events.on('pause-open', this.openPause, this);
    this.run.events.on('pause-close', this.closeOverlay, this);
    this.run.events.on('legion', this.onLegion, this);
    this.run.events.on('player-hit', this.onHit, this);
    this.run.events.on('boss', this.onBoss, this);
    this.run.events.on('victory', this.onVictory, this);
    this.run.events.on('floor', this.onFloor, this);
    this.run.events.on('fallen', this.openFallen, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.run.events.off('levelup-open', this.openLevelUp, this);
      this.run.events.off('levelup-close', this.closeOverlay, this);
      this.run.events.off('pause-open', this.openPause, this);
      this.run.events.off('pause-close', this.closeOverlay, this);
      this.run.events.off('legion', this.onLegion, this);
      this.run.events.off('player-hit', this.onHit, this);
      this.run.events.off('boss', this.onBoss, this);
      this.run.events.off('victory', this.onVictory, this);
      this.run.events.off('floor', this.onFloor, this);
      this.run.events.off('fallen', this.openFallen, this);
    });
  }

  update(_time: number, delta: number): void {
    const w = this.run.world;
    const p = w.p;
    const L = this.last;
    this.hpFill.displayWidth = BAR_W * Math.max(0, Math.min(1, p.hp / p.maxHp));
    this.xpFill.displayWidth = BAR_W * Math.min(1, p.xp / p.need);
    const boss = w.boss;
    if (boss) this.bossFill.displayWidth = BOSS_W * Math.max(0, boss.hp / boss.maxHp);
    if ((boss !== null) !== this.bossFill.visible) for (const o of this.bossUi) o.setVisible(boss !== null);

    this.textT -= delta / 1000;
    if (this.textT <= 0) {
      this.textT = TEXT_EVERY;
      if (p.lv !== L.lv) {
        L.lv = p.lv;
        this.lvText.setText(String(p.lv));
      }
      const sec = Math.floor(w.t);
      if (w.tower) {
        const need = w.floorNeed;
        for (const b of this.floorBar) b.setVisible(need > 0);
        if (need > 0) this.floorBar[2].displayWidth = 150 * Math.min(1, w.floorKills / need);
      } else if (sec !== L.t) {
        L.t = sec;
        this.timeText.setText(sec < RUN.bossAt ? `${fmtTime(sec)} / ${fmtTime(RUN.bossAt)}` : fmtTime(sec));
      }
      if (w.kills !== L.kills) {
        L.kills = w.kills;
        this.killText.setText(String(w.kills));
        this.killLabel.x = VIEW.w - PAD - this.killText.width - 6;
      }
      if (w.army !== L.army || w.st.armyLimit !== L.limit) {
        L.army = w.army;
        L.limit = w.st.armyLimit;
        this.armyText.setText(`${w.army}/${w.st.armyLimit}`);
      }
      if (this.dbg) {
        const f = this.run.perf;
        this.dbg.setText(
          `FPS ${(1000 / f.avg).toFixed(0)}  ort ${f.avg.toFixed(1)}  max ${f.worst.toFixed(0)} ms${f.low ? '  LOW' : ''}\n` +
            `E ${w.enemies.count}  S ${w.shadows.count}  M ${w.shots.count}  FX ${w.fx.count}`,
        );
      }
    }

    // Düşük can uyarısı
    const low = p.hp < p.maxHp * 0.3 ? 0.35 + Math.sin(w.t * 6) * 0.15 : 0;
    const k60 = delta / 16.7;
    this.lowHp.setAlpha(Math.max(low, this.lowHp.alpha - 0.03 * k60));
    if (this.legionGlow.alpha > 0) this.legionGlow.setAlpha(Math.max(0, this.legionGlow.alpha - 0.02 * k60));
    if (this.bannerHold > 0) this.bannerHold -= delta / 1000;
    else if (this.banner.alpha > 0) this.banner.setAlpha(Math.max(0, this.banner.alpha - 0.02 * k60));

    // Joystick görseli
    const j = this.run.joy;
    const sx = this.cameras.main.scrollX;
    if (j.active) {
      const dx = j.px - j.ox;
      const dy = j.py - j.oy;
      const m = Math.sqrt(dx * dx + dy * dy);
      const k = m > 60 ? 60 / m : 1;
      this.joyBase.setVisible(true).setPosition(j.ox + sx, j.oy);
      this.joyKnob.setVisible(true).setPosition(j.ox + sx + dx * k, j.oy + dy * k);
    } else {
      this.joyBase.setVisible(false);
      this.joyKnob.setVisible(false);
    }
  }

  private onLegion(n: number): void {
    this.showBanner(t('hud.legion', { n }), CSS.shadowLight, 0.9);
    this.legionGlow.setAlpha(0.9);
  }

  private showBanner(s: string, color: string, hold: number, size = 38): void {
    this.banner.setFontSize(size).setText(s).setColor(color).setAlpha(1);
    this.bannerHold = hold;
  }

  /** Etiket ve sayı birlikte ortalanır. */
  private setFloor(n: number): void {
    this.timeText.setText(String(n));
    const lw = this.floorLabel?.width ?? 0;
    const x = VIEW.w / 2 - (lw + 8 + this.timeText.width) / 2;
    this.floorLabel?.setX(x + lw);
    this.timeText.x = x + lw + 8;
  }

  private onFloor(n: number, realm: boolean, passed: string): void {
    this.setFloor(n);
    this.tweens.add({ targets: this.timeText, scale: { from: 1.7, to: 1 }, duration: 260, ease: 'Back.out' });
    if (passed) {
      this.showBanner(t('hud.rival', { name: passed }), CSS.gold, 2);
      this.legionGlow.setAlpha(1);
    } else if (realm) {
      this.showBanner(t(`chapter.${this.run.world.ch.id}`), CSS.shadowLight, 1.6);
      this.legionGlow.setAlpha(1);
    } else if (isBossFloor(n)) this.lowHp.setAlpha(0.4);
  }

  private onBoss(final: boolean): void {
    const name = t(final ? `boss.final.${this.run.world.ch.id}` : 'boss.mini');
    this.bossName.setText(name);
    this.showBanner(t('hud.bossComes', { name }), '#ff6a80', 1.8);
    this.lowHp.setAlpha(0.8);
  }

  private onVictory(): void {
    this.showBanner(t('hud.victory'), CSS.gold, 3);
    this.legionGlow.setAlpha(1);
  }

  private onHit(): void {
    this.lowHp.setAlpha(0.5);
  }

  // ---------- Overlay'ler ----------
  private closeOverlay(): void {
    this.tweens.killTweensOf(this.overlay);
    for (const o of this.overlay) o.destroy();
    this.overlay = [];
  }

  private dim(): void {
    const r = this.add.rectangle(VIEW.w / 2, VIEW.h / 2, MAX_W, VIEW.h, 0x07050b, 0.82).setInteractive();
    this.overlay.push(r);
  }

  private addText(
    x: number,
    y: number,
    s: string,
    style: Phaser.Types.GameObjects.Text.TextStyle,
  ): Phaser.GameObjects.Text {
    const o = fit(this.add.text(x, y, s, style).setOrigin(0.5), VIEW.w - 30);
    this.overlay.push(o);
    return o;
  }

  private openLevelUp(choices: number[]): void {
    this.closeOverlay();
    this.dim();
    const cx = VIEW.w / 2;
    this.addText(cx, 150, t('levelup.title'), {
      ...textStyle(40, CSS.xp, true),
      stroke: '#000',
      strokeThickness: 5,
    });
    this.addText(cx, 200, t('levelup.pick'), { ...textStyle(18, CSS.inkDim), fontStyle: '500' });
    const bar = this.add.rectangle(cx, 226, 220, 3, PALETTE.xp).setScale(0, 1);
    this.tweens.add({ targets: bar, scaleX: 1, duration: READ_SEC * 1000 });
    this.overlay.push(bar);

    const cardH = 150;
    const gap = 16;
    const total = choices.length * cardH + (choices.length - 1) * gap;
    const y0 = VIEW.h / 2 - total / 2 + cardH / 2 + 30;
    choices.forEach((ci, i) => {
      const y = y0 + i * (cardH + gap);
      const c = this.makeCard(cx, y, ci, i);
      this.overlay.push(c);
    });
  }

  private makeCard(x: number, y: number, ci: number, i: number): Phaser.GameObjects.Container {
    const w = VIEW.w - 60;
    const h = 150;
    const heal = ci === HEAL_CARD;
    const card = heal ? null : CARDS[ci];
    const army = card?.cat === 'army';
    const edge = army ? PALETTE.shadow : PALETTE.gold;
    const lv = heal ? 0 : this.run.world.picks[ci];

    const g = this.add.graphics();
    g.fillStyle(army ? 0x1c1233 : PALETTE.panel, 1);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 16);
    g.lineStyle(3, edge, 1);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, 16);
    g.fillStyle(0x0d0a14, 1);
    g.fillRoundedRect(-w / 2 + 14, -h / 2 + 14, 78, 78, 14);
    g.lineStyle(2, edge, 0.7);
    g.strokeRoundedRect(-w / 2 + 14, -h / 2 + 14, 78, 78, 14);

    const key = heal ? 'heal' : card!.id;
    const icon = this.add
      .text(-w / 2 + 53, -h / 2 + 53, heal ? '♥' : card!.icon, {
        ...textStyle(40, army ? CSS.shadowLight : CSS.gold, true),
      })
      .setOrigin(0.5);
    const name = this.add.text(-w / 2 + 108, -h / 2 + 16, t(`card.${key}.name`), {
      ...textStyle(22, CSS.ink, true),
      fontFamily: FONT.title,
    });
    const tag = this.add
      .text(w / 2 - 14, -h / 2 + 18, heal ? '' : t(army ? 'cat.army' : 'cat.hero'), {
        ...textStyle(13, army ? CSS.shadowLight : CSS.gold),
        fontStyle: '700',
      })
      .setOrigin(1, 0);
    const desc = this.add.text(-w / 2 + 108, -h / 2 + 52, t(`card.${key}.desc`, { v: card?.disp ?? 0 }), {
      ...textStyle(16, CSS.inkDim),
      fontStyle: '500',
      wordWrap: wrap(w - 128),
    });
    // seviye noktaları
    const dots = this.add.graphics();
    if (card) {
      for (let d = 0; d < card.max; d++) {
        dots.fillStyle(d < lv ? edge : 0x3a2f48, 1);
        dots.fillCircle(-w / 2 + 112 + d * 20, h / 2 - 22, 6);
        if (d === lv) {
          dots.lineStyle(2, 0xffffff, 0.9);
          dots.strokeCircle(-w / 2 + 112 + d * 20, h / 2 - 22, 8);
        }
      }
    }
    const lvTxt = this.add
      .text(
        w / 2 - 16,
        h / 2 - 22,
        heal ? '' : lv === 0 ? t('levelup.new') : t('levelup.lv', { n: lv + 1 }),
        { ...textStyle(15, lv === 0 ? CSS.xp : CSS.ink) },
      )
      .setOrigin(1, 0.5);

    const cont = this.add.container(x, y, [g, icon, name, tag, desc, dots, lvTxt]);
    cont.setSize(w, h);
    cont.setInteractive({ useHandCursor: true });
    fit(name, w - 108 - 24 - tag.width);
    const pick = (): void => {
      play('click');
      this.run.pickChoice(i);
    };
    onTap(cont, pick, { press: 0.97, wait: READ_SEC, drift: 40 });
    // Kilitliyken soluk durur, açılınca parlar
    cont.setAlpha(0.7);
    const at = READ_SEC * 1000;
    this.tweens.add({ targets: cont, alpha: 1, delay: at - 90, duration: 90 });
    this.tweens.add({ targets: cont, scale: 1.03, delay: at - 60 + i * 40, duration: 80, yoyo: true });
    return cont;
  }

  /** Düşen şövalye portalda bir kez videoyla kalkabilir. */
  private openFallen(): void {
    this.closeOverlay();
    this.dim();
    const cx = VIEW.w / 2;
    this.addText(cx, 330, t('results.title'), {
      ...textStyle(54, CSS.blood, true),
      stroke: '#000',
      strokeThickness: 6,
    });
    const rise = videoButton(this, cx, 470, t('ad.rise'), () => this.run.answer(true), {
      w: 330,
      h: 76,
      fontSize: 25,
      wait: 0.5,
    });
    this.tweens.add({
      targets: rise,
      scale: 1.03,
      duration: 620,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut',
    });
    this.overlay.push(rise);
    this.overlay.push(
      makeButton(this, cx, 572, t('ad.end'), () => this.run.answer(false), {
        w: 300,
        h: 56,
        fontSize: 20,
        tone: 'dim',
        wait: 0.5,
      }),
    );
  }

  private openPause(): void {
    this.closeOverlay();
    this.dim();
    const cx = VIEW.w / 2;
    this.addText(cx, 200, t('hud.paused'), {
      ...textStyle(46, CSS.gold, true),
      stroke: '#000',
      strokeThickness: 5,
    });

    // Güçler listesi
    const w = this.run.world;
    const lines: string[] = [];
    for (let i = 0; i < CARDS.length; i++) {
      if (w.picks[i] > 0) lines.push(`${t(`card.${CARDS[i].id}.name`)} ×${w.picks[i]}`);
    }
    this.addText(cx, 275, t('pause.build'), { ...textStyle(15, CSS.inkDim), fontStyle: '500' });
    this.addText(cx, 360, lines.length ? lines.join('  ·  ') : t('pause.noBuild'), {
      ...textStyle(16, CSS.ink),
      fontStyle: '500',
      align: 'center',
      wordWrap: wrap(VIEW.w - 80),
    });

    this.overlay.push(
      makeButton(this, cx, 560, t('pause.resume'), () => this.run.togglePause(), {
        w: 300,
        h: 66,
        fontSize: 26,
      }),
    );
    this.overlay.push(
      makeButton(this, cx, 650, t('pause.restart'), () => this.run.restart(), {
        w: 300,
        h: 56,
        fontSize: 20,
        tone: 'dim',
      }),
    );
    this.overlay.push(
      makeButton(this, cx, 725, t('pause.menu'), () => this.run.toMenu(), {
        w: 300,
        h: 56,
        fontSize: 20,
        tone: 'dim',
      }),
    );
    // Ses / müzik
    const st = save.settings;
    (['sfx', 'music'] as const).forEach((k, i) => {
      const label = (): string => `${t(k === 'sfx' ? 'set.sound' : 'set.music')} ${st[k] ? '✓' : '✕'}`;
      const b = makeButton(
        this,
        cx + (i === 0 ? -77 : 77),
        800,
        label(),
        () => {
          st[k] = !st[k];
          setAudio(st.sfx, st.music);
          persist();
          this.openPause();
        },
        { w: 146, h: 54, fontSize: 18, tone: st[k] ? 'shadow' : 'dim' },
      );
      this.overlay.push(b);
    });
  }
}
