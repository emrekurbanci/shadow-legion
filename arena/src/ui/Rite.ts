import Phaser from 'phaser';
import { ATLAS, SCALE } from '../art/atlas';
import { SLASH_LEN, SLASH_R, slashFrame } from '../art/slash';
import { ENEMIES, ULT } from '../config';
import type { Enemy } from '../sim/entities';
import { seeded } from '../art/runes';
import type { FormId } from '../gear';
import { noTint } from './view';

type Img = Phaser.GameObjects.Image;

const TAU = Math.PI * 2;
const clamp = (x: number): number => Math.max(0, Math.min(1, x));
/** Tırpanın üç kolu, her birinin ardında iki solan izi */
const ARMS = 3;
const ECHO = 3;
const ROCKS = 16;
const WISPS = 40;
/** Aynı anda en çok bu kadar sersemin başında üçer yıldız döner */
const DAZED = 5;
const SOUL_INK = 0x7dffb4;
const GOLD_INK = 0xffb648;

/** Kesiklerin süresinin ne kadarı geçti (0..1) */
const cutting = (U: number): number => clamp((U - ULT.cutIn) / (ULT.hit - ULT.cutIn));
/** Tırpanla dönen şövalyenin attığı tur: giderek hızlanır */
export const reapTurns = (U: number): number => {
  const k = cutting(U);
  return 0.6 * k + 2.4 * k * k;
};
/** Çekiç göğe sıçramadan önce bu kadar güç toplar (sn): çevresindeki taşlar yerden kalkar */
const CHARGE = 0.42;
/** Çekicin sıçrayışı: 0 yerde, 1 ekranın üstünde */
export function leapUp(U: number): number {
  if (U < ULT.cutIn + CHARGE || U >= ULT.hit) return 0;
  const up = clamp((U - ULT.cutIn - CHARGE) / 0.2);
  const down = clamp((U - ULT.hit + 0.17) / 0.17);
  return (1 - (1 - up) ** 2) * (1 - down ** 1.7);
}

const QUAKE = 'quake';
/** Çekicin yardığı yer: ortasından her yana dallanan sivri çatlaklar (beyaz; renklenerek çizilir) */
function quake(scene: Phaser.Scene): void {
  if (scene.textures.exists(QUAKE)) return;
  const tex = scene.textures.createCanvas(QUAKE, 640, 640);
  if (!tex) return;
  const c = tex.getContext();
  c.translate(320, 320);
  c.fillStyle = '#fff';
  const rnd = seeded(41);
  /** Kökte kalın, ucunda sivri, kırık kırık giden yarık */
  const split = (x: number, y: number, a: number, len: number, w: number, deep: number): void => {
    const n = Math.max(3, Math.round(len / 34));
    const pts: [x: number, y: number, a: number, w: number][] = [[x, y, a, w]];
    for (let i = 1; i <= n; i++) {
      const q = a + (rnd() - 0.5) * 0.95;
      const [px, py] = pts[i - 1];
      pts.push([px + (Math.cos(q) * len) / n, py + (Math.sin(q) * len) / n, q, w * (1 - i / n) ** 0.8]);
      if (deep > 0 && i < n && rnd() < 0.62)
        split(
          pts[i][0],
          pts[i][1],
          a + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.5),
          len * 0.42,
          pts[i][3] * 0.7,
          deep - 1,
        );
    }
    c.beginPath();
    pts.forEach(([u, v, q, r], i) => c[i ? 'lineTo' : 'moveTo'](u - Math.sin(q) * r, v + Math.cos(q) * r));
    for (const [u, v, q, r] of [...pts].reverse()) c.lineTo(u + Math.sin(q) * r, v - Math.cos(q) * r);
    c.fill();
  };
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + (rnd() - 0.5) * 0.34;
    split(Math.cos(a) * 14, Math.sin(a) * 14, a, 180 + rnd() * 130, 4.6 + rnd() * 2.8, 2);
  }
  // Ortadaki göçük
  c.beginPath();
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU;
    const r = 24 + rnd() * 24;
    c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  c.fill();
  tex.refresh();
}

interface Wisp {
  im: Img;
  tail: Img;
  on: boolean;
  x: number;
  y: number;
  t: number;
  len: number;
  bend: number;
}
interface Rock {
  im: Img;
  a: number;
  v: number;
  up: number;
  spin: number;
  k: number;
}

