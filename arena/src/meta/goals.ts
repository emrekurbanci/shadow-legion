import type { ArenaId } from '../arenas';
import { ALLY_IDS, BOSS_IDS, E, soulLevel, type AllyId, type BossId, type CardId } from '../config';
import { bladeBit, BLADES } from '../gear';
import type { ModeId } from '../modes';
import type { Save } from '../save';
import type { World } from '../sim/World';

/** Hedeflerin ölçtüğü şey. `best` olanlar tek koşudaki en iyi, ötekiler ömür boyu toplam. */
export type Metric =
  | 'time'
  | 'level'
  | 'combo'
  | 'fury'
  | 'duel'
  | 'moon'
  | 'kills'
  | 'runs'
  | 'bosses'
  | 'souls'
  | 'king'
  | 'elites'
  | 'chests'
  | 'gold'
  | 'evos'
  | 'dash'
  | 'ult'
  | 'torches'
  | 'days'
  /** Açık Dünya: açılan diyar, zincirle yutulan canavar */
  | 'land'
  | 'eaten'
  /** Açık Dünya'da ödülü alınan olay */
  | 'happens'
  /** Gölge yoldaşın biçtiği */
  | 'mate'
  /** Bulunan eşya, yapılan birleştirme */
  | 'items'
  | 'fused'
  /** Bulunan ayrı silah */
  | 'arms';

export interface Reward {
  card?: CardId;
  mode?: ModeId;
  arena?: ArenaId;
  /** İkinci ruh yuvası */
  slot?: boolean;
  gold?: number;
}
export interface Goal {
  id: string;
  m: Metric;
  n: number;
  give: Reward;
}

const g = (m: Metric, n: number, give: Reward): Goal => ({ id: `${m}${n}`, m, n, give });
/** Kabaca kolaydan zora: önce kartlar, modlar ve yerler açılır, sonra altın ve ustalık gelir. */
export const GOALS: readonly Goal[] = [
  g('time', 60, { card: 'orbit' }),
  g('kills', 150, { card: 'bolt' }),
  g('combo', 60, { card: 'twin' }),
  g('bosses', 1, { mode: 'boss' }),
  g('elites', 3, { card: 'whirl' }),
  g('runs', 3, { mode: 'fury' }),
  g('time', 150, { arena: 'sky' }),
  g('level', 12, { card: 'dash' }),
  g('chests', 5, { card: 'regen' }),
  g('souls', 2, { slot: true }),
  g('gold', 1, { gold: 100 }),
  g('evos', 1, { gold: 150 }),
  g('days', 3, { gold: 250 }),
  g('dash', 80, { gold: 120 }),
  g('fury', 600, { gold: 120 }),
  g('duel', 2, { gold: 150 }),
  g('time', 300, { gold: 200 }),
  g('kills', 2500, { gold: 200 }),
  g('king', 1, { arena: 'dawn' }),
  g('combo', 150, { gold: 200 }),
  g('souls', 4, { gold: 250 }),
  g('torches', 60, { gold: 150 }),
  g('ult', 300, { gold: 200 }),
  g('elites', 25, { gold: 200 }),
  g('level', 22, { gold: 250 }),
  g('chests', 30, { gold: 250 }),
  g('gold', 8, { gold: 250 }),
  g('evos', 6, { gold: 300 }),
  g('days', 7, { gold: 700 }),
  g('duel', 5, { gold: 350 }),
  g('fury', 1800, { gold: 300 }),
  g('souls', 6, { gold: 400 }),
  g('time', 480, { gold: 400 }),
  g('moon', 1, { gold: 400 }),
  g('kills', 10000, { gold: 500 }),
  g('duel', 8, { gold: 600 }),
  g('souls', 8, { gold: 600 }),
  g('bosses', 40, { gold: 600 }),
  g('moon', 3, { gold: 800 }),
  g('moon', 6, { gold: 1500 }),
  g('moon', 10, { gold: 3000 }),
  g('moon', 15, { gold: 5000 }),
  g('moon', 20, { gold: 10000 }),
  g('mate', 100, { gold: 150 }),
  g('items', 10, { gold: 150 }),
  g('fused', 1, { gold: 150 }),
  g('arms', 3, { gold: 200 }),
  g('fused', 12, { gold: 400 }),
  g('mate', 1500, { gold: 500 }),
  g('items', 60, { gold: 500 }),
  g('fused', 50, { gold: 1200 }),
  g('arms', 6, { gold: 800 }),
  g('mate', 10000, { gold: 1500 }),
  g('items', 250, { gold: 1500 }),
  g('eaten', 50, { gold: 120 }),
  g('land', 2, { gold: 200 }),
  g('happens', 3, { gold: 150 }),
  g('eaten', 500, { gold: 300 }),
  g('land', 4, { gold: 400 }),
  g('happens', 25, { gold: 500 }),
  g('land', 7, { gold: 700 }),
  g('land', 10, { gold: 1200 }),
  g('happens', 100, { gold: 1500 }),
  g('land', 15, { gold: 2500 }),
];

