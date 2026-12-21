import Phaser from 'phaser';
import { ENEMY_DEFS, LIMITS, SIM, VIEW } from '../config';
import { TEX } from '../art';
import { params } from '../params';
import { Bot } from '../systems/Bot';
import { EV } from '../systems/Events';
import { applyCard, rollChoices } from '../systems/LevelUp';
import { shadowTex } from '../systems/ShadowArmy';
import { World } from '../systems/World';
import { Joystick } from '../ui/Joystick';
import { textStyle } from '../ui/Button';
import type { ResultsData } from './Results';

export type RunState = 'play' | 'slow' | 'levelup' | 'paused' | 'dead';

const SHOT_TEX = [TEX.dagger, TEX.arrow, TEX.fireball];
const GEM_TEX = [TEX.gem, TEX.gemBig, TEX.gemHeal];
const FX_TEX = [TEX.spark, TEX.puff, TEX.ring];

// Katman derinlikleri (sabit; y-sıralama yok → ucuz)
const D = { ground: 0, gem: 1, shadow: 3, enemy: 4, hero: 5, sword: 6, shot: 7, fxTop: 8, text: 9 };

/** Koşu sahnesi: saf World simülasyonunu sabit adımla sürer ve render eder. */
export class RunScene extends Phaser.Scene {
  world!: World;
  joy!: Joystick;
  state: RunState = 'play';
  choices: number[] = [];

  private bot: Bot | null = null;
  private acc = 0;
  private hitstop = 0;
  private slowT = 0;
  private deathT = 0;

  private ground!: Phaser.GameObjects.TileSprite;
  private heroSpr!: Phaser.GameObjects.Image;
  private eSpr: Phaser.GameObjects.Image[] = [];
  private eType!: Int8Array;
  private eFlash!: Uint8Array;
  private sSpr: Phaser.GameObjects.Image[] = [];
  private sKind!: Int8Array;
  private sFlash!: Uint8Array;
  private shSpr: Phaser.GameObjects.Image[] = [];
  private shKind!: Int8Array;
  private gSpr: Phaser.GameObjects.Image[] = [];
  private gKind!: Int8Array;
  private fSpr: Phaser.GameObjects.Image[] = [];
  private fKind!: Int8Array;
  private swSpr: Phaser.GameObjects.Image[] = [];
  private tSpr: Phaser.GameObjects.Text[] = [];
  private onVis = (): void => {
    if (document.hidden && this.state === 'play') this.togglePause();
  };
  private onBack = (): void => {
    this.togglePause();
  };
  private onAppPause = (): void => {
    if (this.state === 'play') this.togglePause();
  };

  constructor() {
    super('Run');
  }

