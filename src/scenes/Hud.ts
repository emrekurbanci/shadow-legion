import Phaser from 'phaser';
import { CARDS, CSS, FONT, PALETTE, VIEW } from '../config';
import { TEX } from '../art';
import { t } from '../i18n';
import { fmtTime } from '../meta/bestTime';
import { HEAL_CARD } from '../systems/LevelUp';
import { makeButton, textStyle } from '../ui/Button';
import { safeTopGame } from '../ui/safeArea';
import type { RunScene } from './Run';

const PAD = 14;
const BAR_W = VIEW.w - PAD * 2;

/** Koşu sırasında üstte çalışan arayüz sahnesi: HUD, joystick görseli, level-up ve duraklatma menüleri. */
export class HudScene extends Phaser.Scene {
  private run!: RunScene;
  /** Çentik payı (oyun birimi) */
  private oy = 0;
  private bars!: Phaser.GameObjects.Graphics;
  private lvText!: Phaser.GameObjects.Text;
  private timeText!: Phaser.GameObjects.Text;
  private killText!: Phaser.GameObjects.Text;
  private armyText!: Phaser.GameObjects.Text;
  private banner!: Phaser.GameObjects.Text;
  private lowHp!: Phaser.GameObjects.Image;
  private legionGlow!: Phaser.GameObjects.Image;
  private joyBase!: Phaser.GameObjects.Image;
  private joyKnob!: Phaser.GameObjects.Image;
  private overlay: Phaser.GameObjects.GameObject[] = [];
  private last = { hp: -1, xp: -1, lv: -1, t: -1, kills: -1, army: -1, limit: -1 };

  constructor() {
    super('Hud');
  }

  init(data: { run: RunScene }): void {
    this.run = data.run;
  }

