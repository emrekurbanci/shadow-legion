import Phaser from 'phaser';
import { ATLAS, FLAME_FRAMES, HOME, SCALE } from '../art/atlas';
import { floorOf, sizeOf, TILE } from '../art/lands';
import { TEX } from '../art/scenery';
import { HUNT, PROPS, type PropId } from '../lands';
import type { Torch } from '../sim/entities';
import type { Land, Thing } from '../sim/land';
import type { World } from '../sim/World';

type Img = Phaser.GameObjects.Image;
const { ADD } = Phaser.BlendModes;
const FLAME = Array.from({ length: FLAME_FRAMES }, (_, i) => `flame_${i}`);
/** Karonun yan yana ve üst üste en çok sayısı */
const TILES = 3;
const STAINS = 40;
const STONES = 90;
/** Bekçinin çemberindeki alevler */
const RING = 72;
const LINKS = 34;

/** Ayak hizasına göre karakterlerin arasına dizilen eşya ya da ışık */
export interface Piece {
  y: number;
  thing: Thing | null;
  lamp: Torch | null;
  /** Arkasında şövalye varken saydamlaşır */
  fade: number;
  left: number;
  right: number;
  up: number;
}

/** Açık Dünya'nın zemini, yolu, kampı, kapıları, mühürleri ve bekçinin ateş çemberi. */
export class Wild {
  /** Yakındaki eşya ve ışıklar, arkadan öne */
  readonly pieces: Piece[] = [];
  private readonly floor: Img[] = [];
  private readonly stains: Img[] = [];
  private readonly stones: Img[] = [];
  private readonly ring: Img[] = [];
  private readonly links: Img[] = [];
  private readonly claw: Img;
  private readonly haven: Img;
  private readonly fire: Img;
  private readonly fireGlow: Img;
  /** Kampın ve inin kapısındaki girdaplar */
  private readonly swirls: Img[] = [];
  /** Mühürlerden ve uyanan inden göğe çıkan ışık */
  private readonly beams: Img[] = [];
  private readonly pools: Img[] = [];
  private turn = -1;
  private land: Land | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    d: { floor: number; decal: number; glow: number; low: number; blade: number },
  ) {
    const many = (n: number, key: string, frame: string | undefined, depth: number): Img[] =>
      Array.from({ length: n }, () => scene.add.image(0, 0, key, frame).setVisible(false).setDepth(depth));
    this.floor = many(TILES * TILES, ATLAS, 'px', d.floor).map((o) => o.setOrigin(0));
    this.stains = many(STAINS, ATLAS, 'light', d.floor + 0.1);
    this.stones = many(STONES, ATLAS, 'px', d.decal);
    this.haven = scene.add.image(0, 0, TEX.sigilLit).setBlendMode(ADD).setDepth(d.glow);
    this.ring = many(RING, ATLAS, 'flame_0', d.low);
    this.links = many(LINKS, ATLAS, 'link', d.blade + 0.2);
    this.claw = many(1, ATLAS, 'hook', d.blade + 0.3)[0];
    this.fire = many(1, ATLAS, 'flame_0', d.low)[0];
    this.fireGlow = many(1, ATLAS, 'light', d.glow)[0].setBlendMode(ADD).setTint(0xff8a2a);
    this.swirls = many(4, TEX.swirl, undefined, d.low).map((o) => o.setBlendMode(ADD));
    this.beams = many(4, ATLAS, 'light', d.low + 0.05).map((o) => o.setBlendMode(ADD));
    this.pools = many(4, ATLAS, 'light', d.glow).map((o) => o.setBlendMode(ADD));
  }

  /** Diyar değişince zemin değişir. */
  private set(land: Land): void {
    this.land = land;
    this.turn = -1;
    const key = floorOf(land.biome.id);
    const ok = this.scene.textures.exists(key);
    for (const o of this.floor) {
      if (ok) o.setTexture(key).setDisplaySize(TILE + 0.4, TILE + 0.4);
      else
        o.setTexture(ATLAS, 'px')
          .setTint(land.biome.map)
          .setDisplaySize(TILE + 0.4, TILE + 0.4);
      if (ok) o.clearTint();
    }
  }

  update(w: World, t: number, cx: number, cy: number, hw: number, hh: number): void {
    const land = w.land!;
    if (land !== this.land) this.set(land);
    if (land.turn !== this.turn) this.gather(land);
    // Zemin: ekranı örten karolar
    const [ix, iy] = [Math.floor((cx - hw) / TILE), Math.floor((cy - hh) / TILE)];
    this.floor.forEach((o, i) => {
      const x = (ix + (i % TILES)) * TILE;
      const y = (iy + Math.floor(i / TILES)) * TILE;
      o.setVisible(x < cx + hw && y < cy + hh).setPosition(x, y);
    });
    this.camp(t);
    this.marks(land, t);
    this.wall(land, t, cx, cy, hw, hh);
    this.chain(w, t);
  }

  /** Görünen parçalar değişti: lekeler, yol taşları ve dizilecek eşyalar yenilenir. */
  private gather(land: Land): void {
    this.turn = land.turn;
    const [dark, light, a] = land.biome.spots;
    let n = 0;
    let m = 0;
    this.pieces.length = 0;
    for (const c of land.near) {
      for (const s of c.stains) {
        const o = this.stains[n++];
        if (!o) break;
        o.setVisible(true)
          .setPosition(s.x, s.y)
          .setScale((SCALE.light * s.r) / 96, (SCALE.light * s.r * 0.74) / 96)
          .setTint(s.dark ? dark : light)
          .setAlpha(s.dark ? a * 2.4 : a);
      }
      for (const s of c.stones) {
        const o = this.stones[m++];
        const name = `path${s.v}`;
        if (!o || !HOME[name]) break;
        const k = SCALE[name] * 0.9;
        o.setVisible(true)
          .setTexture(HOME[name], name)
          .setPosition(s.x, s.y)
          .setScale(s.flip ? -k : k, k);
      }
      for (const th of c.things) {
        const z = sizeOf(th.id);
        const [l, r] = th.flip ? [z.right, z.left] : [z.left, z.right];
        this.pieces.push({
          y: th.y,
          thing: th,
          lamp: null,
          fade: 1,
          left: l * th.s,
          right: r * th.s,
          up: PROPS[th.id][2] ? z.up * th.s : 0,
        });
      }
      for (const l of c.lamps)
        this.pieces.push({ y: l.y, thing: null, lamp: l, fade: 1, left: 40, right: 40, up: 0 });
    }
    this.pieces.sort((p, q) => p.y - q.y);
    for (; n < STAINS; n++) this.stains[n].setVisible(false);
    for (; m < STONES; m++) this.stones[m].setVisible(false);
  }

  private camp(t: number): void {
    const near = this.land!.near.some((c) => c.cx >= -1 && c.cx <= 0 && c.cy >= -1 && c.cy <= 0);
    this.fire.setVisible(near);
    this.fireGlow.setVisible(near);
    this.haven.setVisible(near);
    if (!near) return;
    const k = Math.sin(t * 9) * Math.sin(t * 5.3);
    this.fire
      .setFrame(FLAME[Math.floor(t * 15) % FLAME_FRAMES])
      .setPosition(0, 2)
      .setScale(SCALE.flame_0 * 1.9);
    this.fireGlow
      .setPosition(0, -10)
      .setScale(SCALE.light * (3.1 + 0.15 * k))
      .setAlpha(0.4 + 0.08 * k);
    const s = HUNT.camp / 190;
    this.haven
      .setScale(s, s * 0.86)
      .setRotation(0)
      .setAlpha(0.3 + 0.08 * Math.sin(t * 1.6));
  }

  /** Kapı girdapları, mühür ve in ışıkları. */
  private marks(land: Land, t: number): void {
    const l = land.lair;
    const open = l.state === 'open';
    const gate = (i: number, x: number, y: number, tint: number, a: number): void => {
      for (let k = 0; k < 2; k++)
        this.swirls[i * 2 + k]
          .setVisible(a > 0)
          .setPosition(x, y - 117)
          .setScale(0.76, 0.66)
          .setRotation(t * (k ? -1.1 : 1.7))
          .setTint(k ? 0xffffff : tint)
          .setAlpha(a * (k ? 0.35 : 0.95));
      this.pools[i]
        .setVisible(a > 0)
        .setPosition(x, y + 6)
        .setScale(SCALE.light * 2.2, SCALE.light * 1.1)
        .setTint(tint)
        .setAlpha(a * 0.55);
    };
    gate(0, 0, -205, 0x39cdf0, 0.9);
    gate(1, l.x, l.y - 60, open ? 0xffc85a : 0xff2a4a, open ? 1 : l.state === 'shut' ? 0.22 : 0.7);
    const goal = land.goal;
    land.seals.forEach((s, i) => this.beam(i, s.x, s.y - 40, 0xff1e9a, s.done ? 0 : 1, t));
    this.beam(
      3,
      l.x,
      l.y - 60,
      open ? 0xffc85a : 0xff4a2a,
      goal.kind === 'seal' || l.state === 'fight' ? 0 : 1,
      t,
    );
  }
  private beam(i: number, x: number, y: number, tint: number, a: number, t: number): void {
    this.beams[i]
      .setVisible(a > 0)
      .setPosition(x, y - 300)
      .setScale(SCALE.light * (0.42 + 0.05 * Math.sin(t * 3 + i)), SCALE.light * 4.6)
      .setTint(tint)
      .setAlpha(a * (0.62 + 0.14 * Math.sin(t * 2.3 + i)));
  }

  /** Bekçiyle dövüşün sınırı: alevden çember. */
  private wall(land: Land, t: number, cx: number, cy: number, hw: number, hh: number): void {
    const on = land.lair.state === 'fight';
    for (let i = 0; i < RING; i++) {
      const o = this.ring[i];
      if (!on) {
        if (o.visible) o.setVisible(false);
        continue;
      }
      const a = (i / RING) * Math.PI * 2;
      const x = land.lair.x + Math.cos(a) * (HUNT.ringR + 16);
      const y = land.lair.y + Math.sin(a) * (HUNT.ringR + 16);
      const seen = Math.abs(x - cx) < hw + 60 && Math.abs(y - cy) < hh + 90;
      o.setVisible(seen);
      if (!seen) continue;
      const k = SCALE.flame_0 * (1.7 + 0.25 * Math.sin(t * 5 + i * 1.7));
      o.setFrame(FLAME[Math.floor(t * 15 + i * 3.1) % FLAME_FRAMES])
        .setPosition(x, y + 8)
        .setScale(i % 2 ? -k : k, k);
    }
  }

  /** Elden uca dizilen halkalar; uçarken dalgalanır, sararken gerilir. */
  private chain(w: World, t: number): void {
    const c = w.chain;
    const on = c.act > 0;
    this.claw.setVisible(on);
    // Sol elin yeri
    const x0 = w.p.x + Math.cos(c.a) * 40;
    const y0 = w.p.y - 80 + Math.sin(c.a) * 26;
    const [x1, y1] = [c.x, c.y - 38];
    const dx = x1 - x0;
    const dy = y1 - y0;
    const l = Math.hypot(dx, dy) || 1;
    const a = Math.atan2(dy, dx);
    const step = 22;
    const n = on ? Math.min(LINKS, Math.ceil(l / step)) : 0;
    const loose = c.act === 1 ? 9 : 2;
    for (let i = 0; i < LINKS; i++) {
      const o = this.links[i];
      o.setVisible(i < n);
      if (i >= n) continue;
      const u = (i * step) / l;
      const wave = Math.sin(u * 11 - t * 42) * loose * Math.sin(Math.PI * Math.min(1, u));
      o.setPosition(x0 + dx * u - Math.sin(a) * wave, y0 + dy * u + Math.cos(a) * wave)
        .setRotation(a)
        .setScale(SCALE.link);
    }
    if (on)
      this.claw
        .setPosition(x1, y1)
        .setRotation(a + (c.act === 2 ? Math.PI : 0) * 0)
        .setScale(SCALE.hook * (c.act === 1 ? 1 : 0.92));
  }
}

/** Eşya adından gölge ölçüsü (0: gölgesiz) */
export const shadeOf = (id: PropId): number => PROPS[id][1];