  create(): void {
    this.world = new World(params.seed);
    this.bot = params.bot ? new Bot() : null;
    this.state = 'play';
    this.acc = 0;
    this.hitstop = 0;
    this.slowT = 0;
    this.deathT = 0;
    this.choices = [];
    this.eSpr = [];
    this.sSpr = [];
    this.shSpr = [];
    this.gSpr = [];
    this.fSpr = [];
    this.swSpr = [];
    this.tSpr = [];

    const cam = this.cameras.main;
    cam.setBackgroundColor(0x0d0a14);
    cam.fadeIn(250);

    this.ground = this.add
      .tileSprite(0, 0, VIEW.w, VIEW.h, TEX.ground)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(D.ground);

    const mk = (tex: string, depth: number): Phaser.GameObjects.Image =>
      this.add.image(0, 0, tex).setVisible(false).setDepth(depth);
    for (let i = 0; i < LIMITS.gems; i++) this.gSpr.push(mk(TEX.gem, D.gem));
    for (let i = 0; i < LIMITS.fx; i++) this.fSpr.push(mk(TEX.puff, D.fxTop));
    for (let i = 0; i < LIMITS.shadows; i++) this.sSpr.push(mk(TEX.shadowSoldier, D.shadow));
    for (let i = 0; i < LIMITS.enemies; i++) this.eSpr.push(mk(TEX.imp, D.enemy));
    for (let i = 0; i < LIMITS.shots; i++) this.shSpr.push(mk(TEX.dagger, D.shot));
    for (let i = 0; i < 12; i++) this.swSpr.push(mk(TEX.sword, D.sword));
    this.heroSpr = this.add.image(0, 0, TEX.hero).setDepth(D.hero);
    for (let i = 0; i < LIMITS.texts; i++) {
      this.tSpr.push(
        this.add
          .text(0, 0, '', { ...textStyle(15, '#ffffff'), stroke: '#000000', strokeThickness: 3 })
          .setOrigin(0.5)
          .setVisible(false)
          .setDepth(D.text),
      );
    }
    this.eType = new Int8Array(LIMITS.enemies).fill(-1);
    this.eFlash = new Uint8Array(LIMITS.enemies);
    this.sKind = new Int8Array(LIMITS.shadows).fill(-1);
    this.sFlash = new Uint8Array(LIMITS.shadows);
    this.shKind = new Int8Array(LIMITS.shots).fill(-1);
    this.gKind = new Int8Array(LIMITS.gems).fill(-1);
    this.fKind = new Int8Array(LIMITS.fx).fill(-1);

    this.joy = new Joystick(this);
    this.input.keyboard?.on('keydown-ESC', this.onBack);
    this.game.events.on('back-button', this.onBack);
    this.game.events.on('app-pause', this.onAppPause);
    document.addEventListener('visibilitychange', this.onVis);

    this.scene.launch('Hud', { run: this });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup, this);

