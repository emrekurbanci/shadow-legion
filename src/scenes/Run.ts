import Phaser from 'phaser';
import {
  ENEMY_DEFS,
  ENEMY_INDEX,
  FX,
  HITSTOP_KILL,
  LIMITS,
  QUALITY,
  RUN,
  SHADOW_SCALE,
  SIM,
  VIEW,
} from '../config';
import { ATLAS, FONT_KEY, FR, groundKey, WALK_FRAMES } from '../art';
import { play, playEvents, setMood } from '../audio';
import { boardTest, submitBest } from '../board';
import { CHAPTERS } from '../meta/data';
import { applyRun, applyTower, metaBonus, takeGeneral } from '../meta/progress';
import { TOWER } from '../meta/tower';
import { persist, save } from '../meta/save';
import { tele } from '../telemetry';
import { params } from '../params';
import { canReward, cheer, playtime, reward } from '../portal';
import { Bot } from '../systems/Bot';
import { EV } from '../systems/Events';
import { applyCard, rollChoices } from '../systems/LevelUp';
import { GENERAL_KIND } from '../systems/ShadowArmy';
import { World } from '../systems/World';
import { MAX_W } from '../ui/screen';
import { Joystick } from '../ui/Joystick';
import type { ResultsData } from './Results';

/** Bundan erken düşene video sorulmaz (sn) */
const REVIVE_FROM = 45;
export type RunState = 'play' | 'slow' | 'levelup' | 'paused' | 'dead' | 'victory';

const SHOT_FR = [FR.dagger, FR.arrow, FR.fireball];
const GEM_FR = [FR.gem, FR.gemBig, FR.gemHeal];
const FX_FR = [FR.spark, FR.puff, FR.ring, FR.bolt, FR.soul, FR.blast];
const AURA_FR = [FR.aura0, FR.aura1, FR.aura2];
const FIRE_FR = [FR.fire0, FR.fire1, FR.fire2];
/** Kare adları önceden kurulur: döngüde string birleştirme yok. */
const frames = (prefix: string): string[] => Array.from({ length: WALK_FRAMES }, (_, i) => `${prefix}_${i}`);
const E_FR = ENEMY_DEFS.map((d) => frames(d.spr));
const S_FR = ENEMY_DEFS.map((d) => frames(`s_${d.spr}`));
const ARCHER_FR = frames('s_archer');
const HERO_FR = frames('hero');
const RANGED = ENEMY_DEFS.findIndex((d) => d.ai === 'ranged');

const mulColor = (a: number, b: number): number =>
  (Math.round((((a >> 16) & 255) * ((b >> 16) & 255)) / 255) << 16) |
  (Math.round((((a >> 8) & 255) * ((b >> 8) & 255)) / 255) << 8) |
  Math.round(((a & 255) * (b & 255)) / 255);

/** Bir kez düşük kaliteye düşen cihaz, oturum boyunca orada kalır. */
let lowQuality = false;

// Katman derinlikleri (sabit; y-sıralama yok → ucuz)
const D = { ground: 0, gem: 1, shadow: 3, enemy: 4, hero: 5, sword: 6, shot: 7, fxTop: 8, text: 9 };

/** Koşu sahnesi: saf World simülasyonunu sabit adımla sürer ve render eder. */
export class RunScene extends Phaser.Scene {
  world!: World;
  joy!: Joystick;
  state: RunState = 'play';
  choices: number[] = [];
  /** Sonsuz Kule mi, bölüm mü */
  private tower = false;
  private rivalPassed = false;

  private bot: Bot | null = null;
  private endT = 0;
  private settled = false;
  /** Bölüme göre düşman renk tonları */
  private tints: number[] = [];
  /** Performans ölçümü (?debug=1 ve otomatik kalite) */
  readonly perf = { avg: 16.7, worst: 0, low: false };
  private winMs = 0;
  private winN = 0;
  private winWorst = 0;
  private hitstop = 0;
  private slowT = 0;