/**
 * Tırpanın ve çekicin ultisi: çevrede büyüyen hilaller, göğe sıçrayış ve inişte fırlayan kayalar. Biçilenlerin
 * şövalyeye uçan ruhları ve sersemlerin yıldızları da burada çizilir.
 */
export class Rite {
  private readonly arcs: Img[];
  private readonly beam: Img;
  private readonly core: Img;
  private readonly mark: Img;
  private readonly pool: Img;
  private readonly rocks: Rock[];
  private readonly wisps: Wisp[];
  private readonly stars: Img[];
  /** Yeri yaran çatlak ve içindeki kor */
  private readonly scar: Img;
  private readonly ember: Img;
  /** Tuval çizimi renklendiremez: koyu yarık bembeyaz çıkmasın */
  private readonly plain: boolean;
  /** İnişten beri geçen süre; taş uçmuyorsa -1 */
  private fall = -1;
  private fx = 0;
  private fy = 0;
  private clock = 0;

  constructor(
    scene: Phaser.Scene,
    /** Zemin, karartmanın üstündeki yer ışığı, şövalyenin ardı, her şeyin önü */
    depth: { ground: number; floor: number; back: number; over: number },
  ) {
    const mk = (n: number, frame: string, d: number, glow = true): Img[] =>
      Array.from({ length: n }, () => {
        const im = scene.add.image(0, 0, ATLAS, frame).setVisible(false).setDepth(d);
        return glow ? im.setBlendMode(Phaser.BlendModes.ADD) : im;
      });
    this.arcs = mk(ARMS * ECHO, 'puff', depth.over, false);
    [this.pool] = mk(1, 'light', depth.floor);
    [this.mark] = mk(1, 'ring', depth.floor);
    [this.beam] = mk(1, 'ray', depth.back);
    [this.core] = mk(1, 'ray', depth.back);
    quake(scene);
    this.plain = noTint(scene);
    const rift = (tint: number): Img =>
      scene.add.image(0, 0, QUAKE).setTint(tint).setDepth(depth.ground).setVisible(false);
    this.scar = rift(0x0c0608);
    this.ember = rift(0xff9a30).setBlendMode(Phaser.BlendModes.ADD);
    this.rocks = mk(ROCKS, 'rock', depth.over, false).map((im, i) => ({
      im,
      a: i * 2.39996,
      v: 230 + ((i * 67) % 100) * 3.4,
      up: 380 + ((i * 41) % 100) * 3,
      spin: ((i * 29) % 10) - 5,
      k: 0.24 + ((i * 53) % 10) * 0.045,
    }));
    const tails = mk(WISPS, 'spark', depth.over);
    this.wisps = mk(WISPS, 'light', depth.over).map((im, i) => ({
      im,
      tail: tails[i],
      on: false,
      x: 0,
      y: 0,
      t: 0,
      len: 1,
      bend: 0,
    }));
    this.stars = mk(DAZED * 3, 'star', depth.over);
  }

  /** `key`: elindeki silahın renginde iz dokusu. */
  update(
    real: number,
    x: number,
    y: number,
    hw: number,
    hh: number,
    U: number,
    form: FormId,
    key: string,
  ): void {
    this.clock += real;
    this.reap(x, y, Math.hypot(hw, hh), form === 'scythe' ? U : -1, key);
    this.pound(real, x, y, form === 'hammer' ? U : -1);
    this.souls(real, x, y);
  }

