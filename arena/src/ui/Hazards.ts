import Phaser from 'phaser';
import { ATLAS, BALL_FRAMES, FLAME_FRAMES, SCALE } from '../art/atlas';
import { SLASH_KEY, SLASH_R, slashFrame, WAVE_FRAME, WAVE_SCALE } from '../art/slash';
import { BOSS, LIMITS } from '../config';
import { attackOf, isRush } from '../sim/bosses';
import { MATE } from '../sim/combat';
import type { World } from '../sim/World';

type Img = Phaser.GameObjects.Image;
const seq = (id: string, n: number): string[] => Array.from({ length: n }, (_, i) => `${id}_${i}`);
const FLAME = seq('flame', FLAME_FRAMES);
const COLD = seq('cold', FLAME_FRAMES);
const BALL = seq('ball', BALL_FRAMES);
const { ADD, NORMAL } = Phaser.BlendModes;
/** Havadaki kaya ve kasırga sayısı sınırlı */
const ROCKS = 8;
const WHIRLS = 6;

/** Yerdeki tehlikeler, boss uyarıları ve havada uçanlar. */
export class Hazards {
  private readonly zones: Img[];
  /** İkinci kat: alevler ve ışının ucu */
  private readonly tops: Img[];
  private readonly shots: Img[];
  private readonly rocks: Img[];
  private readonly whirls: Img[];
  private readonly strip: Img;
  /** Şövalyenin izlerinin dokusu: kılıcın rengine göre */
  own = SLASH_KEY;

  constructor(
    scene: Phaser.Scene,
    d: { zone: number; low: number; shot: number; air: number },
    /** Gündüz arenası: ağlar koyu çizilir */
    private readonly bright: boolean,
  ) {
    const many = (n: number, frame: string, depth: number): Img[] =>
      Array.from({ length: n }, () => scene.add.image(0, 0, ATLAS, frame).setVisible(false).setDepth(depth));
    this.zones = many(LIMITS.zones, 'warn', d.zone);
    this.strip = many(1, 'strip', d.zone)[0];
    this.tops = many(LIMITS.zones, 'flame_0', d.low);
    this.shots = many(LIMITS.shots, 'ball_0', d.shot);
    this.rocks = many(ROCKS, 'rock', d.air);
    this.whirls = many(WHIRLS, 'puff', d.shot);
  }

  draw(w: World, t: number): void {
    this.ground(w, t);
    this.air(w, t);
  }

