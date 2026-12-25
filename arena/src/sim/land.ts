import { Rng } from '../../../src/systems/Rng';
import { DROP, E, ENEMIES, SPAWN, XP, type EnemyId } from '../config';
import { FALL } from '../gear';
import {
  baseLevel,
  BIOMES,
  biomeOf,
  ESS,
  FEED,
  HAPPEN,
  guardHp,
  guardLevel,
  guardOf,
  HUNT,
  packsOf,
  PROPS,
  type Biome,
  type Corner,
  type PropId,
} from '../lands';
import { dropAt, dropGem } from './drops';
import { spawnAt, treasure } from './enemies';
import type { Enemy, Torch } from './entities';
import { EV } from './events';
import { finish, isPrey, nightGain, nightStray, stepHappen, type HappenId, type Happening } from './happen';
import { embers, flash, ring, shout, smoke, sparks } from './fx';
import type { World } from './World';

const TAU = Math.PI * 2;
const S = HUNT.chunk;

/** Dünyada duran eşya; `r` > 0 ise içinden geçilmez */
export interface Thing {
  id: PropId;
  x: number;
  y: number;
  r: number;
  flip: boolean;
  s: number;
}
/** Bir sürü: `left` doğmayı bekleyenler, `out` sahadakiler */
export interface Pack {
  x: number;
  y: number;
  lv: number;
  all: number[];
  left: number[];
  /** Şampiyonun türü (yoksa -1) */
  chief: number;
  boss: boolean;
  out: number;
  /** Yeniden doğacağı an */
  t: number;
  /** Koruduğu mühür (yoksa -1) */
  seal: number;
}
export interface Stone {
  x: number;
  y: number;
  v: 1 | 2;
  flip: boolean;
}
/** Sandık ve pınar: `t` yeniden dolacağı an */
export interface Spot {
  x: number;
  y: number;
  t: number;
}
export interface Stain {
  x: number;
  y: number;
  r: number;
  dark: boolean;
}
export interface Chunk {
  cx: number;
  cy: number;
  things: Thing[];
  solids: Thing[];
  lamps: Torch[];
  packs: Pack[];
  stones: Stone[];
  stains: Stain[];
  chest: Spot | null;
  spring: Spot | null;
}
export interface Seal {
  x: number;
  y: number;
  done: boolean;
}