  create(): void {
    this.overlay = [];
    this.last = { hp: -1, xp: -1, lv: -1, t: -1, kills: -1, army: -1, limit: -1 };
    const cx = VIEW.w / 2;

    this.lowHp = this.add
      .image(cx, VIEW.h / 2, TEX.vignette)
      .setScale(2)
      .setTint(0xc8283c)
      .setAlpha(0)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.legionGlow = this.add
      .image(cx, VIEW.h / 2, TEX.vignette)
      .setScale(2)
      .setTint(0x8b5cf6)
      .setAlpha(0)
      .setBlendMode(Phaser.BlendModes.ADD);

    this.bars = this.add.graphics();
    this.oy = safeTopGame();
    const top = 22 + this.oy;
    const stroke = { stroke: '#000000', strokeThickness: 3 };
    this.lvText = this.add.text(PAD, top + 34, '', { ...textStyle(17, CSS.gold), ...stroke });
    this.timeText = this.add
      .text(cx, top + 34, '', { ...textStyle(19, CSS.ink), ...stroke })
      .setOrigin(0.5, 0);
    this.killText = this.add
      .text(VIEW.w - PAD, top + 34, '', { ...textStyle(17, CSS.ink), ...stroke })
      .setOrigin(1, 0);
    this.armyText = this.add.text(PAD, top + 62, '', { ...textStyle(17, CSS.shadowLight), ...stroke });
    this.banner = this.add
      .text(cx, 260, '', { ...textStyle(40, CSS.shadowLight, true), stroke: '#2a1660', strokeThickness: 7 })
      .setOrigin(0.5)
      .setAlpha(0);

    // Duraklat butonu
    const pb = this.add.container(VIEW.w - 38, 118 + this.oy);
    const pg = this.add.graphics();
    pg.fillStyle(0x1a1424, 0.8);
    pg.fillCircle(0, 0, 24);
    pg.lineStyle(2, PALETTE.gold, 0.9);
    pg.strokeCircle(0, 0, 24);
    pg.fillStyle(PALETTE.gold, 1);
    pg.fillRect(-7, -9, 5, 18);
    pg.fillRect(2, -9, 5, 18);
    pb.add(pg);
    pb.setSize(56, 56);
    pb.setInteractive({ useHandCursor: true });
    pb.on('pointerup', () => this.run.togglePause());

    this.joyBase = this.add.image(0, 0, TEX.joyBase).setVisible(false).setAlpha(0.8);
    this.joyKnob = this.add.image(0, 0, TEX.joyKnob).setVisible(false);

    this.run.events.on('levelup-open', this.openLevelUp, this);
    this.run.events.on('levelup-close', this.closeOverlay, this);
    this.run.events.on('pause-open', this.openPause, this);
    this.run.events.on('pause-close', this.closeOverlay, this);
    this.run.events.on('legion', this.onLegion, this);
    this.run.events.on('player-hit', this.onHit, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.run.events.off('levelup-open', this.openLevelUp, this);
      this.run.events.off('levelup-close', this.closeOverlay, this);
      this.run.events.off('pause-open', this.openPause, this);
      this.run.events.off('pause-close', this.closeOverlay, this);
      this.run.events.off('legion', this.onLegion, this);
      this.run.events.off('player-hit', this.onHit, this);
    });
  }

  update(): void {
    const w = this.run.world;
    const p = w.p;
    const L = this.last;
    const hp = Math.round((p.hp / p.maxHp) * 200);
    const xp = Math.round((p.xp / p.need) * 200);
    if (hp !== L.hp || xp !== L.xp) {
      L.hp = hp;
      L.xp = xp;
      const g = this.bars;
      g.clear();
      g.fillStyle(0x000000, 0.5);
      const y = 22 + this.oy;
      g.fillRoundedRect(PAD, y, BAR_W, 14, 7);
      g.fillRoundedRect(PAD, y + 18, BAR_W, 8, 4);
      g.fillStyle(PALETTE.blood, 1);
      if (hp > 0) g.fillRoundedRect(PAD, y, (BAR_W * hp) / 200, 14, 7);
      g.fillStyle(PALETTE.xp, 1);
      if (xp > 0) g.fillRoundedRect(PAD, y + 18, (BAR_W * xp) / 200, 8, 4);
      g.lineStyle(1, 0xffffff, 0.15);
      g.strokeRoundedRect(PAD, y, BAR_W, 14, 7);
    }
    if (p.lv !== L.lv) {
      L.lv = p.lv;
      this.lvText.setText(t('hud.level', { n: p.lv }));
    }
    const sec = Math.floor(w.t);
    if (sec !== L.t) {
      L.t = sec;
      this.timeText.setText(fmtTime(sec));
    }
    if (w.kills !== L.kills) {
      L.kills = w.kills;
      this.killText.setText(t('hud.kills', { n: w.kills }));
    }
    if (w.army !== L.army || w.st.armyLimit !== L.limit) {
      L.army = w.army;
      L.limit = w.st.armyLimit;
      this.armyText.setText(t('hud.army', { n: w.army, max: w.st.armyLimit }));
    }

    // Düşük can uyarısı
    const low = p.hp < p.maxHp * 0.3 ? 0.35 + Math.sin(w.t * 6) * 0.15 : 0;
    this.lowHp.setAlpha(low);
    if (this.legionGlow.alpha > 0) this.legionGlow.setAlpha(Math.max(0, this.legionGlow.alpha - 0.02));
    if (this.banner.alpha > 0) this.banner.setAlpha(Math.max(0, this.banner.alpha - 0.012));

    // Joystick görseli
    const j = this.run.joy;
    if (j.active) {
      const dx = j.px - j.ox;
      const dy = j.py - j.oy;
      const m = Math.sqrt(dx * dx + dy * dy);
      const k = m > 60 ? 60 / m : 1;
      this.joyBase.setVisible(true).setPosition(j.ox, j.oy);
      this.joyKnob.setVisible(true).setPosition(j.ox + dx * k, j.oy + dy * k);
    } else {
      this.joyBase.setVisible(false);
      this.joyKnob.setVisible(false);
    }
  }

  private onLegion(n: number): void {
    this.banner.setText(t('hud.legion', { n })).setAlpha(1);
    this.legionGlow.setAlpha(0.9);
  }

  private onHit(): void {
    this.lowHp.setAlpha(0.5);
  }

  // ---------- Overlay'ler ----------
  private closeOverlay(): void {
    for (const o of this.overlay) o.destroy();
    this.overlay = [];
  }

  private dim(): void {
    const r = this.add.rectangle(VIEW.w / 2, VIEW.h / 2, VIEW.w, VIEW.h, 0x07050b, 0.82).setInteractive();
    this.overlay.push(r);
  }

  private addText(
    x: number,
    y: number,
    s: string,
    style: Phaser.Types.GameObjects.Text.TextStyle,
  ): Phaser.GameObjects.Text {
    const o = this.add.text(x, y, s, style).setOrigin(0.5);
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
      wordWrap: { width: w - 128 },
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
    cont.on('pointerdown', () => cont.setScale(0.97));
    cont.on('pointerout', () => cont.setScale(1));
    cont.on('pointerup', () => this.run.pickChoice(i));
    return cont;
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
      wordWrap: { width: VIEW.w - 80 },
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
  }
}