  private ground!: Phaser.GameObjects.TileSprite;
  private heroSpr!: Phaser.GameObjects.Image;
  private heroF = 0;
  private auraSpr!: Phaser.GameObjects.Image;
  private auraF = 0;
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
  private zSpr: Phaser.GameObjects.Image[] = [];
  private tSpr: Phaser.GameObjects.BitmapText[] = [];
  /** Bu koşuda videoyla dirilindi mi */
  private revived = false;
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

  init(data: { tower?: boolean }): void {
    this.tower = data.tower === true;
    this.revived = false;
  }

  create(): void {
    this.settled = false;
    this.rivalPassed = false;
    const g = takeGeneral(save);
    this.world = new World(
      params.seed,
      g < 0 ? -1 : ENEMY_INDEX[CHAPTERS[g].boss],
      this.tower ? 0 : save.chapters.selected,
      metaBonus(save),
      this.tower,
    );
    persist();
    if (this.tower) tele.towerStart();
    else tele.runStart(this.world.chapter);
    if (params.start > 0) this.world.t = params.start;
    if (lowQuality) this.applyLowQuality();
    this.bot = params.bot ? new Bot() : null;
    this.state = 'play';
    this.endT = 0;
    this.winMs = this.winN = this.winWorst = 0;
    this.hitstop = 0;
    this.slowT = 0;
    this.choices = [];
    this.eSpr = [];
    this.sSpr = [];
    this.shSpr = [];
    this.gSpr = [];
    this.fSpr = [];
    this.swSpr = [];
    this.zSpr = [];
    this.tSpr = [];

    const cam = this.cameras.main;
    cam.setBackgroundColor(0x0d0a14);
    cam.fadeIn(250);

    this.ground = this.add
      .tileSprite(0, VIEW.h / 2, MAX_W, VIEW.h, groundKey(this.world.theme))
      .setScrollFactor(0)
      .setDepth(D.ground);

    const mk = (fr: string, depth: number, scale: number): Phaser.GameObjects.Image =>
      this.add.image(0, 0, ATLAS, fr).setVisible(false).setDepth(depth).setScale(scale);
    for (let i = 0; i < LIMITS.zones; i++) this.zSpr.push(mk(FR.mark, D.ground + 0.6, 1));
    for (let i = 0; i < LIMITS.gems; i++) this.gSpr.push(mk(FR.gem, D.gem, 2));
    for (let i = 0; i < LIMITS.fx; i++) this.fSpr.push(mk(FR.puff, D.fxTop, 1));
    for (let i = 0; i < LIMITS.shadows; i++) this.sSpr.push(mk('s_imp_0', D.shadow, 2));
    for (let i = 0; i < LIMITS.enemies; i++) this.eSpr.push(mk('imp_0', D.enemy, 2));
    for (let i = 0; i < LIMITS.shots; i++) this.shSpr.push(mk(FR.dagger, D.shot, 2));
    for (let i = 0; i < 12; i++) this.swSpr.push(mk(FR.sword, D.sword, 2));
    this.auraSpr = mk(FR.aura0, D.ground + 0.5, 2);
    this.heroSpr = this.add.image(0, 0, ATLAS, HERO_FR[0]).setDepth(D.hero).setScale(2.5);
    for (let i = 0; i < LIMITS.texts; i++) {
      this.tSpr.push(
        this.add.bitmapText(0, 0, FONT_KEY, '', 17).setOrigin(0.5).setVisible(false).setDepth(D.text),
      );
    }
    this.eType = new Int8Array(LIMITS.enemies).fill(-1);
    this.eFlash = new Uint8Array(LIMITS.enemies);
    this.sKind = new Int8Array(LIMITS.shadows).fill(-1);
    this.sFlash = new Uint8Array(LIMITS.shadows);
    this.shKind = new Int8Array(LIMITS.shots).fill(-1);
    this.gKind = new Int8Array(LIMITS.gems).fill(-1);
    this.fKind = new Int8Array(LIMITS.fx).fill(-1);
    this.applyTheme();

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
    setMood('run');
    this.fitView();
    this.scale.on('resize', this.fitView, this);
    this.input.keyboard?.on('keydown', this.onKey);
    this.render(0);
    playtime(true);
  }

