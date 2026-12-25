import { E, ENEMIES } from '../config';
import { FALL } from '../gear';
import { DAY, ESS, HAPPEN, HUNT, packsOf } from '../lands';
import { area } from './combat';
import { dropAt, dropGem } from './drops';
import { spawnAt } from './enemies';
import type { Enemy } from './entities';
import { EV } from './events';
import { embers, flash, ring, smoke, sparks } from './fx';
import type { Land, Thing } from './land';
import type { World } from './World';

const TAU = Math.PI * 2;

/** Açık Dünya olayları: göktaşı düşer, ödüllü bir canavar belirir, lanetli bir sandık dayanmanı ister. */
export type HappenId = 'star' | 'prey' | 'curse';
export interface Happening {
  kind: HappenId;
  x: number;
  y: number;
  /** Süren iş: göktaşı yerde, lanet başladı */
  on: boolean;
  /** Kalan süre (sn) */
  t: number;
  /** Göktaşının düşmesine ya da lanetin sıradaki dalgasına kalan */
  acc: number;
  /** Ödüllü canavar */
  foe: Enemy | null;
  /** Lanetli sandık */
  box: Thing | null;
}

/** Gecenin koyuluğu 0..1: gündüz, akşam, gece, şafak */
export function nightAt(t: number): number {
  const q = ((t % DAY.len) + DAY.len) % DAY.len;
  const from = DAY.len - DAY.night - DAY.dusk * 2;
  if (q < from) return 0;
  if (q < from + DAY.dusk) return (q - from) / DAY.dusk;
  if (q < DAY.len - DAY.dusk) return 1;
  return (DAY.len - q) / DAY.dusk;
}

/** Yakında, boş arazide bir yer; bulunamazsa null. */
function place(w: World, l: Land, pad: number): [number, number] | null {
  const [a, b] = HAPPEN.far;
  for (let i = 0; i < 14; i++) {
    const q = w.rng.next() * TAU;
    const R = a + (b - a) * w.rng.next();
    const [x, y] = [w.p.x + Math.cos(q) * R, w.p.y + Math.sin(q) * R * 0.9];
    if (l.clear(x, y, pad)) return [x, y];
  }
  return null;
}
const pool = (w: World, l: Land): number[] => {
  const kinds = packsOf(l.tier);
  const kind = kinds[w.rng.int(kinds.length)];
  return [E.imp, ...Object.keys(kind).map((id) => E[id as keyof typeof E])].filter(
    (t) => w.ready(t) && !ENEMIES[t].ground,
  );
};

/** Yeni olay: arka arkaya aynısı gelmez. */
export function begin(w: World, l: Land, kind?: HappenId): boolean {
  const all: HappenId[] = ['star', 'prey', 'curse'];
  const list = all.filter((k) => k !== l.lastHappen);
  const k = kind ?? list[w.rng.int(list.length)];
  const at = place(w, l, k === 'curse' ? 150 : 90);
  if (!at) return false;
  const [x, y] = at;
  const h: Happening = { kind: k, x, y, on: false, t: HAPPEN[k].life, acc: 0, foe: null, box: null };
  if (k === 'star') h.acc = HAPPEN.star.fall;
  else if (k === 'prey') {
    const { chiefs } = l.biome;
    const type = E[chiefs[w.rng.int(chiefs.length)]];
    if (!w.ready(type)) return false;
    const e = spawnAt(w, type, x, y, true, HAPPEN.prey.hp, l.levelAt(x, y) + 1);
    if (!e) return false;
    e.scale *= HAPPEN.prey.size;
    e.r *= HAPPEN.prey.size;
    e.awake = false;
    h.foe = e;
  } else h.box = l.drop('chest1', x, y, 1.3);
  l.happen = h;
  l.lastHappen = k;
  w.ev.push(EV.HAPPEN, x, y, all.indexOf(k));
  return true;
}

/** Olay biter; `won` ödülün alındığını söyler. */
export function finish(w: World, l: Land, won: boolean): void {
  const h = l.happen;
  if (!h) return;
  l.happen = null;
  l.happenT = HAPPEN.every * (0.75 + w.rng.next() * 0.6);
  if (h.box) {
    if (won) h.box.id = 'chest1_x';
    else {
      l.lift(h.box);
      smoke(w, h.x, h.y - 20, 0x2a1030, 8, 1.8);
    }
    l.turn++;
  }
  if (h.kind === 'prey' && h.foe?.active && !won) {
    smoke(w, h.foe.x, h.foe.y - 30, 0x2a1030, 8, 1.8);
    w.enemies.release(h.foe);
  }
  w.ev.push(won ? EV.WON : EV.MISSED, h.x, h.y, ['star', 'prey', 'curse'].indexOf(h.kind));
  if (!won) return;
  w.tally.happens++;
  const lv = l.levelAt(h.x, h.y);
  const k = l.gain(lv);
  const g = l.goldK(lv);
  const coins = h.kind === 'star' ? 8 : 12;
  const hold = HAPPEN.show;
  for (let i = 0; i < coins; i++) dropAt(w, 3, h.x, h.y, Math.ceil(3 * g), 150, 0, hold);
  for (let i = 0; i < HAPPEN.ess; i++)
    dropAt(w, 5, h.x, h.y - 10, (3 + w.rng.next() * 3) * k, 160, w.rng.int(ESS.length), hold);
  for (let i = 0; i < 6; i++) dropGem(w, h.x, h.y, 5 * k, true, 130, hold);
  w.loose(h.x, h.y + 20, h.kind === 'star' ? 'foe' : 'boss', h.kind === 'star' ? FALL.star : 1);
  if (h.kind === 'curse') dropAt(w, 4, h.x + 30, h.y + 20, w.chest(), 40);
}