const hash = (a: number, b: number, c: number): number => {
  let h =
    Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^
    Math.imul(b + 0x7f4a7c15, 0xc2b2ae35) ^
    Math.imul(c + 0x165667b1, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return (h ^ (h >>> 13)) >>> 0;
};
const keyOf = (cx: number, cy: number): number => (cx + 4096) * 8192 + (cy + 4096);
const typeOf = (id: string): number => E[id as EnemyId];

/** Bir diyar: sonsuz, aynı tohumdan her zaman aynı çıkan harita; sürüler, mühürler ve bekçi. */
export class Land {
  readonly biome: Biome;
  readonly base: number;
  readonly seed: number;
  /** Şövalyenin durduğu yerin seviyesi */
  level: number;
  /** Kampın içinde mi */
  haven = true;
  readonly seals: Seal[] = [];
  readonly lair = { x: 0, y: 0, state: 'shut' as 'shut' | 'ready' | 'fight' | 'open' };
  readonly road: Stone[] = [];
  /** Yakındaki parçalar: çizilen ve dövüşülen yer */
  near: Chunk[] = [];
  /** `near` değişince artar */
  turn = 0;
  private readonly chunks = new Map<number, Chunk>();
  /** Açılan sandık ve içilen pınarların dolacağı an: kampa dönmek onları doldurmaz */
  private memo = new Map<number, number>();
  private readonly fixed: Thing[] = [];
  private readonly fires: Torch[] = [];
  private scanT = 0;
  private at = NaN;
  private raidT: number = HUNT.raidFirst;
  private stray = 0;
  /** Kapıda ya da çadırda bekleniyor: bir kez haber verir */
  private onGate = false;
  /** Süren olay, sonrakine kalan süre, bir öncekinin türü */
  happen: Happening | null = null;
  happenT: number = HAPPEN.first;
  lastHappen: HappenId | null = null;
  /** Gecenin koyuluğu 0..1 */
  night = 0;

  constructor(
    readonly tier: number,
    /** Bu diyarın bekçisi önceden devrildi mi */
    beaten: boolean,
    seals: readonly boolean[] = [],
  ) {
    this.biome = BIOMES[biomeOf(tier)];
    this.base = this.level = baseLevel(tier);
    this.seed = hash(tier, 77, 1303);
    const r = new Rng(this.seed);
    // Mühürler kampın çevresinde açılan bir sarmal üstünde, in en dışta
    const turn = r.next() < 0.5 ? 1 : -1;
    let a = r.next() * TAU;
    HUNT.seals.forEach((R, i) => {
      this.seals.push({ x: Math.cos(a) * R, y: Math.sin(a) * R * 0.86, done: beaten || seals[i] === true });
      a += turn * (1.75 + r.next() * 0.55);
    });
    this.lair.x = Math.cos(a) * HUNT.lair;
    this.lair.y = Math.sin(a) * HUNT.lair * 0.86;
    this.lair.state = this.seals.every((s) => s.done) ? 'ready' : 'shut';
    this.pave(r);
    this.build(r);
  }

  /** Aynı diyar, sürüleri yerine dönmüş: kırılan mühürler ve bekçinin hâli korunur. */
  fresh(): Land {
    const l = new Land(
      this.tier,
      false,
      this.seals.map((s) => s.done),
    );
    l.lair.state = this.lair.state;
    l.memo = this.memo;
    l.happenT = Math.max(12, this.happenT);
    l.lastHappen = this.lastHappen;
    l.night = this.night;
    return l;
  }

  levelAt(x: number, y: number): number {
    return this.base + Math.floor(Math.hypot(x, y) / HUNT.perLevel);
  }
  /** Sıradaki iş: kırılacak mühür, uyanacak bekçi ya da açılan kapı */
  get goal(): { x: number; y: number; kind: 'seal' | 'lair' | 'gate' } {
    const next = this.seals.find((s) => !s.done);
    if (next) return { x: next.x, y: next.y, kind: 'seal' };
    return { x: this.lair.x, y: this.lair.y, kind: this.lair.state === 'open' ? 'gate' : 'lair' };
  }

  /** Yol: kamptan mühürlere, oradan ine kıvrılarak gider. */
  private pave(r: Rng): void {
    const stops = [{ x: 0, y: 40 }, ...this.seals, this.lair];
    for (let i = 0; i + 1 < stops.length; i++) {
      const [p, q] = [stops[i], stops[i + 1]];
      const l = Math.hypot(q.x - p.x, q.y - p.y);
      const bow = (r.next() < 0.5 ? -1 : 1) * (0.14 + r.next() * 0.12);
      const mx = (p.x + q.x) / 2 - (q.y - p.y) * bow;
      const my = (p.y + q.y) / 2 + (q.x - p.x) * bow;
      const n = Math.round(l / 104);
      for (let k = 1; k < n; k++) {
        const t = k / n;
        const x = (1 - t) ** 2 * p.x + 2 * t * (1 - t) * mx + t * t * q.x + (r.next() - 0.5) * 26;
        const y = (1 - t) ** 2 * p.y + 2 * t * (1 - t) * my + t * t * q.y + (r.next() - 0.5) * 20;
        if (Math.hypot(x, y) < 130 || stops.slice(1).some((s) => Math.hypot(x - s.x, y - s.y) < 96)) continue;
        this.road.push({ x, y, v: r.next() < 0.5 ? 1 : 2, flip: r.next() < 0.5 });
      }
    }
  }

  /** Kamp, mühür açıklıkları ve bekçinin ini. */
  private build(r: Rng): void {
    const put = (id: PropId, x: number, y: number, flip = r.next() < 0.5): void =>
      void this.fixed.push({ id, x, y, r: PROPS[id][0], flip, s: 1 });
    const fire = (x: number, y: number): void => void this.fires.push({ x, y, lit: true, t: 0 });
    const { marks } = this.biome;
    put('camp1', 0, 0, false);
    put('gate1', 0, -205, false);
    put('tent1', -205, -70, false);
    fire(150, -60);
    fire(-120, 120);
    this.seals.forEach((s, i) => {
      put('altar1', s.x, s.y, false);
      const off = r.next() * TAU;
      for (let k = 0; k < 7; k++) {
        const a = off + (k * TAU) / 7;
        const R = 278 + r.next() * 30;
        const [x, y] = [s.x + Math.cos(a) * R, s.y + Math.sin(a) * R * 0.88];
        if (this.offRoad(x, y, 86)) put(marks[(k + i) % marks.length], x, y);
      }
      for (const q of [0.7, 2.44]) fire(s.x + Math.cos(q) * 150, s.y + Math.sin(q) * 105);
    });
    const l = this.lair;
    put('gate1', l.x, l.y - 60, false);
    for (let k = 0; k < 24; k++) {
      const a = (k * TAU) / 24;
      const [x, y] = [l.x + Math.cos(a) * (HUNT.ringR + 62), l.y + Math.sin(a) * (HUNT.ringR + 62)];
      if (this.offRoad(x, y, 90)) put(marks[k % marks.length], x, y);
    }
    for (let k = 0; k < 6; k++) {
      const a = (k * TAU) / 6 + 0.52;
      fire(l.x + Math.cos(a) * 420, l.y + Math.sin(a) * 370);
    }
  }

  private offRoad(x: number, y: number, m: number): boolean {
    for (const s of this.road) if ((s.x - x) ** 2 + (s.y - y) ** 2 < m * m) return false;
    return true;
  }
  /** Boş arazi mi: kamp, mühür açıklığı ve in dışında */
  private wild(x: number, y: number, pad: number): boolean {
    if (Math.hypot(x, y) < 330 + pad) return false;
    if (Math.hypot(x - this.lair.x, y - this.lair.y) < HUNT.lairR + 60 + pad) return false;
    return this.seals.every((s) => Math.hypot(x - s.x, y - s.y) > HUNT.sealR + 20 + pad);
  }

  /** Olay için uygun mu: açık arazi, yoldan ve eşyalardan uzak */
  clear(x: number, y: number, pad: number): boolean {
    if (!this.wild(x, y, pad) || !this.offRoad(x, y, 70)) return false;
    return this.chunk(Math.floor(x / S), Math.floor(y / S)).things.every(
      (t) => Math.hypot(t.x - x, t.y - y) > t.r + 70,
    );
  }
  /** Sonradan konan eşya (lanetli sandık) */
  drop(id: PropId, x: number, y: number, s: number): Thing {
    const c = this.chunk(Math.floor(x / S), Math.floor(y / S));
    const t: Thing = { id, x, y, r: PROPS[id][0], flip: false, s };
    c.things.push(t);
    c.solids.push(t);
    this.turn++;
    return t;
  }
  lift(t: Thing): void {
    const c = this.chunk(Math.floor(t.x / S), Math.floor(t.y / S));
    c.things = c.things.filter((o) => o !== t);
    c.solids = c.solids.filter((o) => o !== t);
    this.turn++;
  }

  /** Parça ilk kez görülünce kurulur; tohumu yerinden gelir. */
  private make(cx: number, cy: number): Chunk {
    const r = new Rng(hash(this.seed, cx, cy));
    const b = this.biome;
    const [x0, y0] = [cx * S, cy * S];
    const here = (x: number, y: number): boolean => x >= x0 && x < x0 + S && y >= y0 && y < y0 + S;
    const c: Chunk = {
      cx,
      cy,
      things: this.fixed.filter((t) => here(t.x, t.y)),
      solids: [],
      lamps: this.fires.filter((t) => here(t.x, t.y)),
      packs: [],
      stones: this.road.filter((t) => here(t.x, t.y)),
      stains: [],
      chest: null,
      spring: null,
    };
    const put = (id: PropId, x: number, y: number, gap: number): void => {
      const R = PROPS[id][0];
      // Uzun olan, kampın ve açıklıkların üstüne sarkmasın
      if (!this.wild(x, y, PROPS[id][2] ? 90 : 0) || !this.offRoad(x, y, 62 + R)) return;
      if (c.things.some((t) => (t.x - x) ** 2 + (t.y - y) ** 2 < (gap + (t.r + R) * 0.6) ** 2)) return;
      c.things.push({ id, x, y, r: R, flip: r.next() < 0.5, s: 0.92 + r.next() * 0.2 });
    };
    // Köşe: elle kurulmuş bir dizilim, yeri ve yönü oynar
    let k = r.next() * b.corners.reduce((q, o) => q + o.w, 0);
    let corner: Corner = b.corners[0];
    for (const o of b.corners) {
      corner = o;
      if ((k -= o.w) < 0) break;
    }
    const mx = x0 + S / 2 + (r.next() - 0.5) * 150;
    const my = y0 + S / 2 + (r.next() - 0.5) * 150;
    const f = r.next() < 0.5 ? -1 : 1;
    for (const [id, x, y] of corner.items)
      put(id, mx + f * x + (r.next() - 0.5) * 46, my + y + (r.next() - 0.5) * 40, 34);
    for (const [x, y] of corner.lamps ?? []) {
      const [u, v] = [mx + f * x, my + y];
      if (this.wild(u, v, 0) && this.offRoad(u, v, 46)) c.lamps.push({ x: u, y: v, lit: true, t: 0 });
    }
    const spot = (): [number, number] => [x0 + 40 + r.next() * (S - 80), y0 + 40 + r.next() * (S - 80)];
    for (let i = 3 + r.int(4); i > 0; i--) put(b.bits[r.int(b.bits.length)], ...spot(), 84);
    for (let i = 0; i < 4; i++) {
      const [x, y] = spot();
      c.stains.push({ x, y, r: 210 + r.next() * 210, dark: i % 2 === 0 });
    }
    // Pınar ve gizli sandık
    const free = (R: number): [number, number] | null => {
      for (let i = 0; i < 6; i++) {
        const [x, y] = spot();
        if (!this.wild(x, y, 60) || !this.offRoad(x, y, 60 + R)) continue;
        if (c.things.every((t) => Math.hypot(t.x - x, t.y - y) > R + t.r + 30)) return [x, y];
      }
      return null;
    };
    const u = r.next();
    const used = this.memo.get(keyOf(cx, cy)) ?? 0;
    if (u < HUNT.spring) {
      const q = free(60);
      if (q) {
        c.spring = { x: q[0], y: q[1], t: used };
        c.things.push({ id: 'spring1', x: q[0], y: q[1], r: PROPS.spring1[0], flip: false, s: 1 });
      }
    } else if (u < HUNT.spring + HUNT.chest) {
      const q = free(26);
      if (q) {
        c.chest = { x: q[0], y: q[1], t: used };
        c.things.push({
          id: used ? 'chest1_x' : 'chest1',
          x: q[0],
          y: q[1],
          r: PROPS.chest1[0],
          flip: r.next() < 0.5,
          s: 1,
        });
      }
    }
    this.herd(c, r);
    c.solids = c.things.filter((t) => t.r > 0);
    return c;
  }

  /** Parçanın sürüleri ve içine düşen mührün korumaları. */
  private herd(c: Chunk, r: Rng): void {
    const b = this.biome;
    const packs = packsOf(this.tier);
    const more = HUNT.crowd * Math.min(1.7, 1 + (this.tier - 1) * 0.06);
    const mix = (k: number): number[] => {
      const kind = packs[r.int(packs.length)];
      const out: number[] = [];
      for (const id in kind)
        for (let i = Math.max(1, Math.round(kind[id as EnemyId]! * k * (0.8 + r.next() * 0.5))); i > 0; i--)
          out.push(typeOf(id));
      return out;
    };
    const pack = (x: number, y: number, all: number[], seal: number, chief: number, lv: number): void =>
      void c.packs.push({ x, y, lv, all, left: [...all], chief, boss: chief >= 0, out: 0, t: 0, seal });
    this.seals.forEach((s, i) => {
      if (s.done || Math.floor(s.x / S) !== c.cx || Math.floor(s.y / S) !== c.cy) return;
      const chief = typeOf(b.chiefs[i % b.chiefs.length]);
      pack(s.x, s.y + 70, [...mix(more), ...mix(more * 0.7)], i, chief, this.levelAt(s.x, s.y) + 1);
    });
    const n = 1 + (r.next() < HUNT.second ? 1 : 0) + (r.next() < HUNT.third ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const x = c.cx * S + 80 + r.next() * (S - 160);
      const y = c.cy * S + 80 + r.next() * (S - 160);
      const near = c.packs.some((q) => Math.hypot(q.x - x, q.y - y) < 240);
      if (near || !this.wild(x, y, 170)) continue;
      const chief = r.next() < 0.1 ? typeOf(b.chiefs[r.int(b.chiefs.length)]) : -1;
      pack(x, y, mix(more), -1, chief, this.levelAt(x, y));
    }
  }

  chunk(cx: number, cy: number): Chunk {
    const k = keyOf(cx, cy);
    let c = this.chunks.get(k);
    if (!c) this.chunks.set(k, (c = this.make(cx, cy)));
    return c;
  }

  /** Şövalye ve yürüyen canavarlar eşyaların içinden geçmez: kenarından kayar. */
  push(o: { x: number; y: number }, r: number): void {
    const m = r + 70;
    for (let cx = Math.floor((o.x - m) / S); cx <= Math.floor((o.x + m) / S); cx++)
      for (let cy = Math.floor((o.y - m) / S); cy <= Math.floor((o.y + m) / S); cy++) {
        const c = this.chunks.get(keyOf(cx, cy));
        if (!c) continue;
        for (const t of c.solids) {
          const dx = o.x - t.x;
          const dy = o.y - t.y;
          const R = t.r + r;
          const d2 = dx * dx + dy * dy;
          if (d2 >= R * R || d2 === 0) continue;
          const d = Math.sqrt(d2);
          o.x = t.x + (dx / d) * R;
          o.y = t.y + (dy / d) * R;
        }
      }
  }

  // ---------- sürüler ----------
  private birth(w: World, q: Pack): void {
    const rng = w.rng;
    const list = q.left.splice(0);
    if (q.boss) {
      const e = spawnAt(w, q.chief, q.x, q.y, true, q.seal >= 0 ? 1.5 : 1, q.lv);
      if (e) this.settle(e, q);
    }
    const off = rng.next() * TAU;
    list.forEach((type, i) => {
      const a = off + i * 2.4;
      const R = 46 + 20 * Math.sqrt(i) + rng.next() * 16;
      const e = spawnAt(w, type, q.x + Math.cos(a) * R, q.y + Math.sin(a) * R * 0.85, false, 1, q.lv);
      if (e) this.settle(e, q);
      else q.left.push(type);
    });
  }
  private settle(e: Enemy, q: Pack): void {
    e.pack = q;
    e.awake = false;
    e.hx = e.x;
    e.hy = e.y;
    q.out++;
  }
  /** Uzakta kalan canavar yuvasına döner; sürü yine tam olarak bulunur. */
  private shelve(w: World, e: Enemy): void {
    const q = e.pack;
    if (q) {
      q.out--;
      if (!e.elite) q.left.push(e.type);
    }
    w.enemies.release(e);
  }

  /** Çevredeki parçaları kurar, sürüleri uyandırmadan yerleştirir, uzaktakileri kaldırır. */
  scan(w: World): void {
    const p = w.p;
    const [hw, hh] = [w.viewHW + 340, w.viewHH + 360];
    const [x0, x1] = [Math.floor((p.x - hw) / S), Math.floor((p.x + hw) / S)];
    const [y0, y1] = [Math.floor((p.y - hh) / S), Math.floor((p.y + hh) / S)];
    const at = x0 + y0 * 1e4 + x1 * 1e-3 + y1 * 1e-7;
    if (at !== this.at) {
      this.at = at;
      this.turn++;
      this.near = [];
      for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) this.near.push(this.chunk(cx, cy));
      w.torches.length = 0;
      for (const c of this.near) w.torches.push(...c.lamps);
    }
    if (this.lair.state === 'fight') return;
    const R = Math.hypot(w.viewHW, w.viewHH) * 0.5 + Math.max(w.viewHW, w.viewHH) * 0.5 + 170;
    for (const c of this.near)
      for (const q of c.packs) {
        const d = Math.hypot(q.x - p.x, q.y - p.y);
        if (q.out > 0) continue;
        if (q.left.length === 0) {
          // Dağıtılan sürü, göz önünde değilken yeniden toplanır
          if (q.seal < 0 && w.t > q.t && d > R + 40) q.left = [...q.all];
          continue;
        }
        if (d < R && w.enemies.count + q.left.length < w.cap && q.all.every((t) => w.ready(t)))
          this.birth(w, q);
      }
    for (let i = w.enemies.count - 1; i >= 0; i--) {
      const e = w.enemies.items[i];
      if (e === this.happen?.foe) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d > R + (e.awake ? 620 : 330)) this.shelve(w, e);
    }
  }

  /** Sahadan bir canavar eksildi. */
  lost(w: World, e: Enemy): void {
    const q = e.pack;
    if (!q) return;
    q.out--;
    if (q.out > 0 || q.left.length > 0) return;
    q.t = w.t + HUNT.respawn * (0.8 + w.rng.next() * 0.5);
    if (q.seal >= 0) this.crack(w, q.seal);
  }

  /** Mührün korumaları bitti: mühür kırılır, sandığı kalır. */
  private crack(w: World, i: number): void {
    const s = this.seals[i];
    if (s.done) return;
    s.done = true;
    const n = this.seals.filter((q) => q.done).length;
    ring(w, s.x, s.y, 420, 0xff5a8a, 0.8);
    ring(w, s.x, s.y - 60, 240, 0xffd0e0, 0.5);
    flash(w, s.x, s.y - 90, 5, 0xffc0d8, 0.35);
    sparks(w, s.x, s.y - 80, 0xff7aa8, 30, 320, 1.4);
    embers(w, s.x, s.y - 40, 24, 120, 0xff7aa8);
    dropAt(w, 4, s.x, s.y + 44, w.chest(), 30);
    const lk = this.gain(this.levelAt(s.x, s.y));
    for (let k = 0; k < 8; k++) dropAt(w, 3, s.x, s.y + 30, Math.ceil(3 * this.goldK(this.level)), 130);
    for (let k = 0; k < 6; k++) dropGem(w, s.x, s.y + 20, 6 * lk, true, 120);
    w.loose(s.x, s.y + 40, 'foe', FALL.seal);
    w.ev.push(EV.SEAL, s.x, s.y, n);
    if (n === this.seals.length && this.lair.state === 'shut') this.lair.state = 'ready';
  }

  wake(w: World, e: Enemy): void {
    if (e.awake) return;
    const q = e.pack;
    for (let i = 0; i < w.enemies.count; i++) {
      const o = w.enemies.items[i];
      if (o !== e && (o.pack !== q || o.awake || Math.hypot(o.x - e.x, o.y - e.y) > 460)) continue;
      o.awake = true;
      o.age = 0;
      o.cd = Math.max(o.cd, 0.25 + w.rng.next() * 0.6);
    }
    shout(w, e.x, e.y - ENEMIES[e.type].tall * e.scale - 8);
    w.ev.push(EV.ALERT, e.x, e.y);
  }

  /** Uyuyan ya da vazgeçen canavar: yuvasında gezinir, şövalyeyi görünce sürüsünü uyandırır. */
  idle(w: World, e: Enemy, d: number, dt: number): void {
    const range = HUNT.aggro + (e.elite ? 90 : 0);
    if (!this.haven && d < range && w.riseT < 0) {
      this.wake(w, e);
      return;
    }
    e.age = 0;
    e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.3 * dt);
    const def = ENEMIES[e.type];
    if (def.ground) return;
    const k = Math.floor(w.t * 0.22 + e.ph * 9);
    const a = k * 2.4 + e.ph * TAU;
    const R = 14 + 46 * ((k * 0.618 + e.ph) % 1);
    const dx = e.hx + Math.cos(a) * R - e.x;
    const dy = e.hy + Math.sin(a) * R - e.y;
    const m = Math.hypot(dx, dy);
    e.vx = dx;
    e.vy = dy;
    if (m < 6) return;
    const v = e.spd * (m > 150 ? 1.25 : 0.3);
    e.x += (dx / m) * v * dt;
    e.y += (dy / m) * v * dt;
    if (Math.abs(dx) > 4) e.face = dx > 0 ? 1 : -1;
  }
  /** Uyanık canavar çok uzaklaştıysa döner; kampın ateşine hiçbiri giremez. */
  tether(w: World, e: Enemy, d: number): void {
    if (e === w.boss) return;
    const c = Math.hypot(e.x, e.y);
    if (c < HUNT.camp + 50) {
      e.x *= (HUNT.camp + 50) / (c || 1);
      e.y *= (HUNT.camp + 50) / (c || 1);
      if (this.haven) this.calm(e);
    }
    if (d > HUNT.lose && Math.hypot(e.x - e.hx, e.y - e.hy) > HUNT.leash) this.calm(e);
  }
  private calm(e: Enemy): void {
    e.awake = false;
    e.act = 0;
    if (e.pack) return;
    // Yuvası olmayan (pusudan gelen) bulunduğu yere yerleşir
    e.hx = e.x * 1.25;
    e.hy = e.y * 1.25;
  }

  // ---------- ganimet ----------
  /** Deneyim ve özün seviyeyle artışı */
  gain(lv: number): number {
    return Math.pow(HUNT.gain, lv - 1);
  }
  goldK(lv: number): number {
    return 1 + HUNT.gold * (lv - 1);
  }
  /** Ölen canavarın bıraktıkları; yutulan özünü üç katı verir. */
  spoils(w: World, e: Enemy): void {
    const def = ENEMIES[e.type];
    // Gece avı daha bereketli
    const k = this.gain(e.lv) * nightGain(this);
    const [id, v] = FEED[def.id as EnemyId];
    const s = ESS.indexOf(id);
    const boss = def.ai === 'boss';
    const n = boss ? 12 : e.elite ? 5 : e.eaten ? 2 : 1;
    const mul = (boss ? 1 : e.elite ? 5 : 1) * (e.eaten ? 3 : 1);
    for (let i = 0; i < n; i++)
      dropAt(w, 5, e.x, e.y - 10, (v * k * mul) / n, boss ? 170 : e.elite ? 110 : 26, s);
    if (boss) {
      for (let i = 0; i < 12; i++) dropGem(w, e.x, e.y, def.xp * 0.5 * k, true, 190);
      const g = (def.gold ?? 40) * this.goldK(e.lv);
      for (let i = 0; i < 10; i++) dropAt(w, 3, e.x, e.y, Math.ceil(g / 10), 170);
      dropAt(w, 4, e.x + 10, e.y, w.chest(3), 40);
      w.loose(e.x, e.y + 14, 'boss');
      return;
    }
    if (e.type === E.gold) {
      const g = (def.gold ?? 40) * this.goldK(e.lv);
      for (let i = 0; i < 10; i++) dropAt(w, 3, e.x, e.y, Math.ceil(g / 10), 150);
      dropAt(w, 4, e.x, e.y, 3, 40);
      w.loose(e.x, e.y + 10, 'foe', FALL.gold);
      ring(w, e.x, e.y - 20, 210, 0xffd24a, 0.5);
      flash(w, e.x, e.y - 26, 4, 0xfff0b0, 0.3);
      w.tally.gold++;
      return;
    }
    if (e.elite) {
      w.tally.elites++;
      for (let i = 0; i < 5; i++) dropGem(w, e.x, e.y, def.xp * 1.6 * k, true, 120);
      if (w.rng.next() < 0.18) dropAt(w, 4, e.x, e.y, w.chest(), 30);
      if (isPrey(this, e)) finish(w, this, true);
      else w.loose(e.x, e.y + 10, 'foe', FALL.chief);
      for (let i = 0; i < 3; i++)
        dropAt(w, 3, e.x, e.y, Math.ceil((SPAWN.eliteGold / 3) * this.goldK(e.lv)), 110);
      return;
    }
    dropGem(w, e.x, e.y, def.xp * k, def.xp >= XP.big);
    const r = w.rng.next();
    if (r < DROP.heal * 1.5) dropAt(w, 2, e.x, e.y, 0, 40);
    else if (r < DROP.heal * 1.5 + 0.11) dropAt(w, 3, e.x, e.y, Math.ceil(this.goldK(e.lv)), 40);
  }

  // ---------- olaylar ----------
  update(w: World, dt: number): void {
    const p = w.p;
    this.level = this.lair.state === 'fight' ? guardLevel(this.tier) : this.levelAt(p.x, p.y);
    this.haven = Math.hypot(p.x, p.y) < HUNT.camp;
    if ((this.scanT -= dt) <= 0) {
      this.scanT = 0.16;
      this.scan(w);
    }
    if (this.haven) {
      p.hp = Math.min(p.maxHp, p.hp + p.maxHp * HUNT.heal * dt);
      p.revives = w.forge.revive;
      for (let i = w.shots.count - 1; i >= 0; i--) {
        const s = w.shots.items[i];
        if (s.kind === 1 || s.kind > 2) w.shots.release(s);
      }
    }
    this.gates(w);
    this.finds(w);
    this.guard(w);
    stepHappen(w, this, dt);
    if (this.haven || this.lair.state === 'fight') return;
    treasure(w);
    if ((this.raidT -= dt) <= 0) this.raid(w);
    // Başıboş gezenler: durulan yerde de dövüş bitmez
    this.stray += nightStray(this) * (1 + this.tier * 0.05) * dt;
    if (this.stray < 1) return;
    this.stray--;
    let free = 0;
    for (let i = 0; i < w.enemies.count; i++) if (!w.enemies.items[i].pack) free++;
    if (free < HUNT.strayMax && w.enemies.count < w.cap)
      this.roam(w, 1 + w.rng.int(3), w.rng.next() * TAU, 0.5);
  }

  /** Ekranın hemen dışından `n` uyanık canavar; `off` yönünde `span` radyana yayılır. */
  private roam(w: World, n: number, off: number, span: number): number {
    const kinds = packsOf(this.tier);
    const kind = kinds[w.rng.int(kinds.length)];
    const pool = [E.imp, ...Object.keys(kind).map(typeOf)].filter((t) => w.ready(t) && !ENEMIES[t].ground);
    let made = 0;
    for (let i = 0; i < n; i++) {
      const a = off + (i * span) / n;
      // Bakılan yöne göre ekranın kenarı
      const k = Math.min(
        (w.viewHW + 50) / Math.abs(Math.cos(a) || 1e-6),
        (w.viewHH + 60) / Math.abs(Math.sin(a) || 1e-6),
      );
      const x = w.p.x + Math.cos(a) * k;
      const y = w.p.y + Math.sin(a) * k;
      if (Math.hypot(x, y) < HUNT.camp + 160) continue;
      if (!spawnAt(w, pool[i % pool.length], x, y, false, 1, this.level)) break;
      made++;
    }
    return made;
  }

  /** Kampın kapısı diyar listesini, çadır tezgâhı, devrilen bekçinin kapısı sonraki diyarı açar. */
  private gates(w: World): void {
    const p = w.p;
    const l = this.lair;
    const camp = Math.hypot(p.x, p.y + 190) < 52;
    const next = l.state === 'open' && Math.hypot(p.x - l.x, p.y - l.y + 44) < 58;
    const tent = Math.hypot(p.x + 190, p.y + 10) < 58;
    const at = camp || next || tent;
    if (at && !this.onGate) w.ev.push(EV.GATE, p.x, p.y, next ? 1 : tent ? 2 : 0);
    this.onGate = at;
  }

  private finds(w: World): void {
    const p = w.p;
    for (const c of this.near) {
      const s = c.spring;
      if (s && w.t > s.t && p.hp < p.maxHp * 0.9 && Math.hypot(p.x - s.x, p.y - s.y) < 96) {
        s.t = w.t + HUNT.springEvery;
        this.memo.set(keyOf(c.cx, c.cy), s.t);
        p.hp = Math.min(p.maxHp, p.hp + p.maxHp * HUNT.springHeal);
        ring(w, p.x, p.y, 130, 0x7df3ff, 0.5);
        sparks(w, p.x, p.y - 20, 0x9ff6ff, 16, 200);
        w.ev.push(EV.HEAL, s.x, s.y);
      }
      const b = c.chest;
      if (!b) continue;
      if (b.t > 0 && w.t > b.t) {
        b.t = 0;
        this.memo.delete(keyOf(c.cx, c.cy));
        this.lid(c, false);
      }
      if (b.t === 0 && Math.hypot(p.x - b.x, p.y - b.y) < 62) {
        b.t = w.t + HUNT.chestEvery;
        this.memo.set(keyOf(c.cx, c.cy), b.t);
        this.lid(c, true);
        const lv = this.levelAt(b.x, b.y);
        for (let i = 0; i < 9; i++) dropAt(w, 3, b.x, b.y, Math.ceil(2 * this.goldK(lv)), 140);
        for (let i = 0; i < 6; i++)
          dropAt(w, 5, b.x, b.y, (4 + w.rng.next() * 3) * this.gain(lv), 130, w.rng.int(ESS.length));
        if (w.rng.next() < 0.3) dropAt(w, 4, b.x, b.y + 20, w.chest(), 40);
        w.loose(b.x, b.y + 30, 'foe', FALL.chest);
        sparks(w, b.x, b.y - 30, 0xffd24a, 22, 260, 1.2);
        ring(w, b.x, b.y - 10, 140, 0xffd24a, 0.45);
        w.tally.chests++;
        w.ev.push(EV.LOOT, b.x, b.y);
      }
    }
  }
  private lid(c: Chunk, open: boolean): void {
    for (const t of c.things)
      if (t.id === 'chest1' || t.id === 'chest1_x') t.id = open ? 'chest1_x' : 'chest1';
  }

  /** Bekçi: mühürler kırılınca, ine adım atanı karşılar. */
  private guard(w: World): void {
    const l = this.lair;
    const p = w.p;
    if (l.state === 'fight') {
      // Halka yanar: dövüş bitmeden çıkılmaz
      if (!w.boss) l.state = 'ready';
      return;
    }
    if (l.state !== 'ready' || Math.hypot(p.x - l.x, p.y - l.y) > HUNT.wake) return;
    const type = E[w.guardian];
    if (!w.ready(type)) return;
    for (let i = w.enemies.count - 1; i >= 0; i--) this.shelve(w, w.enemies.items[i]);
    const lv = guardLevel(this.tier);
    // Yarısı diyarın, yarısı şövalyenin gücünden: güçlenen kısa, zayıf gelen uzun dövüşür
    const own = guardHp(this.tier);
    const hp = Math.max(own * 0.55, Math.min(own * 5, Math.sqrt(own * w.st.dps * HUNT.guardSec)));
    const e = spawnAt(w, type, l.x, l.y - 40, false, hp, lv);
    if (!e) return;
    e.enter = 1;
    e.gy = 0.6;
    l.state = 'fight';
    smoke(w, l.x, l.y - 60, 0x2a1030, 14, 2.4);
    w.boss = e;
    w.bossAt = w.t;
    w.ev.push(EV.BOSS, e.x, e.y, type);
  }

  /** Bekçi devrildi: kapı uyanır. */
  fell(w: World): void {
    this.lair.state = 'open';
    ring(w, this.lair.x, this.lair.y - 60, 520, 0x5fe0f5, 1);
    w.ev.push(EV.LAND, this.lair.x, this.lair.y, this.tier);
  }

  /** Pusu: açık arazide dört yandan bir sürü koşar. */
  private raid(w: World): void {
    this.raidT = HUNT.raidEvery * (0.7 + w.rng.next() * 0.6);
    const n = Math.min(w.cap - w.enemies.count, HUNT.raidN + this.tier);
    if (n < 6 || !this.roam(w, n, w.rng.next() * TAU, TAU)) return;
    w.ev.push(EV.RUSH, w.p.x, w.p.y, n);
  }
}

/** Yeni diyar kurulurken bekçinin adı da değişir. */
export const landFor = (tier: number, top: number, seals: readonly boolean[]): Land =>
  new Land(tier, tier < top, tier === top ? seals : []);
export { guardOf };