  /** Diyarın zemini ve düşman renkleri (kulede 10 katta bir değişir). */
  private applyTheme(): void {
    const ch = this.world.ch;
    this.tints = ENEMY_DEFS.map((d) => (d.boss?.final ? ch.bossTint : mulColor(ch.tint, d.tint ?? 0xffffff)));
    this.eFlash.fill(255); // renkler yeniden uygulansın
    this.ground.setTexture(groundKey(this.world.theme));
  }

  /** Geniş ekranda dünya biraz yakınlaşır: karakterler küçük kalmasın. */
  private fitView(): void {
    const cam = this.cameras.main;
    const w = this.scale.gameSize.width;
    cam.setSize(w, VIEW.h);
    cam.setZoom(w > VIEW.h ? 1.3 : 1);
    this.world.viewHW = w / 2 / cam.zoom;
    this.world.viewHH = VIEW.h / 2 / cam.zoom;
  }

  /** Klavye: 1-2-3 kart seçer, P duraklatır. */
  private onKey = (e: KeyboardEvent): void => {
    if (this.state === 'levelup') {
      const i = Number(e.key) - 1;
      if (i >= 0 && i < this.choices.length) {
        play('click');
        this.pickChoice(i);
      }
    } else if (e.key === 'p' || e.key === 'P') this.togglePause();
  };

