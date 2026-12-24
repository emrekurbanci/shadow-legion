import Phaser from 'phaser';
import { ATLAS, HOME, MOB_FRAMES, SCALE } from '../art/atlas';
import { FILM, BAND } from '../art/film';
import { ART, dropArt, endingArt, FIST, introArt, PIC, ULA } from '../art/gallery';
import { HD, TEX } from '../art/scenery';
import { SEAT } from '../art/throne';
import { play, setMood, type Sfx } from '../audio';
import { CSS, VIEW } from '../config';
import { t as tr } from '../i18n';
import { persist, save } from '../save';
import { HeroView } from '../ui/HeroView';
import { KeyView } from '../ui/KeyView';
import { style, text, wrap } from '../ui/kit';
import { Motes, Vista } from '../ui/Vista';
import { safeTop, uiCamera, view } from '../ui/view';

type Img = Phaser.GameObjects.Image;
type Tick = (t: number, dt: number) => void;

export interface StoryData {
  kind: 'intro' | 'end';
  /** Bitince açılacak sahne; yoksa `done` çağrılır (dövüşün üstünde oynarken) */
  next?: string;
  done?: () => void;
}

interface Shot {
  len: number;
  line?: string;
  cues: readonly (readonly [at: number, sfx: Sfx])[];
  make: () => Tick;
}

const cx = VIEW.w / 2;
/** Film bantları */
const TOP = 84;
const BOTTOM = 806;
const clamp = (k: number): number => Math.max(0, Math.min(1, k));
const ease = (k: number): number => {
  const c = clamp(k);
  return c * c * (3 - 2 * c);
};
const out = (k: number): number => 1 - Math.pow(1 - clamp(k), 3);
const mix = (a: number, b: number, k: number): number => {
  const f = (s: number): number => {
    const p = (a >> s) & 255;
    return Math.round(p + (((b >> s) & 255) - p) * k) << s;
  };
  return f(16) | f(8) | f(0);
};

/** Ara sahneler: açılış hikâyesi ve final. Dokununca sonraki kare, "Geç" ile biter. */
export class StoryScene extends Phaser.Scene {
  private info!: StoryData;
  private shots: Shot[] = [];
  private i = -1;
  private at = 0;
  private cue = 0;
  private tick: Tick | null = null;
  private bin: { destroy(): void }[] = [];
  private ready = false;
  private closing = false;
  private gone = false;
  private line!: Phaser.GameObjects.Text;
  private black!: Phaser.GameObjects.Rectangle;
  private white!: Phaser.GameObjects.Rectangle;
  private grain: Phaser.GameObjects.TileSprite | null = null;
  private grainT = 0;
  private quake = 0;

  constructor() {
    super('Story');
  }