/** Süren ya da biten koşunun sayıları */
export interface Tally {
  mode: ModeId;
  t: number;
  lv: number;
  combo: number;
  kills: number;
  bosses: number;
  /** Devrilen boss'lar (tekrarlı) */
  fell: BossId[];
  king: boolean;
  moon: number;
  elites: number;
  chests: number;
  gold: number;
  evos: number;
  dash: number;
  ult: number;
  torches: number;
  land: number;
  eaten: number;
  happens: number;
  mate: number;
}
export function tallyOf(w: World): Tally {
  const q = w.tally;
  const fell = BOSS_IDS.flatMap((id) => Array<BossId>(w.byType[E[id]]).fill(id));
  return {
    mode: w.mode,
    t: w.t,
    // Avda seviye bir koşunun değil, bütün avın birikimidir
    lv: w.hunt ? 0 : w.p.lv,
    combo: w.comboBest,
    kills: w.kills,
    bosses: w.bossKills,
    fell,
    king: w.champion,
    moon: w.moon,
    elites: q.elites,
    chests: q.chests,
    gold: q.gold,
    evos: q.evos,
    dash: q.dash,
    ult: q.ult,
    torches: q.torches,
    land: w.hunt?.top ?? 0,
    eaten: q.eaten,
    happens: q.happens,
    mate: w.ally.kills,
  };
}
/** `was`tan bu yana olanlar: uzun süren avda arada bir kayda işlenir. */
export function since(r: Tally, was: Tally | null): Tally {
  if (!was) return r;
  const out = { ...r };
  for (const k of [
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
    out[k] -= was[k];
  const old = [...was.fell];
  out.fell = r.fell.filter((id) => {
    const i = old.indexOf(id);
    if (i >= 0) old.splice(i, 1);
    return i < 0;
  });
  return out;
}

/** Hedefin şu anki değeri; `r` süren koşu (kayda henüz işlenmemiş). */
export function valueOf(m: Metric, s: Save, r?: Tally): number {
  const { stat } = s;
  switch (m) {
    case 'time':
      return Math.max(s.best.t, r?.mode === 'war' ? r.t : 0);
    case 'level':
      return Math.max(s.best.lv, stat.lv, r?.lv ?? 0);
    case 'combo':
      return Math.max(s.best.combo, stat.combo, r?.combo ?? 0);
    case 'fury':
      return Math.max(s.rec.fury, r?.mode === 'fury' ? r.kills : 0);
    case 'duel':
      return Math.max(s.rec.boss.n, r?.mode === 'boss' ? r.bosses : 0);
    case 'moon':
      return Math.max(s.moon.won, r?.king ? r.moon : 0);
    case 'souls':
      return BOSS_IDS.filter((id) => (s.souls[id] ?? 0) > 0 || r?.fell.includes(id)).length;
    case 'king':
      return s.champ + (r?.king ? 1 : 0);
    case 'days':
      return s.days;
    case 'land':
      return Math.max(s.hunt.top, r?.land ?? 0);
    case 'items':
      return s.gear.got;
    case 'fused':
      return s.gear.fused;
    case 'arms':
      return BLADES.filter((id) => s.gear.seen & bladeBit(id)).length;
    case 'runs':
      return s.runs;
    default:
      return stat[m] + (r?.[m] ?? 0);
  }
}

export const doneGoal = (s: Save, id: string): boolean => s.goals.includes(id);
export const reached = (q: Goal, s: Save, r?: Tally): boolean => valueOf(q.m, s, r) >= q.n;

/** Ulaşılmış ama henüz işlenmemiş hedefler */
export const pending = (s: Save, r?: Tally): Goal[] =>
  GOALS.filter((q) => !doneGoal(s, q.id) && reached(q, s, r));

/** Hedefleri kayda işler; toplam altını döner. */
export function claim(s: Save, list: readonly Goal[]): number {
  let gold = 0;
  for (const q of list) {
    if (doneGoal(s, q.id)) continue;
    s.goals.push(q.id);
    gold += q.give.gold ?? 0;
  }
  s.gold += gold;
  return gold;
}

/** Tamamlanmaya en yakın hedefler: önce bir şey açanlar öne çıkar. */
export function nearest(s: Save, n: number): { q: Goal; v: number; k: number }[] {
  return GOALS.filter((q) => !doneGoal(s, q.id) && !(q.m === 'moon' && s.champ < 1))
    .map((q) => {
      const v = Math.min(valueOf(q.m, s), q.n);
      return { q, v, k: v / q.n };
    })
    .filter((x, _, all) => !all.some((y) => y.q.m === x.q.m && y.q.n < x.q.n))
    .sort((a, b) => b.k + (b.q.give.gold ? 0 : 0.18) - (a.k + (a.q.give.gold ? 0 : 0.18)))
    .slice(0, n);
}

// ---------- Gölge yoldaş ----------
/** Videoyla bir koşuluğuna denenen gölge (kayda yazılmaz) */
export const trial: { ally: AllyId | '' } = { ally: '' };
/** Yanında dövüşecek gölge: seçilen, yoksa ruhu en güçlü olan; hiç boss devrilmediyse ya da istenmiyorsa null */
export function allyOf(s: Save): { id: AllyId; lv: number } | null {
  if (s.ally === 'off') return null;
  const lv = (id: AllyId): number => soulLevel(s.souls[id] ?? 0);
  if (s.ally) return { id: s.ally, lv: Math.max(1, lv(s.ally)) };
  const best = ALLY_IDS.reduce((a, b) => (lv(b) > lv(a) ? b : a));
  return lv(best) > 0 ? { id: best, lv: lv(best) } : null;
}

// ---------- Kilitler ----------
const giver = (f: (r: Reward) => boolean): Goal | undefined => GOALS.find((q) => f(q.give));
/** Kartı ya da modu açan hedef; açıksa null */
export const cardLock = (id: CardId, s: Save): Goal | null => {
  const q = giver((r) => r.card === id);
  return q && !doneGoal(s, q.id) ? q : null;
};
export const modeLock = (id: ModeId, s: Save): Goal | null => {
  const q = giver((r) => r.mode === id);
  return q && !doneGoal(s, q.id) ? q : null;
};
export const lockedCards = (s: Save): CardId[] =>
  GOALS.flatMap((q) => (q.give.card && !doneGoal(s, q.id) ? [q.give.card] : []));
/** Kuşanılabilen ruh sayısı */
export const soulSlots = (s: Save): number => (doneGoal(s, 'souls2') ? 2 : 1);