  private cleanup(): void {
    this.scale.off('resize', this.fitView, this);
    this.input.keyboard?.off('keydown', this.onKey);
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
      // Sekme arkaya geçtiyse molayı portal kendisi sayar
      if (!document.hidden) playtime(false);
    } else if (this.state === 'paused') {
      this.state = 'play';
      this.joy.setEnabled(true);
      this.events.emit('pause-close');
      playtime(true);
    }
  }

  restart(): void {
    this.settle();
    this.scene.restart({ tower: this.tower });
  }

  /** Yarıda bırakılan koşunun kazancı da verilir; sonuç ekranına gider. */
  toMenu(): void {
    playtime(false);
    this.scene.start('Results', this.results());
  }

  /** Koşunun ödülünü kayda işler (bir koşu için yalnızca bir kez). */
  private settle(): ResultsData['reward'] {
    const w = this.world;
    if (this.settled) return null;
    this.settled = true;
    const killer = ENEMY_DEFS[w.killer]?.id;
    if (this.tower) {
      tele.towerEnd(w.floor, w.over, killer);
      const t = applyTower(save, {
        floor: w.floor,
        floorAt: w.floorAt,
        time: w.t,
        kills: w.kills,
        raised: w.raised,
        // Botun ya da hata ayıklama ekranının sonucu sıralamaya girmez (deneme tablosu hariç)
        ranked: boardTest || !(params.bot || params.debug),
      });
      persist();
      void submitBest();
      return t;
    }
    tele.runEnd(w.chapter, w.t, w.won ? 'win' : w.over ? 'death' : 'quit', killer);
    const r = applyRun(save, {
      chapter: w.chapter,
      time: w.t,
      kills: w.kills,
      raised: w.raised,
      miniboss: w.minibossKilled,
      won: w.won,
      bossSec: w.bossSec,
      bossHits: w.bossHits,
      army: w.peakArmy,
    });
    persist();
    return r;
  }

  private results(): ResultsData {
    const w = this.world;
    const r = save.rival;
    const passed = this.tower && r.floor > 0 && w.floor > r.floor ? r.nick : '';
    if (passed) save.rival = { nick: '', floor: 0 };
    return {
      tower: this.tower,
      floor: w.floor,
      theme: w.theme,
      passed,
      chapter: w.chapter,
      time: w.t,
      kills: w.kills,
      level: w.p.lv,
      peakArmy: w.peakArmy,
      won: w.won,
      reward: this.settle(),
    };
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

  private applyLowQuality(): void {
    lowQuality = true;
    tele.lag();
    this.perf.low = true;
    this.world.fxScale = QUALITY.lowFxFactor;
    this.world.enemyCap = QUALITY.lowEnemyCap;
  }

  /** Kare süresini 2 sn'lik pencerelerde ölçer; cihaz yetişemiyorsa kaliteyi düşürür. */
  private measure(ms: number): void {
    if (ms > 250) return; // sekme değişimi vb.
    this.winMs += ms;
    this.winN++;
    if (ms > this.winWorst) this.winWorst = ms;
    if (this.winMs < QUALITY.windowSec * 1000) return;
    this.perf.avg = this.winMs / this.winN;
    this.perf.worst = this.winWorst;
    this.winMs = this.winN = this.winWorst = 0;
    if (!lowQuality && this.perf.avg > QUALITY.slowFrameMs) this.applyLowQuality();
  }

  // ---------- ana döngü ----------
  update(_time: number, delta: number): void {
    const dtReal = Math.min(delta, 100) / 1000;
    const w = this.world;
    this.joy.update();

    const st = this.state;
    if (st === 'play' || st === 'slow' || st === 'victory') {
      this.measure(this.game.loop.rawDelta);
      if (this.hitstop > 0) {
        this.hitstop -= dtReal;
      } else {
        // Adım süresi gerçek kare süresidir (sabit 1/60 değil): 60/90/120 Hz ekranlarda
        // bazı karelerin 0, bazılarının 2 adım ilerlemesi (titreme) olmaz. Yavaş karede bölünür.
        const dt = dtReal * (st === 'slow' ? SIM.levelUpSlowScale : 1);
        const n = Math.min(SIM.maxStepsPerFrame, Math.ceil(dt / SIM.maxStep - 0.01)) || 1;
        const h = Math.min(dt / n, SIM.maxStep);
        for (let k = 0; k < n; k++) {
          let ix = this.joy.x;
          let iy = this.joy.y;
          if (this.bot) {
            this.bot.think(w);
            ix = this.bot.ix;
            iy = this.bot.iy;
          }
          w.step(h, ix, iy);
          if (w.over) {
            this.onDeath();
            break;
          }
          if (w.won && this.state !== 'victory') {
            this.state = 'victory';
            this.endT = RUN.victorySec;
          }
          if (this.state === 'play' && w.pendingLevelUps > 0) {
            this.state = 'slow';
            this.slowT = SIM.levelUpSlowSec;
          }
        }
        this.drainEvents();
      }
      if (this.state === 'slow') {
        this.slowT -= dtReal;
        if (this.slowT <= 0) this.openLevelUp();
      } else if (this.state === 'victory' && this.endT > 0) {
        this.endT -= dtReal;
        if (this.endT <= 0) {
          this.finish(700);
        }
      }
    }
    this.render(dtReal);
  }

  private onDeath(): void {
    this.state = 'dead';
    setMood('off');
    this.joy.setEnabled(false);
    this.cameras.main.shake(300, 0.012);
    if (!this.revived && !this.bot && this.world.t >= REVIVE_FROM && canReward()) {
      playtime(false);
      this.events.emit('fallen');
    } else this.finish(1100);
  }
  /** Düşen şövalyeye portalda bir kez sorulur: videoyla kalkar ya da koşu biter. */
  answer(yes: boolean): void {
    if (this.state !== 'dead' || this.settled) return;
    if (!yes) {
      this.finish(700);
      return;
    }
    void reward().then((ok) => {
      if (this.state !== 'dead' || this.settled) return;
      if (!ok) {
        this.finish(700);
        return;
      }
      this.revived = true;
      this.world.revive();
      this.events.emit('levelup-close');
      this.state = 'play';
      this.joy.setEnabled(true);
      this.cameras.main.flash(420, 255, 236, 190);
      setMood(this.world.boss ? 'boss' : 'run');
      playtime(true);
    });
  }

  private finish(ms: number): void {
    const cam = this.cameras.main;
    playtime(false);
    this.joy.setEnabled(false);
    // Ödül hemen kaydedilir: oyuncu kararma sırasında uygulamayı kapatsa da kazancı durur
    const data = this.results();
    cam.fadeOut(ms, 13, 10, 20);
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Results', data));
  }

  private drainEvents(): void {
    const ev = this.world.ev;
    playEvents(ev);
    const cam = this.cameras.main;
    for (let i = 0; i < ev.count; i++) {
      switch (ev.kind[i]) {
        case EV.KILL_ELITE:
          this.hitstop = HITSTOP_KILL;
          if (!this.world.boss) setMood('run');
          cam.shake(140, 0.004);
          break;
        case EV.BOSS_SPAWN:
          cam.shake(500, 0.006);
          setMood('boss');
          this.events.emit('boss', ev.v[i] === 1);
          break;
        case EV.FLOOR:
          this.onFloor(ev.v[i]);
          break;
        case EV.VICTORY:
          setMood('off');
          cheer();
          cam.shake(600, 0.01);
          cam.flash(400, 200, 170, 255);
          this.events.emit('victory');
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

  private onFloor(floor: number): void {
    const realm = floor % TOWER.section === 1;
    if (realm) {
      // Kapıdan geçildi: yeni diyar
      this.applyTheme();
      this.cameras.main.flash(450, 150, 110, 255);
      this.cameras.main.shake(350, 0.006);
      setMood('run');
    }
    const r = save.rival;
    const passed = !this.rivalPassed && r.floor > 0 && floor > r.floor;
    if (passed) this.rivalPassed = true;
    this.events.emit('floor', floor, realm, passed ? r.nick : '');
  }

  // ---------- render ----------
  private render(_dt: number): void {
    const w = this.world;
    const p = w.p;
    const cam = this.cameras.main;
    cam.scrollX = p.x - cam.width / 2;
    cam.scrollY = p.y - VIEW.h / 2;
    this.ground.x = cam.width / 2;
    this.ground.tilePositionX = p.x - MAX_W / 2;
    this.ground.tilePositionY = cam.scrollY;
    const t = w.t;

    // Kahraman
    const hs = this.heroSpr;
    hs.x = p.x;
    hs.y = p.y - 8;
    const hf = p.moving ? Math.floor(t * 10) % WALK_FRAMES : 0;
    if (hf !== this.heroF) {
      this.heroF = hf;
      hs.setFrame(HERO_FR[hf]);
    }
    hs.flipX = p.face < 0;
    hs.alpha = p.inv > 0 && Math.floor(t * 20) % 2 ? 0.5 : 1;

    // Elektrik alanı (kareler sabit 48 sanat pikseli yarıçaplı)
    const as = this.auraSpr;
    if (w.st.auraLv > 0) {
      const af = Math.floor(t * 12) % 3;
      if (af !== this.auraF) {
        this.auraF = af;
        as.setFrame(AURA_FR[af]);
      }
      as.setVisible(true).setPosition(p.x, p.y);
      as.setScale(w.st.auraR / 48);
      as.alpha = 0.75 + 0.25 * Math.sin(t * 9);
    } else if (as.visible) as.setVisible(false);

    // Yanan alanlar ve bomba uyarıları
    const za = w.zones.all;
    for (let i = 0; i < za.length; i++) {
      const z = za[i];
      const s = this.zSpr[i];
      if (z.active) {
        s.setVisible(true).setPosition(z.x, z.y);
        if (z.kind === 0) {
          s.setFrame(FIRE_FR[Math.floor(t * 8 + i) % 3]).setScale(z.r / 19);
          s.setTint(0xffffff);
          s.alpha = Math.min(1, z.t * 2.5, (z.max - z.t) * 6 + 0.2);
        } else {
          const k = 1 - z.t / z.max;
          s.setFrame(FR.mark).setScale(z.r / 30);
          s.setTint(k > 0.6 ? 0xff4040 : 0xffb13d);
          s.alpha = 0.6 + 0.4 * Math.sin(k * k * 34);
        }
      } else if (s.visible) s.setVisible(false);
    }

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
        const def = ENEMY_DEFS[e.type];
        // Uyarı anında boss yerinde titrer; aksi hâlde hıza göre yürür
        const f = Math.floor(t * (e.spd > 100 ? 14 : 7) + e.ph) % WALK_FRAMES;
        const key = e.type * WALK_FRAMES + f;
        if (this.eType[i] !== key) {
          this.eType[i] = key;
          s.setFrame(E_FR[e.type][f]);
          s.setScale(def.scale);
        }
        s.setVisible(true);
        s.alpha = e.mist ? 0.26 : 1;
        s.x = e.windup > 0 ? e.x + Math.sin(t * 60) * 2 : e.x;
        s.y = e.y - def.scale;
        s.flipX = e.face < 0;
        // 0 normal, 1 vuruş (beyaz), 2 hücum uyarısı (kırmızı)
        const fl = e.windup > 0 && Math.floor(t * 12) % 2 === 0 ? 2 : e.hit > 0.06 ? 1 : 0;
        const look = fl === 0 ? 10 + e.type : fl;
        if (look !== this.eFlash[i]) {
          this.eFlash[i] = look;
          // ADD: parlar ama çizim (yüz, kanat) görünür kalır
          if (fl === 1) s.setTint(0x808080).setTintMode(Phaser.TintModes.ADD);
          else if (fl === 2) s.setTint(0xb00010).setTintMode(Phaser.TintModes.ADD);
          else s.setTint(this.tints[e.type]).setTintMode(Phaser.TintModes.MULTIPLY);
        }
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
        const f = Math.floor(t * 7 + i * 0.7) % WALK_FRAMES;
        const key = (sh.kind === 1 && sh.src !== RANGED ? 100 : sh.src * WALK_FRAMES) + f;
        if (this.sKind[i] !== key) {
          this.sKind[i] = key;
          s.setFrame(key >= 100 ? ARCHER_FR[f] : S_FR[sh.src][f]);
        }
        s.setVisible(true);
        s.x = sh.x;
        s.y = sh.y - 2;
        s.flipX = sh.face < 0;
        const k = sh.smoke > 0 ? 1 - sh.smoke / 0.4 : 1;
        s.alpha = 0.25 + 0.75 * k;
        const base =
          key >= 100
            ? 2
            : ENEMY_DEFS[sh.src].scale *
              (sh.kind === GENERAL_KIND ? SHADOW_SCALE.general : sh.kind === 2 ? SHADOW_SCALE.big : 1);
        s.setScale(base * (0.4 + 0.6 * k) * (1 + sh.tier * 0.05));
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
          s.setFrame(GEM_FR[g.kind]);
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
          s.setFrame(SHOT_FR[b.kind]);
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
          s.setFrame(FX_FR[f.kind]); // Karışım modu hep NORMAL: her değişim ayrı çizim çağrısı olurdu
          s.setOrigin(0.5, f.kind === 3 ? 1 : 0.5); // yıldırım: alt ucu hedefte
          s.flipX = f.kind === 3 && i % 2 === 0;
        }
        s.setVisible(true);
        s.x = f.x;
        s.y = f.y;
        s.setTint(f.color);
        const k = f.t / f.max;
        if (f.kind === 2) {
          s.setScale((f.R / 31) * (1 - k * k) + 0.05);
          s.alpha = k;
        } else if (f.kind === 3) {
          s.setScale(f.size);
          s.alpha = k > 0.45 && k < 0.6 ? 0.35 : Math.min(1, k * 2.5); // çakıp titrer
        } else if (f.kind === 4) {
          s.setScale(f.size);
          s.alpha = Math.min(1, k * 1.6);
        } else if (f.kind === 5) {
          s.setScale(f.size * (1 - 0.6 * k * k));
          s.alpha = Math.min(1, k * 2);
        } else if (f.kind === 1) {
          s.setScale(f.size * (2.4 - k));
          s.alpha = k * 0.7;
        } else {
          s.setScale(2);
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
          s.setText(String(d.v)).setTint(d.color);
          d.dirty = false;
        }
        s.setVisible(true);
        s.x = d.x;
        s.y = d.y;
        s.alpha = Math.min(1, (d.t / FX.textLife) * 1.6);
      } else if (s.visible) s.setVisible(false);
    }
  }
}