  create(d: StoryData): void {
    this.info = d;
    this.i = -1;
    this.at = this.cue = this.quake = 0;
    this.tick = null;
    this.bin = [];
    this.ready = this.closing = this.gone = false;
    this.grain = null;
    this.shots = d.kind === 'intro' ? this.intro() : this.ending();
    setMood('off');

    this.add.rectangle(cx, 480, 2400, 1200, 0x020308).setDepth(-10);
    this.add.rectangle(cx, TOP / 2 - 60, 2400, TOP + 120, 0x000000).setDepth(90);
    this.add.rectangle(cx, (BOTTOM + VIEW.h) / 2 + 60, 2400, VIEW.h - BOTTOM + 120, 0x000000).setDepth(90);
    this.line = this.add
      .text(cx, (BOTTOM + VIEW.h) / 2 - 6, '', {
        ...style(23, '#f2ecff'),
        fontStyle: '600',
        align: 'center',
        wordWrap: wrap(486),
        lineSpacing: 5,
      })
      .setOrigin(0.5)
      .setDepth(95)
      .setAlpha(0);
    this.white = this.add.rectangle(cx, 480, 2400, 1200, 0xffffff).setAlpha(0).setDepth(88);
    this.black = this.add.rectangle(cx, 480, 2400, 1200, 0x000000).setAlpha(1).setDepth(89);

    const skip = text(this, 0, 42 + safeTop(), `${tr('story.skip')}  »`, 19, CSS.ink, { ox: 1, stroke: 5 })
      .setDepth(99)
      .setPadding(18, 14)
      .setOrigin(1, 0.5)
      .setInteractive({ useHandCursor: true });
    skip.on('pointerup', (_p: unknown, _x: unknown, _y: unknown, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.finish();
    });
    uiCamera(this, (w) => {
      skip.setX(cx + Math.min(w, 1500) / 2 - 6);
      // Ekran döndüyse kare yeni genişlikle baştan kurulur
      if (this.ready && this.i >= 0) this.enter(this.i);
    });
    this.input.on('pointerup', () => {
      if (this.ready && this.at > 0.7) this.enter(this.i + 1);
    });
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      if (['Escape', 'Enter', ' '].includes(e.key)) this.finish();
    });
    this.events.once('shutdown', () => {
      this.gone = true;
      this.clear();
    });
    void this.prepare();
  }

  /** Resimler parça parça çizilir; bu sırada ilk cümle karanlıkta okunur. */
  private async prepare(): Promise<void> {
    this.say(this.shots[0].line);
    const list = this.info.kind === 'intro' ? introArt(this) : endingArt(this);
    for (const f of list) {
      if (this.closing || this.gone) return;
      f();
      await new Promise((r) => setTimeout(r, 0));
    }
    if (this.closing || this.gone) return;
    this.ready = true;
    this.grain = this.add
      .tileSprite(cx, 480, view.w + 8, VIEW.h, PIC.grain)
      .setTileScale(1.4)
      .setAlpha(0.55)
      .setDepth(87);
    this.enter(0);
  }

  private say(key?: string): void {
    this.tweens.killTweensOf(this.line);
    if (!key) {
      this.line.setAlpha(0);
      return;
    }
    const s = tr(key);
    if (this.line.text !== s) this.line.setText(s).setAlpha(0);
    this.tweens.add({ targets: this.line, alpha: 1, duration: 420 });
  }

  private clear(): void {
    for (const o of this.bin) o.destroy();
    this.bin = [];
  }

  private enter(i: number): void {
    if (this.closing) return;
    if (i >= this.shots.length) {
      this.finish();
      return;
    }
    this.clear();
    this.i = i;
    this.at = 0;
    this.cue = 0;
    const s = this.shots[i];
    this.black.setAlpha(i === 0 ? 1 : 0);
    this.white.setAlpha(0);
    this.tick = s.make();
    this.tick(0, 0);
    this.say(s.line);
  }

  update(_t: number, ms: number): void {
    const dt = Math.min(ms, 60) / 1000;
    if (!this.ready || this.i < 0) return;
    const s = this.shots[this.i];
    if (!this.closing) {
      this.at += dt;
      while (this.cue < s.cues.length && this.at >= s.cues[this.cue][0]) play(s.cues[this.cue++][1]);
      this.tick?.(this.at, dt);
      if (this.i === 0 && this.at < 0.9) this.black.setAlpha(1 - this.at / 0.9);
    }
    if (this.white.alpha > 0) this.white.setAlpha(Math.max(0, this.white.alpha - dt * 3.4));
    this.quake *= Math.pow(0.02, dt);
    const q = save.shake && this.quake > 0.3 ? this.quake : 0;
    this.cameras.main.centerOn(cx + (Math.random() - 0.5) * q, VIEW.h / 2 + (Math.random() - 0.5) * q);
    this.grainT += dt;
    if (this.grain && this.grainT > 1 / 20) {
      this.grainT = 0;
      this.grain.setTilePosition(Math.random() * 128, Math.random() * 128);
    }
    if (!this.closing && this.at >= s.len) this.enter(this.i + 1);
  }

  private finish(): void {
    if (this.closing) return;
    this.closing = true;
    if (this.info.kind === 'intro' && !save.seen) {
      save.seen = true;
      persist();
    }
    this.tweens.add({ targets: this.line, alpha: 0, duration: 180 });
    this.tweens.add({
      targets: this.black,
      alpha: 1,
      duration: 320,
      onComplete: () => {
        this.clear();
        const { next, done } = this.info;
        if (next) this.scene.start(next);
        else this.scene.stop();
        // Çizim listesinde kalan resim olmasın diye bir kare sonra
        this.game.events.once(Phaser.Core.Events.POST_RENDER, () => dropArt(this));
        done?.();
      },
    });
  }

  // ---------- sahne malzemesi ----------
  private keep<T extends { destroy(): void }>(o: T): T {
    this.bin.push(o);
    return o;
  }

  private hit(power: number, white = 0): void {
    this.quake = power;
    if (white > 0 && save.shake) this.white.setAlpha(white);
  }

  private img(key: string, x: number, y: number, depth: number, scale = 1, frame?: string): Img {
    return this.keep(
      this.add
        .image(x, y, key, frame)
        .setScale(scale / (ART[key] ?? 1))
        .setDepth(depth),
    );
  }

  /** Atlas parçası (kor, ışık, yarasa…). */
  private bit(frame: string, x: number, y: number, depth: number, scale = 1): Img {
    return this.keep(
      this.add
        .image(x, y, HOME[frame] ?? ATLAS, frame)
        .setScale(SCALE[frame] * scale)
        .setDepth(depth),
    );
  }

  private glow(x: number, y: number, size: number, tint: number, a: number, depth: number): Img {
    return this.bit('light', x, y, depth, size).setTint(tint).setAlpha(a).setBlendMode(Phaser.BlendModes.ADD);
  }

  private motes(n: number, tint: number, depth: number, up: number, size = 1): Tick {
    const m = this.keep(new Motes(this, n, tint, depth, up, size));
    return (t, dt) => m.update(t, dt);
  }

  // ---------- açılış ----------
  private intro(): Shot[] {
    return [
      {
        len: 5.6,
        line: 'story.1',
        cues: [
          [0, 'sMoon'],
          [2.4, 'sBell'],
        ],
        make: () => {
          const set = this.keep(new Vista(this, 'night'));
          const fire = this.motes(26, 0xff8a3a, 8, 34);
          const bats = Array.from({ length: 11 }, (_, i) => ({
            im: this.bit('bat_0', 0, 0, 2.6, 0.3 + (i % 4) * 0.1)
              .setTint(0x0c0412)
              .setTintMode(Phaser.TintModes.FILL),
            s: 0.3 + (i % 4) * 0.1,
            o: i * 0.21 + (i % 3) * 0.3,
            y: (i % 5) * 34 - 60 + i * 5,
          }));
          return (t, dt) => {
            const tilt = (1 - ease((t - 0.3) / 4.3)) * 400;
            set.update(t, dt, tilt, 1 + t * 0.012);
            fire(t, dt);
            bats.forEach((b, i) => {
              const u = (t - b.o) / 4.6;
              const f = Math.floor(t * 13 + i * 1.7) % MOB_FRAMES;
              b.im
                .setFrame(`bat_${f}`)
                .setPosition(
                  cx - 330 + u * 760,
                  300 + tilt * 0.35 + b.y - Math.sin(u * 3) * 90 + Math.sin(t * 4 + i) * 9,
                )
                .setVisible(u > 0 && u < 1);
            });
          };
        },
      },
      {
        len: 4.9,
        line: 'story.2',
        cues: [
          [0.1, 'sHorde'],
          [3, 'sThunder'],
        ],
        make: () => this.horde(),
      },
      {
        len: 5,
        line: 'story.3',
        cues: [
          [0.1, 'sKing'],
          [1.5, 'sEyes'],
          [2.9, 'sBraam'],
        ],
        make: () => this.kingShot(),
      },
      {
        len: 6.4,
        line: 'story.4',
        cues: [
          [0.1, 'sUla'],
          [3.5, 'sRune'],
        ],
        make: () => this.ulaShot(),
      },
      {
        len: 3.5,
        line: 'story.5',
        cues: [
          [0.34, 'sGrip'],
          [1.95, 'sEyes'],
        ],
        make: () => this.gripShot(),
      },
      {
        len: 4.6,
        cues: [
          [0, 'sDraw'],
          [0.72, 'sTitle'],
        ],
        make: () => this.titleShot(),
      },
    ];
  }

  /** Karanlıkta açılan gözler, şimşekte görünen sürü. */
  private horde(): Tick {
    const kinds = [
      ['imp', 1, -39],
      ['claw', 6, -40],
      ['horned', 3, -49],
      ['brute', 2, -74],
      ['imp', 1, -39],
    ] as const;
    this.glow(cx, 800, 6, 0x9a1a0a, 0.7, 1).setScale(SCALE.light * 11, SCALE.light * 4);
    const list: {
      body: Img;
      rim: Img;
      eye: Img;
      x: number;
      y: number;
      k: number;
      o: number;
      fx: number;
      fy: number;
      ph: number;
      id: string;
    }[] = [];
    const wide = view.w / VIEW.w;
    for (let r = 0; r < 6; r++) {
      const n = Math.round((9 - r) * wide);
      for (let i = 0; i < n; i++) {
        const k = 0.75 + r * 0.42;
        const [id, ex, ey] = kinds[(i * 3 + r * 2) % kinds.length];
        const x = cx + ((i + 0.5 + (Math.random() - 0.5) * 0.7) / n - 0.5) * (view.w + 60);
        const y = 420 + r * 86 + Math.random() * 26;
        const d = 2 + r;
        const f = Math.random() < 0.5 ? -1 : 1;
        const frame = `${id}_${i % MOB_FRAMES}`;
        const rim = this.bit(frame, x, y, d, k)
          .setTint(0xff5a24)
          .setTintMode(Phaser.TintModes.FILL)
          .setAlpha(0);
        const body = this.bit(frame, x, y, d + 0.1, k)
          .setTint(0x12050c)
          .setTintMode(Phaser.TintModes.FILL)
          .setAlpha(0);
        rim.scaleX *= f;
        body.scaleX *= f;
        const eye = this.img(PIC.eyes, x, y, d + 0.2, k * 0.36);
        list.push({
          body,
          rim,
          eye,
          x,
          y,
          k,
          o: 0.3 + (r / 6) * 1.5 + Math.random() * 1.1,
          fx: ex * f * k,
          fy: ey * k,
          ph: Math.random() * 9,
          id: frame,
        });
      }
    }
    let struck = false;
    return (t) => {
      const go = Math.max(0, t - 3);
      if (go > 0 && !struck) {
        struck = true;
        this.hit(26, 0.8);
      }
      const lunge = 1 + go * go * 0.34;
      for (const p of list) {
        const sx = cx + (p.x - cx) * lunge;
        const sy = 500 + (p.y - 500) * lunge + (go > 0 ? Math.abs(Math.sin(t * 9 + p.ph)) * -8 * p.k : 0);
        const open = ease((t - p.o) / 0.22);
        const blink = Math.sin(t * 1.3 + p.ph) > 0.985 ? 0.1 : 1;
        const e = (p.k * 0.36 * lunge) / ART[PIC.eyes];
        p.eye
          .setPosition(sx + p.fx * lunge, sy + p.fy * lunge)
          .setScale(e, e * open * blink)
          .setVisible(open > 0);
        const a = go > 0 ? 1 : 0;
        const s = SCALE[p.id] * p.k * lunge;
        const f = p.body.scaleX < 0 ? -1 : 1;
        p.body
          .setPosition(sx, sy)
          .setAlpha(a)
          .setScale(s * f, s);
        p.rim
          .setPosition(sx - 2.4, sy - 3)
          .setAlpha(a * (0.55 + 0.45 * Math.max(0, 1 - go * 0.7)))
          .setScale(s * f, s);
      }
      this.black.setAlpha(t > 4.5 ? (t - 4.5) / 0.35 : 0);
    };
  }

  private kingShot(): Tick {
    const g = this.keep(this.add.container(cx, 400)).setDepth(1);
    const W = view.w + 160;
    const wall = this.add.tileSprite(0, 80, W, 960, PIC.hall).setTileScale(1 / ART[PIC.hall]);
    wall.tilePositionX = (256 - W / 2) * ART[PIC.hall];
    const k = 1 / ART[PIC.throne];
    const seat = this.add
      .image(0, 160, PIC.throne)
      .setOrigin(SEAT.ox / SEAT.w, SEAT.oy / SEAT.h)
      .setScale(k);
    const eyes = this.add
      .image(0, 160 - 210, PIC.kingEyes)
      .setOrigin(0.5, 50 / 80)
      .setAlpha(0);
    const rays = this.add
      .image(0, -240, PIC.shaft)
      .setOrigin(0.5, 0)
      .setScale(2.1 / ART[PIC.shaft], 1 / ART[PIC.shaft])
      .setTint(0xff5a2a)
      .setBlendMode(Phaser.BlendModes.ADD);
    g.add([wall, seat, rays, eyes]);
    const fire = this.motes(30, 0xff7a2a, 4, 40);
    // Yüz yakın planı
    const bg = this.keep(this.add.rectangle(cx, 480, 2400, 1000, 0x080206))
      .setDepth(5)
      .setVisible(false);
    const face = this.img(FILM.boss, cx, 446, 6, 1, 'b2').setVisible(false);
    const wind = this.keep(this.add.tileSprite(cx, 446, view.w + 40, 400, FILM.streaks))
      .setTint(0xff6a2a)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.35)
      .setDepth(7)
      .setVisible(false);
    let cut = false;
    return (t, dt) => {
      const z = 1 + ease(t / 3) * 0.3;
      g.setScale(z);
      g.y = 400 + ease(t / 3) * 70;
      rays.setAlpha(0.5 + 0.12 * Math.sin(t * 2.2));
      const on = t - 1.5;
      eyes
        .setAlpha(clamp(on / 0.12))
        .setScale(((1 + Math.max(0, 0.5 - on) * 1.6) * 1.05) / ART[PIC.kingEyes]);
      fire(t, dt);
      if (t < 2.9) return;
      if (!cut) {
        cut = true;
        this.hit(20, 0.7);
        for (const o of [bg, face, wind]) o.setVisible(true);
      }
      const u = t - 2.9;
      const s = Math.max(1.42, (view.w + 200) / BAND.w) * (1 + u * 0.035);
      face.setScale((s * BAND.w) / face.frame.width).setPosition(cx - u * 9, 446);
      wind.setDisplaySize(view.w + 40, BAND.h * s * 0.98);
      wind.tilePositionX += dt * 900;
    };
  }

  /** Rün çemberine saplı Ula; şövalye yaklaşınca uyanır. */
  private ulaShot(): Tick {
    const wallY = 470;
    const floor = this.keep(this.add.tileSprite(cx, wallY + 300, view.w + 80, 600, TEX.floor)).setDepth(0);
    floor.setTileScale(1 / HD, 0.62 / HD);
    const wall = this.keep(this.add.tileSprite(cx, wallY - 230, view.w + 80, 460, TEX.top)).setDepth(0.1);
    wall.setTileScale(2 / HD);
    wall.tilePositionX = 640 * 0.5 + 160 - (view.w + 80) / 4;
    this.keep(
      this.add
        .image(cx, wallY, TEX.gate)
        .setOrigin(0.5, 1)
        .setScale(2.05 / HD),
    ).setDepth(0.2);
    const dark = this.keep(this.add.graphics()).setDepth(0.3);
    dark.fillStyle(0x03040c, 0.62).fillRect(cx - 1200, 0, 2400, 960);
    const gy = 676;
    const sig = (key: string): Img => this.img(key, cx, gy, 1).setScale(1.5 / 1.75, 0.5 / 1.75);
    sig(TEX.sigil).setAlpha(0.7);
    const lit = sig(TEX.sigilLit).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    const aura = this.glow(cx, gy, 3, 0x1fb4ff, 0, 1.1).setScale(SCALE.light * 5.4, SCALE.light * 2);
    const ray = this.img(PIC.shaft, cx, 0, 2.6).setOrigin(0.5, 0);
    ray
      .setScale(1.15 / ART[PIC.shaft], 0.8 / ART[PIC.shaft])
      .setTint(0x9cc4ff)
      .setBlendMode(Phaser.BlendModes.ADD);
    // Kılıç baş aşağı; ucu taşın içinde
    const S = 0.66;
    const sword = [PIC.ula, PIC.ulaLit].map((key, j) => {
      const q = ART[key];
      const o = this.img(key, cx, gy - 366 * S, 2 + j * 0.1, S)
        .setOrigin(ULA.ox / ULA.w, ULA.oy / ULA.h)
        .setRotation(Math.PI + 0.05);
      const top = (ULA.oy - 366) * q;
      o.setCrop(0, top, o.frame.width, o.frame.height - top);
      return o;
    });
    sword[1].setAlpha(0);
    const hero = this.keep(new HeroView(this, 3, 2.45));
    hero.sword.setVisible(false);
    const dust = this.motes(34, 0x9fe8ff, 4, 14, 0.8);
    const ring = this.bit('ring', cx, gy, 1.2).setTint(0x8ef4ff).setAlpha(0);
    let x = -110 - (view.w - VIEW.w) / 2;
    const goal = cx - 126;
    const from = x;
    let walk = 0;
    let woke = false;
    return (t, dt) => {
      const u = clamp((t - 0.2) / 3);
      const nx =
        from +
        (goal - from) * (u < 0.85 ? u * 1.06 : 0.901 + (1 - Math.pow(1 - (u - 0.85) / 0.15, 2)) * 0.099);
      const v = dt > 0 ? (nx - x) / dt : 0;
      walk += Math.abs(nx - x) / (62 * 2.45);
      x = nx;
      const on = t - 3.5;
      const glow = ease(on / 0.6);
      if (on > 0 && !woke) {
        woke = true;
        this.hit(9);
      }
      const go = v > 14;
      hero.update(dt, {
        x,
        y: gy + 26,
        face: 1,
        mode: go ? 'run' : 'idle',
        t: go ? walk : t * 0.5,
        blade: 1.2,
        live: false,
        wind: on > 0 ? 420 * Math.exp(-on * 0.8) + 60 : 0,
        tint: mix(0x2c3a62, 0xffffff, 0.15 + glow * 0.85),
      });
      const beat = 0.82 + 0.18 * Math.sin(t * 5);
      lit.setAlpha(glow * beat);
      aura.setAlpha(glow * 0.8 * beat);
      sword[1].setAlpha(glow);
      ray.setAlpha(0.75 + 0.1 * Math.sin(t * 1.3) + glow * 0.3);
      ring
        .setAlpha(on > 0 ? Math.max(0, 1 - on / 0.9) : 0)
        .setScale(SCALE.ring * (0.4 + out(on / 0.9) * 5.6), SCALE.ring * (0.4 + out(on / 0.9) * 5.6) * 0.34);
      dust(t, dt * (1 + glow * 5));
    };
  }

  /** El kabzayı kavrar; gözler açılır. */
  private gripShot(): Tick {
    const CUT = 1.15;
    const bg = this.keep(this.add.graphics()).setDepth(0);
    bg.fillGradientStyle(0x02040e, 0x02040e, 0x0c3a66, 0x0c3a66, 1).fillRect(cx - 1200, 0, 2400, 960);
    const g = this.keep(this.add.container(cx + 10, 470))
      .setDepth(2)
      .setRotation(Math.PI - 0.24);
    const S = 1.75;
    const im = (key: string, box: { w: number; h: number; ox: number; oy: number }): Img =>
      this.add
        .image(0, 0, key)
        .setOrigin(box.ox / box.w, box.oy / box.h)
        .setScale(S / ART[key]);
    const sword = im(PIC.ulaLit, ULA);
    const fist = im(PIC.fist, FIST);
    g.add([sword, fist]);
    const focus = this.img(FILM.focus, cx, 460, 3, Math.max(1.1, view.w / 560))
      .setTint(0x9beeff)
      .setAlpha(0);
    const flash = this.glow(cx, 420, 5, 0x9ff2ff, 0, 4);
    // Gözler
    const night = this.keep(this.add.rectangle(cx, 480, 2400, 1000, 0x050a1c))
      .setDepth(5)
      .setVisible(false);
    const eyes = this.img(FILM.eyes, cx, 440, 6, 1, 'e0').setVisible(false);
    const wind = this.keep(this.add.tileSprite(cx, 440, view.w + 40, 400, FILM.streaks))
      .setTint(0x6fe2ff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.45)
      .setDepth(7)
      .setVisible(false);
    const flare = this.img(FILM.flare, cx, 440, 8).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    let held = false;
    let cut = false;
    let opened = false;
    return (t, dt) => {
      const u = clamp((t - 0.05) / 0.3);
      const pull = 1 - u * u;
      fist.setPosition(70 * pull, 300 * pull).setRotation(0.16 * pull);
      if (u >= 1 && !held) {
        held = true;
        this.hit(16);
      }
      const h = t - 0.35;
      g.setScale(1 + (h > 0 ? 0.05 * Math.exp(-h * 7) + h * 0.03 : 0));
      flash.setAlpha(h > 0 ? Math.max(0, 0.9 - h * 1.8) : 0);
      focus.setAlpha(h > 0 ? Math.max(0, 0.7 - h * 0.7) : 0);
      if (h > 0) focus.setFlip(Math.floor(t * 24) % 2 === 0, Math.floor(t * 24) % 3 === 0);
      if (t < CUT) return;
      if (!cut) {
        cut = true;
        for (const o of [night, eyes, wind]) o.setVisible(true);
        g.setVisible(false);
        focus.setVisible(false);
        flash.setVisible(false);
      }
      const w = t - 1.95;
      if (w > 0 && !opened) {
        opened = true;
        eyes.setFrame('e1');
        this.hit(12, 0.75);
      }
      const s =
        Math.max(1.16, (view.w + 220) / BAND.w) * (1 + (t - CUT) * 0.03 + (w > 0 ? 0.05 * out(w / 0.4) : 0));
      eyes.setScale((s * BAND.w) / eyes.frame.width);
      wind.setDisplaySize(view.w + 40, BAND.h * s * 0.98);
      wind.tilePositionX += dt * (w > 0 ? 2200 : 700);
      flare.setVisible(w > 0);
      if (w > 0)
        flare
          .setPosition(cx + 146 * s, 440 + 22 * s)
          .setScale(2.6 * out(w / 0.14) * Math.max(0, 1 - w * 0.5), 1.8 * Math.max(0, 1 - w * 0.6))
          .setAlpha(clamp(1.3 - w));
    };
  }

  private titleShot(): Tick {
    const set = this.keep(new Vista(this, 'night'));
    this.keep(this.add.rectangle(cx, 480, 2400, 1000, 0x05020a, 0.28)).setDepth(9);
    const key = new KeyView(this, cx + 4, 470, 1);
    this.keep(key.box).setDepth(12);
    const focus = this.img(FILM.focus, cx, 420, 11, Math.max(1.2, view.w / 520)).setTint(0xbff6ff);
    const fire = this.motes(34, 0xff9a4a, 13, 90, 1.2);
    const cut = this.img(FILM.slash, cx, 470, 14).setBlendMode(Phaser.BlendModes.ADD).setRotation(-0.62);
    const shade = this.keep(this.add.graphics()).setDepth(15);
    shade
      .fillGradientStyle(0x03040c, 0x03040c, 0x03040c, 0x03040c, 0, 0, 0.92, 0.92)
      .fillRect(cx - 1200, 520, 2400, 300);
    const title = this.keep(
      this.add
        .text(cx, 672, 'SHADOWFALL', {
          ...style(64, '#eafcff', true),
          stroke: '#05060c',
          strokeThickness: 11,
        })
        .setOrigin(0.5)
        .setShadow(0, 0, '#1fc8ff', 26, true, true),
    ).setDepth(16);
    const fit = Math.min(1, (VIEW.w - 30) / title.width);
    const sub = this.keep(
      text(this, cx, 734, 'A  R  E  N  A', 30, CSS.gold, { title: true, stroke: 8 }),
    ).setDepth(16);
    this.hit(24, 1);
    let slam = false;
    return (t, dt) => {
      set.update(t, dt, 40 - t * 6, 1.05);
      key.update(t + 0.6, 1.5 + Math.exp(-t * 2) * 2.2, false);
      const z = 1.02 + 0.2 * (1 - out(t / 0.7));
      key.box.setScale(z).setPosition(cx + 4, 452 + (z - 1) * 120);
      focus
        .setAlpha(Math.max(0, 0.85 - t * 0.9))
        .setFlip(Math.floor(t * 24) % 2 === 0, Math.floor(t * 24) % 3 === 0);
      fire(t, dt);
      const c = clamp(t / 0.08);
      cut
        .setScale(((VIEW.h * 1.5) / 512) * c, 2.4 * Math.max(0, 1 - t / 0.4))
        .setAlpha(Math.max(0, 1 - t / 0.45));
      const k = clamp((t - 0.72) / 0.13);
      title.setAlpha(k).setScale(fit * (1 + (1 - out(k)) * 1.6));
      sub.setAlpha(clamp((t - 1.05) / 0.3));
      if (k >= 1 && !slam) {
        slam = true;
        this.hit(18, 0.35);
      }
      this.black.setAlpha(clamp((t - 4.1) / 0.5));
    };
  }

  // ---------- final ----------
  private ending(): Shot[] {
    return [
      {
        len: 3.9,
        line: 'end.1',
        cues: [
          [0.95, 'sClang'],
          [1.5, 'sClink'],
        ],
        make: () => this.crownShot(),
      },
      { len: 6, line: 'end.2', cues: [[0, 'sDawn']], make: () => this.dawnShot() },
      {
        len: 5,
        line: 'end.3',
        cues: [
          [0.1, 'sHorde'],
          [1.7, 'sEyes'],
          [3.2, 'sBraam'],
        ],
        make: () => this.shadowShot(),
      },
    ];
  }

  /** Karanlığa uzanan taş zemin; ufuk `y`de. */
  private stone(y: number): void {
    this.keep(this.add.tileSprite(cx, y + 250, view.w + 80, 500, TEX.floor))
      .setTileScale(1.9 / HD, 0.72 / HD)
      .setDepth(0);
    const g = this.keep(this.add.graphics()).setDepth(0.5);
    g.fillGradientStyle(0x020208, 0x020208, 0x020208, 0x020208, 1, 1, 0.2, 0.2).fillRect(
      cx - 1200,
      y,
      2400,
      170,
    );
    g.fillGradientStyle(0x020208, 0x020208, 0x020208, 0x020208, 0.2, 0.2, 0.9, 0.9).fillRect(
      cx - 1200,
      y + 170,
      2400,
      230,
    );
  }

  /** Taç yavaş çekimde düşer, sekip durur, taşı söner. */
  private crownShot(): Tick {
    this.stone(430);
    const gy = 610;
    const warm = this.glow(cx, gy, 4, 0xff5a20, 0.5, 1).setScale(SCALE.light * 7, SCALE.light * 3);
    const shade = this.bit('shade', cx, gy, 1.5, 4);
    const crack = this.img(PIC.crack, cx, gy + 4, 1.6, 1.25).setAlpha(0);
    const live = this.img(PIC.crown, cx, 0, 3, 1.15).setOrigin(0.5, 136 / 170);
    const dead = this.img(PIC.crownDead, cx, 0, 3.1, 1.15)
      .setOrigin(0.5, 136 / 170)
      .setAlpha(0);
    const fire = this.motes(26, 0xff8a3a, 4, 30);
    const focus = this.img(FILM.focus, cx, gy - 40, 5, Math.max(1.2, view.w / 520)).setAlpha(0);
    const dust = Array.from({ length: 14 }, (_, i) => ({
      im: this.bit('puff', cx, gy, 2.5).setTint(0x8a6a60).setAlpha(0),
      a: (i / 14) * 6.28,
    }));
    let n = 0;
    return (t, dt) => {
      // Üç sekme
      const seg: [number, number, number][] = [
        [0, 0.95, 560],
        [0.95, 1.5, 74],
        [1.5, 1.82, 22],
      ];
      let y = 0;
      for (const [a, b, h] of seg)
        if (t >= a && t < b) {
          const u = (t - a) / (b - a);
          y = a === 0 ? h * (1 - u * u) : h * 4 * u * (1 - u);
        }
      const rot = t < 0.95 ? -0.9 + (t / 0.95) * 1.15 : t < 1.82 ? 0.25 * Math.cos((t - 0.95) * 7) : 0.08;
      for (const o of [live, dead]) o.setPosition(cx, gy - y).setRotation(rot);
      shade.setScale(SCALE.shade * (4.4 - y * 0.004)).setAlpha(clamp(1 - y / 620));
      if (n === 0 && t >= 0.95) {
        n = 1;
        this.hit(26, 0.7);
      }
      if (n === 1 && t >= 1.5) {
        n = 2;
        this.hit(9);
      }
      const u = t - 0.95;
      crack.setAlpha(clamp(u / 0.05));
      focus.setAlpha(u > 0 ? Math.max(0, 0.6 - u * 1.4) : 0);
      for (const d of dust) {
        const e = out(u / 0.9);
        d.im
          .setPosition(cx + Math.cos(d.a) * e * 190, gy + 8 + Math.sin(d.a) * e * 42 - e * 12)
          .setScale(SCALE.puff * (1 + e * 2.4))
          .setAlpha(u > 0 ? Math.max(0, 0.5 - u * 0.55) : 0);
      }
      // Taşların ışığı söner
      const off = ease((t - 2.1) / 0.9);
      dead.setAlpha(off);
      warm.setAlpha(0.5 * (1 - off * 0.85));
      fire(t, dt * (1 - off * 0.6));
    };
  }

  private dawnShot(): Tick {
    const set = this.keep(new Vista(this, 'dawn'));
    const gold = this.motes(40, 0xfff0b0, 8.5, 26, 1);
    const hero = this.keep(new HeroView(this, 8, 2.75));
    const beam = this.img(PIC.sun, cx + 22, 440, 8.4, 2.6)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0);
    return (t, dt) => {
      const u = ease(t / 5);
      set.update(t, dt, 120 * (1 - u), 1 + t * 0.01);
      const y = 790 + 120 * (1 - u) * 1.4;
      hero.update(dt, {
        x: cx - 20,
        y,
        face: 1,
        mode: 'idle',
        t: t * 0.5,
        blade: 1.12,
        live: false,
        wind: 330 + Math.sin(t * 1.7) * 90,
        tint: 0x3c2c58,
      });
      beam.setAlpha(0.06 + 0.16 * u);
      gold(t, dt);
      this.white.setAlpha(t < 0.8 ? 0.8 - t : this.white.alpha);
      this.black.setAlpha(clamp((t - 5.5) / 0.5));
    };
  }

  /** Tacın gölgesi ayağa kalkar, sürünün gözleri yeniden açılır. */
  private shadowShot(): Tick {
    this.stone(470);
    const gy = 672;
    const haze = this.glow(cx, 400, 5, 0x8a1a3a, 0, 0.8).setScale(SCALE.light * 7, SCALE.light * 7);
    this.glow(cx, gy, 4, 0x8a2a2a, 0.35, 1).setScale(SCALE.light * 6, SCALE.light * 2);
    const K = 2.7;
    const rim = this.bit('king_1', cx, gy - 20, 1.2, K)
      .setTint(0xd0303a)
      .setTintMode(Phaser.TintModes.FILL);
    const body = this.bit('king_1', cx, gy - 20, 1.3, K)
      .setTint(0x040107)
      .setTintMode(Phaser.TintModes.FILL);
    this.bit('shade', cx, gy, 1.5, 4);
    this.img(PIC.crownDead, cx, gy, 3, 1)
      .setOrigin(0.5, 136 / 170)
      .setRotation(0.08);
    const main = this.img(PIC.eyes, cx + 5, gy - 20 - 146 * K, 2, 1);
    const n = Math.round(18 * Math.min(2.4, view.w / VIEW.w));
    const eyes = Array.from({ length: n }, (_, i) => {
      const d = i % 2 ? 1 : -1;
      const x = 130 + ((i * 61) % 100) * 0.01 * (view.w / 2 - 150);
      return {
        im: this.img(PIC.eyes, cx + d * x, 330 + ((i * 97) % 260), 1.1, 1),
        o: 2.7 + i * 0.07,
        k: 0.45 + ((i * 7) % 5) * 0.15,
        ph: i * 1.9,
      };
    });
    const dust = this.motes(18, 0xff6a3a, 4, 22);
    let hit = false;
    return (t, dt) => {
      // Gölge yerden yükselir
      const g = ease((t - 0.7) / 1.5);
      for (const o of [body, rim]) o.setScale(SCALE.king_1 * K, SCALE.king_1 * K * g).setVisible(g > 0.01);
      rim.setPosition(cx - 3, gy - 23).setAlpha(0.35 + 0.65 * clamp((t - 1.7) / 0.4));
      haze.setAlpha(g * (0.42 + 0.08 * Math.sin(t * 3)));
      const open = ease((t - 1.75) / 0.14);
      const s = (2.05 + Math.max(0, 0.4 - (t - 1.75)) * 1.4) / ART[PIC.eyes];
      main.setVisible(open > 0).setScale(s, s * open);
      for (const e of eyes) {
        const u = ease((t - e.o) / 0.18);
        const blink = Math.sin(t * 1.4 + e.ph) > 0.98 ? 0.1 : 1;
        const q = (e.k * (1 + Math.max(0, t - e.o) * 0.06)) / ART[PIC.eyes];
        e.im.setVisible(u > 0).setScale(q, q * u * blink);
      }
      if (!hit && t > 3.2) {
        hit = true;
        this.hit(16);
      }
      dust(t, dt);
      this.black.setAlpha(clamp((t - 4.5) / 0.45));
    };
  }
}