  private ground(w: World, t: number): void {
    const zs = w.zones.all;
    let nr = 0;
    for (let i = 0; i < zs.length; i++) {
      const z = zs[i];
      const s = this.zones[i];
      const f = this.tops[i];
      if (!z.active) {
        if (s.visible) s.setVisible(false);
        if (f.visible) f.setVisible(false);
        continue;
      }
      const age = z.max - z.t;
      let top = false;
      s.setVisible(true).setPosition(z.x, z.y).setRotation(0).setBlendMode(NORMAL);
      switch (z.kind) {
        case 0: {
          const k = age / z.max;
          s.setFrame('warn').setScale((z.r / 100) * (0.55 + 0.45 * Math.min(1, k * 3)));
          s.setTint(k > 0.7 ? 0xff3a2a : 0xff8a2e).setAlpha(0.5 + 0.35 * Math.sin(k * k * 30));
          if (z.len > 0 && nr < ROCKS) {
            // Kaya yükselir, sonra tam üstüne iner
            const r = this.rocks[nr++];
            const h = 420 * (1 - k) * (0.35 + k * 1.3);
            r.setVisible(true)
              .setPosition(z.x + (1 - k) * 60 * (z.hit ? -1 : 1), z.y - 14 - h)
              .setRotation(t * 5 + i)
              .setScale(SCALE.rock * (1.05 + 0.25 * (1 - k)));
          }
          break;
        }
        case 1:
          s.setFrame('ring').setScale((z.r / 97) * SCALE.ring);
          s.setTint(0xffa24a).setAlpha(Math.min(1, z.t * 3) * (0.8 + 0.2 * Math.sin(t * 40)));
          break;
        case 2: {
          const open = Math.min(1, age / 0.4);
          s.setFrame('web').setTint(this.bright ? 0x8a1c58 : 0xffe2ea);
          s.setScale((z.r / 98) * SCALE.web * (0.35 + 0.65 * (1 - (1 - open) ** 3)));
          s.setRotation(i * 1.7).setAlpha(0.92 * Math.min(1, z.t * 2) * (0.4 + 0.6 * open));
          break;
        }
        case 3: {
          const live = z.wait <= 0;
          const wide = live
            ? (z.r / 13) * (0.92 + 0.12 * Math.sin(t * 46)) * Math.min(1, z.t * 6)
            : 0.1 + 0.06 * Math.sin(t * 30);
          s.setFrame('beam').setBlendMode(ADD).setTint(0xffffff);
          s.setPosition(z.x, z.y - 16).setRotation(z.a);
          s.setScale(z.len / 128, wide).setAlpha(live ? 1 : 0.75);
          top = live;
          if (live)
            f.setFrame('star')
              .setBlendMode(ADD)
              .setTint(0xff7a90)
              .setPosition(z.x + Math.cos(z.a) * 14, z.y - 16 + Math.sin(z.a) * 14)
              .setRotation(t * 6)
              .setScale(SCALE.star * (1.7 + 0.3 * Math.sin(t * 37)))
              .setAlpha(0.95);
          break;
        }
        case 4:
        case 6: {
          const mine = z.kind === 6;
          const k = Math.min(1, age * 6) * Math.min(1, z.t * 2.4);
          if (mine)
            s.setFrame('light')
              .setBlendMode(ADD)
              .setTint(0x2a9bff)
              .setScale(SCALE.light * 0.62, SCALE.light * 0.42)
              .setAlpha(0.5 * k);
          else
            s.setFrame('warn')
              .setTint(0xff4a1e)
              .setScale(z.r / 100)
              .setAlpha(0.42 * k);
          top = true;
          const n = (mine ? COLD : FLAME)[Math.floor(t * 15 + i * 3.1) % FLAME_FRAMES];
          const q = SCALE[n] * (mine ? 1.2 : 1.05) * (0.4 + 0.6 * k);
          f.setFrame(n)
            .setBlendMode(NORMAL)
            .setTint(0xffffff)
            .setPosition(z.x + Math.sin(i * 5.3) * 5, z.y + 6)
            .setRotation(0)
            .setScale(i % 2 ? -q : q, q)
            .setAlpha(0.95 * k);
          break;
        }
        default: {
          // Çizgi kesik: önce incecik uyarı, sonra yarık
          const cutting = z.wait <= 0;
          s.setFrame('slit').setBlendMode(ADD).setRotation(z.a);
          s.setPosition(z.x, z.y - 10);
          if (cutting) {
            const k = Math.max(0, z.t / 0.16);
            s.setTint(0xe2b0ff)
              .setScale(z.len / 128, 0.5 + 2.2 * k)
              .setAlpha(Math.min(1, k * 1.6));
          } else
            s.setTint(0xff3a7a)
              .setScale((z.len / 128) * Math.min(1, age * 7), 0.42 + 0.14 * Math.sin(t * 34))
              .setAlpha(0.8);
        }
      }
      if (f.visible !== top) f.setVisible(top);
    }
    for (let i = nr; i < ROCKS && this.rocks[i].visible; i++) this.rocks[i].setVisible(false);
    // Boss'un hücum şeridi
    const b = w.boss;
    const k = b && b.act === 1 ? attackOf(b) : null;
    const on = b !== null && k !== null && isRush(k);
    this.strip.setVisible(on);
    if (!on || !b) return;
    const slash = k === 'slashes';
    const len = slash ? BOSS.lineLen + 40 : BOSS.chargeSpd * BOSS.chargeSec;
    this.strip.setPosition(b.x, b.y).setRotation(b.ang);
    this.strip.setScale(len / 128, (slash ? BOSS.lineW * 1.7 : b.r * 2) / 40);
    this.strip.setTint(b.actT < 0.2 ? 0xff2a2a : slash ? 0xb05aff : 0xff8a2e);
    this.strip.setAlpha(0.5 + 0.3 * Math.sin(t * 26));
  }

  private air(w: World, t: number): void {
    const sa = w.shots.all;
    let nw = 0;
    for (let i = 0; i < sa.length; i++) {
      const b = sa[i];
      const s = this.shots[i];
      if (!b.active) {
        if (s.visible) s.setVisible(false);
        continue;
      }
      s.setVisible(true).setPosition(b.x, b.y).setRotation(b.a).setTint(0xffffff);
      switch (b.kind) {
        case 0:
        case 4: {
          const foe = b.kind === 4;
          s.setTexture(foe || b.src === MATE ? SLASH_KEY : this.own, WAVE_FRAME)
            .setOrigin(0.5)
            .setScale((b.r / (foe ? 30 : 40)) * WAVE_SCALE)
            .setAlpha(Math.min(1, b.t * 5));
          if (foe) s.setTint(0xff5ac8);
          break;
        }
        case 2: {
          // Kasırga: birbirine karşı dönen iki hilal
          const k = Math.min(1, b.t * 4, (b.max - b.t) * 5);
          const R = (b.r / SLASH_R) * 1.12;
          s.setTexture(this.own, slashFrame(5)).setOrigin(0.5);
          s.setScale(R * k, R * k * 0.8).setAlpha(0.9 * k);
          if (nw >= WHIRLS) break;
          this.whirls[nw++]
            .setTexture(this.own, slashFrame(4))
            .setOrigin(0.5)
            .setVisible(true)
            .setPosition(b.x, b.y - 26)
            .setRotation(b.a * 1.3 + 2)
            .setScale(R * 0.62 * k, R * 0.5 * k)
            .setAlpha(0.85 * k);
          break;
        }
        case 3:
          s.setTexture(ATLAS, 'orb')
            .setRotation(t * 4 + i)
            .setScale(SCALE.orb * (1.15 + 0.12 * Math.sin(t * 13 + i)))
            .setAlpha(1);
          break;
        default:
          s.setTexture(ATLAS, BALL[Math.floor(t * 12 + i) % BALL_FRAMES])
            .setScale(SCALE.ball_0)
            .setAlpha(1);
      }
    }
    for (let i = nw; i < WHIRLS && this.whirls[i].visible; i++) this.whirls[i].setVisible(false);
  }
}