function star(w: World, l: Land, h: Happening, dt: number): void {
  if (h.acc > 0) {
    if ((h.acc -= dt) > 0) return;
    h.on = true;
    ring(w, h.x, h.y, 300, 0x9ff6ff, 0.6);
    ring(w, h.x, h.y, 190, 0xffffff, 0.4);
    flash(w, h.x, h.y - 20, 6, 0xd8fbff, 0.35);
    sparks(w, h.x, h.y - 20, 0x9ff6ff, 30, 380, 1.5);
    smoke(w, h.x, h.y, 0x3a3450, 10, 2);
    embers(w, h.x, h.y - 20, 20, 90, 0x9ff6ff);
    area(w, h.x, h.y, 150, 60 * w.st.dmg, 0.4);
    w.ev.push(EV.SLAM, h.x, h.y);
    // Işığa üşüşenler: uyanmadan çevresinde gezinirler
    const list = pool(w, l);
    const lv = l.levelAt(h.x, h.y);
    const n = HAPPEN.star.guard + Math.min(8, l.tier);
    for (let i = 0; i < n && w.enemies.count < w.cap; i++) {
      const a = (i / n) * TAU + w.rng.next() * 0.5;
      const R = 130 + w.rng.next() * 110;
      const e = spawnAt(
        w,
        list[i % list.length],
        h.x + Math.cos(a) * R,
        h.y + Math.sin(a) * R * 0.85,
        false,
        1,
        lv,
      );
      if (e) e.awake = false;
    }
    return;
  }
  if (Math.hypot(w.p.x - h.x, w.p.y - h.y) > HAPPEN.star.r) return;
  ring(w, h.x, h.y, 220, 0x9ff6ff, 0.5);
  sparks(w, h.x, h.y - 30, 0xd8fbff, 34, 340, 1.4);
  finish(w, l, true);
}

function curse(w: World, l: Land, h: Happening, dt: number): void {
  const d = Math.hypot(w.p.x - h.x, w.p.y - h.y);
  if (!h.on) {
    if (d > 68) return;
    h.on = true;
    h.t = HAPPEN.curse.hold;
    h.acc = 0.4;
    ring(w, h.x, h.y, HAPPEN.curse.r, 0xb04aff, 0.8);
    smoke(w, h.x, h.y - 20, 0x3a0c58, 10, 2);
    w.ev.push(EV.CURSED, h.x, h.y);
    return;
  }
  if (d > HAPPEN.curse.r) {
    finish(w, l, false);
    return;
  }
  if ((h.acc -= dt) > 0) return;
  h.acc = HAPPEN.curse.gap;
  const list = pool(w, l);
  const lv = l.levelAt(h.x, h.y);
  const n = Math.min(14, HAPPEN.curse.n + Math.floor(l.tier * 0.6));
  const off = w.rng.next() * TAU;
  for (let i = 0; i < n && w.enemies.count < w.cap; i++) {
    const a = off + (i / n) * TAU;
    const R = 300 + w.rng.next() * 60;
    const [x, y] = [h.x + Math.cos(a) * R, h.y + Math.sin(a) * R * 0.86];
    if (!spawnAt(w, list[i % list.length], x, y, false, 1, lv)) break;
    smoke(w, x, y - 14, 0x3a0c58, 2, 1.1);
  }
}

/** Her adımda: gece ve gündüz, olayların zamanı. */
export function stepHappen(w: World, l: Land, dt: number): void {
  const was = l.night;
  l.night = nightAt(w.hunt!.t);
  if (was < 0.5 && l.night >= 0.5) w.ev.push(EV.DUSK, w.p.x, w.p.y);
  else if (was >= 0.5 && l.night < 0.5) w.ev.push(EV.DAWN, w.p.x, w.p.y);
  const h = l.happen;
  if (l.lair.state === 'fight') {
    if (h) finish(w, l, false);
    return;
  }
  if (!h) {
    // Kampta olay başlamaz; sayaç da beklemez ki dönünce hemen bir şey olsun
    if ((l.happenT -= dt) <= 0 && !l.haven && !begin(w, l)) l.happenT = 4;
    return;
  }
  h.t -= dt;
  if (h.kind === 'star') star(w, l, h, dt);
  else if (h.kind === 'curse') curse(w, l, h, dt);
  else if (h.foe) {
    if (h.foe.active) [h.x, h.y] = [h.foe.x, h.foe.y];
    // Peşine düşülen av süre dolunca kaçmaz
    if (h.foe.awake && h.t < 10) h.t = 10;
  }
  if (l.happen !== h || h.t > 0) return;
  // Lanet süresince dayanıldıysa sandık açılır
  finish(w, l, h.kind === 'curse' && h.on);
}

/** Ödüllü canavar devrildi mi (`spoils` sorar) */
export const isPrey = (l: Land, e: Enemy): boolean => l.happen?.kind === 'prey' && l.happen.foe === e;
export const HAPPENS: readonly HappenId[] = ['star', 'prey', 'curse'];
export const nightGain = (l: Land): number => 1 + (DAY.gain - 1) * l.night;
/** Gece başıboş gezenler artar */
export const nightStray = (l: Land): number => HUNT.stray * (1 + (DAY.stray - 1) * l.night);