  /** Şövalyenin çevresinde dönerek ekranı kaplayan üç hilal */
  private reap(x: number, y: number, far: number, U: number, key: string): void {
    const on = U > ULT.cutIn;
    const k = cutting(U);
    const out = clamp((U - ULT.hit) / 0.3);
    const R = 92 + (far * 1.05 - 92) * k ** 2.6 + far * 0.5 * out;
    const turn = reapTurns(U) * TAU;
    const thick = slashFrame(SLASH_LEN.length - (k > 0.55 ? 3 : 2));
    // İzler hilal büyüdükçe söner: ekranı dokuz kat boyamak zayıf telefonu yorar
    const trace = clamp((0.72 - k) / 0.3);
    for (let i = 0; i < this.arcs.length; i++) {
      const im = this.arcs[i];
      const j = i % ECHO;
      const live = on && out < 1 && (j === 0 || trace > 0);
      im.setVisible(live);
      if (!live) continue;
      if (im.texture.key !== key) im.setTexture(key, thick);
      else im.setFrame(thick);
      im.setPosition(x, y - 28)
        .setRotation(turn + (Math.floor(i / ECHO) * TAU) / ARMS - j * (0.2 + 0.24 * k))
        .setScale((R * (1 - j * 0.06)) / SLASH_R)
        .setAlpha((j ? (0.34 / j) * trace : 1) * clamp((U - ULT.cutIn) / 0.1) * (1 - out));
    }
  }

  /** Yerde daralan hedef, gökten inen ışık; inişte kayalar savrulur */
  private pound(real: number, x: number, y: number, U: number): void {
    const air = U > ULT.cutIn && U < ULT.hit;
    const k = cutting(U);
    this.mark
      .setVisible(air)
      .setPosition(x, y)
      .setScale(SCALE.ring * (2.7 - 1.6 * k), SCALE.ring * (2.7 - 1.6 * k) * 0.8)
      .setTint(GOLD_INK)
      .setAlpha(0.35 + 0.6 * k);
    this.pool
      .setVisible(air)
      .setPosition(x, y)
      .setScale(SCALE.light * (0.8 + 1.7 * k), SCALE.light * (0.6 + 1.2 * k))
      .setTint(0xff9a2a)
      .setAlpha(0.25 + 0.6 * k * k);
    const down = clamp((U - ULT.hit + 0.2) / 0.2);
    const gone = clamp((U - ULT.hit) / 0.3);
    const ray = U >= 0 && down > 0 && gone < 1;
    this.beam.setVisible(ray);
    this.core.setVisible(ray);
    if (ray) {
      const w = 1.4 + 2.6 * down + 2 * gone;
      this.beam
        .setPosition(x, y + 14)
        .setScale(SCALE.ray * w, SCALE.ray * 5)
        .setTint(GOLD_INK)
        .setAlpha(down * (1 - gone));
      this.core
        .setPosition(x, y + 10)
        .setScale(SCALE.ray * w * 0.34, SCALE.ray * 4.6)
        .setAlpha(down * (1 - gone));
    }
    if (U >= ULT.hit && this.fall < 0) {
      this.fall = 0;
      [this.fx, this.fy] = [x, y];
    }
    if (this.fall < 0) {
      this.lift(x, y, air ? U - ULT.cutIn : -1);
      return;
    }
    this.fall += real;
    const t = this.fall;
    // Yarık bir anda açılır; kor çabuk söner, izi biraz daha kalır
    const open = 0.86 + 0.14 * clamp(t / 0.09);
    let live = false;
    for (const [im, k, wait, dim] of [
      [this.scar, 1.02, 0.8, 0.8],
      [this.ember, 1, 0.25, 0.75],
    ] as const) {
      const a = clamp(1 - (t - wait) / dim);
      im.setVisible(a > 0)
        .setPosition(this.fx, this.fy)
        .setScale(k * open * 1.12, k * open * 0.94)
        .setAlpha(im === this.scar ? a * (this.plain ? 0 : 0.8) : a * (this.plain ? 0.45 : 1));
      if (a > 0) live = true;
    }
    for (const r of this.rocks) {
      const z = r.up * t - 850 * t * t;
      const fade = clamp((0.92 - t) / 0.2);
      r.im.setVisible(fade > 0);
      if (fade <= 0) continue;
      live = true;
      const d = 62 + r.v * Math.min(t, r.up / 850);
      r.im
        .setPosition(this.fx + Math.cos(r.a) * d, this.fy + Math.sin(r.a) * d * 0.8 - Math.max(0, z))
        .setRotation(r.spin * Math.min(t, r.up / 850))
        .setScale(SCALE.rock * r.k)
        .setAlpha(fade);
    }
    // Sonraki ultiye dek beklemede
    if (!live && U < 0) this.fall = -1;
  }

