import { Rng } from '../../../src/systems/Rng';
import { ARENA_IDS, type ArenaId } from '../arenas';
import { CARDS, type CardId } from '../config';
import type { Save } from '../save';
import type { Mods } from '../sim/World';
import type { Metric, Tally } from './goals';

/** Günün kuralları: biri kolaylaştırır, biri zorlaştırır. */
export const TWISTS = {
  swift: { foeSpd: 1.18, gold: 1.4 },
  horde: { rate: 1.45, foeHp: 0.72 },
  giant: { foeHp: 1.55, rate: 0.75, xp: 1.4 },
  glass: { dmg: 1.7, foeDmg: 1.55 },
  greed: { goblin: 0.35, gold: 1.25 },
  champ: { elite: 0.45 },
  dry: { heal: 0.25, dmg: 1.25 },
  awake: { ult: 2.2 },
  sage: { xp: 1.5 },
} as const satisfies Record<string, Partial<Mods>>;
export type TwistId = keyof typeof TWISTS;
const HARD: TwistId[] = ['swift', 'horde', 'giant', 'glass', 'dry', 'champ'];
const EASY: TwistId[] = ['greed', 'awake', 'sage'];

export interface Quest {
  m: Metric;
  n: number;
  gold: number;
}
/** Kolay, orta, zor: her gün her satırdan bir görev */
const QUESTS: readonly (readonly Quest[])[] = [
  [
    { m: 'runs', n: 2, gold: 50 },
    { m: 'kills', n: 300, gold: 60 },
    { m: 'torches', n: 10, gold: 50 },
    { m: 'dash', n: 20, gold: 60 },
    { m: 'eaten', n: 20, gold: 60 },
  ],
  [
    { m: 'elites', n: 3, gold: 80 },
    { m: 'chests', n: 4, gold: 80 },
    { m: 'combo', n: 90, gold: 80 },
    { m: 'level', n: 14, gold: 80 },
    { m: 'gold', n: 1, gold: 90 },
    { m: 'happens', n: 2, gold: 100 },
  ],
  [
    { m: 'bosses', n: 2, gold: 120 },
    { m: 'evos', n: 1, gold: 130 },
    { m: 'time', n: 240, gold: 120 },
    { m: 'ult', n: 60, gold: 110 },
    { m: 'mate', n: 80, gold: 120 },
  ],
];
/** Üç görev de bitince ek ödül */
export const ALL_QUESTS = 120;
/** Günün Savaşı'nda bu kadar dayanınca gelen ödül (sn, altın) */
export const DAY_WAR = { t: 150, gold: 150 } as const;
/** Giriş hediyesi: yedi basamak, gün atlansa da başa dönmez */
export const GIFTS = [40, 60, 80, 110, 140, 180, 300] as const;

export interface Day {
  id: string;
  seed: number;
  arena: ArenaId;
  twists: [TwistId, TwistId];
  start: [CardId, CardId];
  quests: Quest[];
}

/** Oyuncunun kendi takvimindeki gün */
export function dayId(d = new Date()): string {
  const two = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/** Aynı gün herkes aynı savaşı görür. */
export function dayOf(id: string): Day {
  let h = 2166136261;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const rng = new Rng(h);
  for (let i = 0; i < 4; i++) rng.next();
  const pick = <T>(l: readonly T[]): T => l[rng.int(l.length)];
  const hard = pick(HARD);
  const easy = pick(EASY);
  const pool = CARDS.filter((c) => !c.from && c.kind !== 'body').map((c) => c.id);
  const a = pick(pool);
  const b = pick(pool.filter((c) => c !== a));
  return {
    id,
    seed: h % 1_000_000,
    arena: pick(ARENA_IDS),
    twists: [hard, easy],
    start: [a, b],
    quests: QUESTS.map((l) => pick(l)),
  };
}

export const modsOf = (d: Day): Partial<Mods> => {
  const out: Partial<Record<keyof Mods, number>> = {};
  for (const t of d.twists)
    for (const [k, v] of Object.entries(TWISTS[t]) as [keyof Mods, number][]) out[k] = (out[k] ?? 1) * v;
  return out;
};

/** Gün değiştiyse sayaçları sıfırlar. */
export function turnDay(s: Save, id = dayId()): void {
  if (s.day.id === id) return;
  s.day = { id, stat: {}, done: [false, false, false], gift: false, best: 0, war: false, chests: 0 };
}

const BEST: readonly Metric[] = ['time', 'level', 'combo'];
/** Koşunun sayılarını güne işler. */
export function addDay(s: Save, r: Tally, more = false): void {
  const q = s.day.stat;
  const add = (m: Metric, v: number): void => {
    q[m] = BEST.includes(m) ? Math.max(q[m] ?? 0, v) : (q[m] ?? 0) + v;
  };
  if (!more) add('runs', 1);
  if (r.mode === 'war') add('time', r.t);
  add('level', r.lv);
  for (const m of [
    'combo',
    'kills',
    'bosses',
    'elites',
    'chests',
    'gold',
    'evos',
    'dash',
    'ult',
    'torches',
    'eaten',
    'happens',
    'mate',
  ] as const)
    add(m, r[m]);
}

export const questValue = (s: Save, q: Quest): number => Math.min(q.n, s.day.stat[q.m] ?? 0);

/** Biten görevlerin altınını verir; kazanılanı döner. */
export function claimQuests(s: Save): { gold: number; list: Quest[] } {
  const { quests } = dayOf(s.day.id);
  const list = quests.filter((q, i) => {
    if (s.day.done[i] || questValue(s, q) < q.n) return false;
    s.day.done[i] = true;
    return true;
  });
  let gold = list.reduce((a, q) => a + q.gold, 0);
  if (list.length && s.day.done.every(Boolean)) gold += ALL_QUESTS;
  s.gold += gold;
  return { gold, list };
}

/** Günün hediyesi; alınmışsa 0. */
export function takeGift(s: Save): number {
  if (s.day.gift) return 0;
  s.day.gift = true;
  const v = GIFTS[s.days % GIFTS.length];
  s.days++;
  s.gold += v;
  return v;
}