    if (params.bot || params.debug) {
      (window as unknown as { __SL: unknown }).__SL = { run: this, world: this.world };
    }
    this.render(0);
  }

  private cleanup(): void {
    this.input.keyboard?.off('keydown-ESC', this.onBack);
    this.game.events.off('back-button', this.onBack);
    this.game.events.off('app-pause', this.onAppPause);
    document.removeEventListener('visibilitychange', this.onVis);
    this.joy.destroy();
    this.scene.stop('Hud');
  }

  // ---------- durum geçişleri ----------
  togglePause(): void {
    if (this.state === 'play') {
      this.state = 'paused';
      this.joy.setEnabled(false);
      this.events.emit('pause-open');
    } else if (this.state === 'paused') {
      this.state = 'play';
      this.joy.setEnabled(true);
      this.events.emit('pause-close');
    }
  }

  restart(): void {
    this.scene.restart();
  }

  toMenu(): void {
    this.scene.start('Menu');
  }

  private openLevelUp(): void {
    rollChoices(this.world, this.choices);
    this.state = 'levelup';
    this.joy.setEnabled(false);
    this.events.emit('levelup-open', this.choices);
    if (this.bot) this.pickChoice(this.world.rng.int(this.choices.length));
  }

  pickChoice(i: number): void {
    if (this.state !== 'levelup') return;
    applyCard(this.world, this.choices[i]);
    this.world.pendingLevelUps--;
    this.events.emit('levelup-close');
    if (this.world.pendingLevelUps > 0) {
      this.openLevelUp();
    } else {
      this.state = 'play';
      this.joy.setEnabled(true);
    }
  }

  // ---------- ana döngü ----------
  update(_time: number, delta: number): void {
    const dtReal = Math.min(delta, 100) / 1000;
    const w = this.world;
    this.joy.update();

    if (this.state === 'play' || this.state === 'slow') {
      if (this.hitstop > 0) {
        this.hitstop -= dtReal;
      } else {
        this.acc += dtReal * (this.state === 'slow' ? SIM.levelUpSlowScale : 1);
        let steps = 0;
        while (this.acc >= SIM.step && steps < SIM.maxStepsPerFrame) {
          this.acc -= SIM.step;
          steps++;
          let ix = this.joy.x;
          let iy = this.joy.y;
          if (this.bot) {
            this.bot.think(w);
            ix = this.bot.ix;
            iy = this.bot.iy;
          }
          w.step(SIM.step, ix, iy);
          if (w.over) {
            this.onDeath();
            break;
          }
          if (this.state === 'play' && w.pendingLevelUps > 0) {
            this.state = 'slow';
            this.slowT = SIM.levelUpSlowSec;
          }
        }
        if (steps === SIM.maxStepsPerFrame) this.acc = 0;
        this.drainEvents();
      }
      if (this.state === 'slow') {
        this.slowT -= dtReal;
        if (this.slowT <= 0) this.openLevelUp();
      }
    } else if (this.state === 'dead') {
      this.deathT += dtReal;
    }
    this.render(dtReal);
  }

  private onDeath(): void {
    this.state = 'dead';
    this.joy.setEnabled(false);
    const cam = this.cameras.main;
    cam.shake(300, 0.012);
    cam.fadeOut(1100, 13, 10, 20);
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      const w = this.world;
      const data: ResultsData = { time: w.t, kills: w.kills, level: w.p.lv, peakArmy: w.peakArmy };
      this.scene.start('Results', data);
    });
  }

  private drainEvents(): void {
    const ev = this.world.ev;
    const cam = this.cameras.main;
    for (let i = 0; i < ev.count; i++) {
      switch (ev.kind[i]) {
        case EV.HIT_ELITE:
          this.hitstop = 0.04;
          break;
        case EV.KILL_ELITE:
          cam.shake(140, 0.004);
          break;
        case EV.PLAYER_HIT:
          cam.shake(130, 0.006);
          this.events.emit('player-hit');
          break;
        case EV.LEGION:
          this.events.emit('legion', ev.v[i]);
          break;
        default:
          break;
      }
    }
    ev.clear();
  }

  // ---------- render ----------
  private render(_dt: number): void {
    const w = this.world;
    const p = w.p;
    const cam = this.cameras.main;
    cam.scrollX = p.x - VIEW.w / 2;
    cam.scrollY = p.y - VIEW.h / 2;
    this.ground.tilePositionX = cam.scrollX;
    this.ground.tilePositionY = cam.scrollY;
    const t = w.t;

    // Kahraman
    const hs = this.heroSpr;
    hs.x = p.x;
    hs.y = p.y + (p.moving ? Math.sin(t * 14) * 2 : Math.sin(t * 3));
    hs.flipX = p.face < 0;
    hs.alpha = p.inv > 0 && Math.floor(t * 20) % 2 ? 0.5 : 1;

    // Kılıçlar
    for (let i = 0; i < 12; i++) {
      const s = this.swSpr[i];
      if (i < p.swordN) {
        s.setVisible(true);
        s.x = p.sx[i];
        s.y = p.sy[i];
        s.rotation = p.sa[i] + Math.PI / 2;
      } else if (s.visible) s.setVisible(false);
    }

    // Düşmanlar
    const ea = w.enemies.all;
    for (let i = 0; i < ea.length; i++) {
      const e = ea[i];
      const s = this.eSpr[i];
      if (e.active) {
        if (this.eType[i] !== e.type) {
          this.eType[i] = e.type;
          const def = ENEMY_DEFS[e.type];
          s.setTexture(def.tex);
          s.setScale(def.scale ?? 1);
        }
        s.setVisible(true);
        s.x = e.x;
        s.y = e.y + Math.sin(t * 12 + e.ph) * 1.5;
        s.flipX = e.face < 0;
        const fl = e.hit > 0 ? 1 : 0;
        if (fl !== this.eFlash[i]) {
          this.eFlash[i] = fl;
          if (fl) s.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
          else s.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
        }
        if (ENEMY_DEFS[e.type].ai === 'kamikaze') s.scaleY = 1 + Math.sin(t * 20 + e.ph) * 0.18;
      } else if (s.visible) {
        s.setVisible(false);
      }
    }

    // Gölge ordusu
    const sa = w.shadows.all;
    for (let i = 0; i < sa.length; i++) {
      const sh = sa[i];
      const s = this.sSpr[i];
      if (sh.active) {
        if (this.sKind[i] !== sh.kind) {
          this.sKind[i] = sh.kind;
          s.setTexture(shadowTex(sh.kind));
        }
        s.setVisible(true);
        s.x = sh.x;
        s.y = sh.y + Math.sin(t * 6 + i) * 1.5;
        s.flipX = sh.face < 0;
        const k = sh.smoke > 0 ? 1 - sh.smoke / 0.4 : 1;
        s.alpha = 0.25 + 0.75 * k;
        s.setScale((0.4 + 0.6 * k) * (1 + sh.tier * 0.06));
        s.scaleY *= 1 + Math.sin(t * 6 + i) * 0.03;
        const hurt = sh.hurt > 0 ? 1 : 0;
        if (hurt !== this.sFlash[i]) {
          this.sFlash[i] = hurt;
          if (hurt) s.setTint(0xffb0b0);
          else s.clearTint();
        }
      } else if (s.visible) s.setVisible(false);
    }

    // Kristaller
    const ga = w.gems.all;
    for (let i = 0; i < ga.length; i++) {
      const g = ga[i];
      const s = this.gSpr[i];
      if (g.active) {
        if (this.gKind[i] !== g.kind) {
          this.gKind[i] = g.kind;
          s.setTexture(GEM_TEX[g.kind]);
        }
        s.setVisible(true);
        s.x = g.x;
        s.y = g.y + Math.sin(t * 4 + g.ph) * 2;
      } else if (s.visible) s.setVisible(false);
    }

    // Mermiler
    const sha = w.shots.all;
    for (let i = 0; i < sha.length; i++) {
      const b = sha[i];
      const s = this.shSpr[i];
      if (b.active) {
        if (this.shKind[i] !== b.kind) {
          this.shKind[i] = b.kind;
          s.setTexture(SHOT_TEX[b.kind]);
        }
        s.setVisible(true);
        s.x = b.x;
        s.y = b.y;
        s.rotation = b.a;
      } else if (s.visible) s.setVisible(false);
    }

    // Partiküller
    const fa = w.fx.all;
    for (let i = 0; i < fa.length; i++) {
      const f = fa[i];
      const s = this.fSpr[i];
      if (f.active) {
        if (this.fKind[i] !== f.kind) {
          this.fKind[i] = f.kind;
          s.setTexture(FX_TEX[f.kind]);
          s.setBlendMode(f.kind === 1 ? Phaser.BlendModes.NORMAL : Phaser.BlendModes.ADD);
        }
        s.setVisible(true);
        s.x = f.x;
        s.y = f.y;
        s.setTint(f.color);
        const k = f.t / f.max;
        if (f.kind === 2) {
          s.setScale((f.R / 58) * (1 - k * k) + 0.05);
          s.alpha = k;
        } else if (f.kind === 1) {
          s.setScale(f.size * (1.2 - k * 0.5));
          s.alpha = k * 0.7;
        } else {
          s.setScale(1);
          s.alpha = Math.min(1, k * 2.5);
        }
      } else if (s.visible) s.setVisible(false);
    }

    // Hasar sayıları
    const ta = w.texts.all;
    for (let i = 0; i < ta.length; i++) {
      const d = ta[i];
      const s = this.tSpr[i];
      if (d.active) {
        if (d.dirty) {
          s.setText(String(d.v));
          d.dirty = false;
        }
        s.setVisible(true);
        s.x = d.x;
        s.y = d.y;
        s.alpha = Math.min(1, d.t * 2);
      } else if (s.visible) s.setVisible(false);
    }
  }
}