  /** Güç toplarken taşlar ağır ağır yükselir; sıçrayınca yere dökülür. `t` geçen süre, yoksa -1. */
  private lift(x: number, y: number, t: number): void {
    const on = t >= 0 && t < CHARGE + 0.24;
    const up = clamp(t / CHARGE);
    const drop = clamp((t - CHARGE) / 0.24);
    this.rocks.forEach((r, i) => {
      const live = on && i % 2 === 0;
      r.im.setVisible(live);
      if (!live) return;
      const d = 64 + r.v * 0.26;
      const z = (26 + r.up * 0.16) * up * (2 - up) * (1 - drop * drop) + 4 * Math.sin(this.clock * 9 + i);
      r.im
        .setPosition(x + Math.cos(r.a) * d, y + Math.sin(r.a) * d * 0.8 - Math.max(0, z))
        .setRotation(r.spin * 0.12 * t * 8)
        .setScale(SCALE.rock * r.k * 0.72)
        .setAlpha(clamp(t / 0.1) * (1 - drop));
    });
  }

  /** Biçilenlerin ruhları yola çıkar; liste boşalır. */
  gather(list: number[]): void {
    for (let i = 0; i < list.length; i += 2) {
      const q = this.wisps.find((o) => !o.on);
      if (!q) break;
      q.on = true;
      q.x = list[i];
      q.y = list[i + 1] - 26;
      q.t = -0.12 - Math.random() * 0.3;
      q.len = 0.42 + Math.random() * 0.4;
      q.bend = (Math.random() < 0.5 ? -1 : 1) * (60 + Math.random() * 130);
    }
    list.length = 0;
  }
  private souls(real: number, x: number, y: number): void {
    for (const q of this.wisps) {
      if (!q.on) continue;
      q.t += real;
      const u = q.t / q.len;
      if (u >= 1) q.on = false;
      q.im.setVisible(q.on);
      q.tail.setVisible(q.on && u > 0.05);
      if (!q.on) continue;
      const beat = 1 + 0.2 * Math.sin(this.clock * 20 + q.bend);
      const at = (v: number): [number, number] => {
        const e = clamp(v) ** 1.7;
        const [dx, dy] = [x - q.x, y - 40 - q.y];
        const l = Math.hypot(dx, dy) || 1;
        // Yolun ortasında yana açılır, biraz da yükselir
        const s = 4 * e * (1 - e) * q.bend;
        const lift = clamp(-q.t / 0.3) * 8 + 4 * e * (1 - e) * 26;
        return [q.x + dx * e - (dy / l) * s, q.y + dy * e + (dx / l) * s - lift];
      };
      const [px, py] = at(u);
      const [ox, oy] = at(u - 0.07);
      const born = clamp((q.t + 0.42) / 0.2);
      q.im
        .setPosition(px, py)
        .setScale(SCALE.light * 0.27 * beat)
        .setTint(SOUL_INK)
        .setAlpha(born);
      q.tail
        .setPosition(px, py)
        .setRotation(Math.atan2(py - oy, px - ox))
        .setScale(SCALE.spark * (1.4 + Math.hypot(px - ox, py - oy) * 0.07), SCALE.spark * 2.3)
        .setTint(0xb6ffd6)
        .setAlpha(born);
    }
  }

  /** Sersem boss ve şampiyonların başında dönen yıldızlar */
  dizzy(list: readonly Enemy[]): void {
    let n = 0;
    for (const e of list) {
      if (e.daze <= 0 || !e.active) continue;
      const def = ENEMIES[e.type];
      if (!e.elite && def.ai !== 'boss') continue;
      if (n >= DAZED) break;
      const wide = 16 + e.r * 0.5;
      for (let i = 0; i < 3; i++) {
        const a = this.clock * 5.5 + (i * TAU) / 3;
        this.stars[n * 3 + i]
          .setVisible(true)
          .setPosition(e.x + Math.cos(a) * wide, e.y - def.tall * e.scale - 8 + Math.sin(a) * wide * 0.3)
          .setScale(SCALE.star * (0.5 + 0.12 * Math.sin(a)))
          .setTint(0xffdf6a)
          .setAlpha(clamp(e.daze * 4));
      }
      n++;
    }
    for (let i = n * 3; i < this.stars.length && this.stars[i].visible; i++) this.stars[i].setVisible(false);
  }
}
