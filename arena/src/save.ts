import { ARENA_IDS, type ArenaId } from './arenas';
import {
  BOSS_IDS,
  CARDS,
  ENEMIES,
  FORGE,
  isAlly,
  MOON,
  type AllyId,
  type BossId,
  type ForgeId,
} from './config';
import { haulOf, type Haul } from './meta/away';
import { addDay, claimQuests, DAY_WAR, turnDay, type Quest } from './meta/daily';
import { newBag, parseBag, type Bag, type Item } from './gear';
import { ESS, newHunt, type HuntSave } from './lands';
import { claim, GOALS, pending, soulSlots, type Goal, type Metric, type Tally } from './meta/goals';
import { MODE_IDS, type ModeId } from './modes';
import { store } from './portal';
import { NO_FORGE, type ForgeLevels } from './sim/stats';
import { SUIT_IDS, type SuitId } from './suits';

/** Ömür boyu sayaçlar (kombo ve seviye: bütün modlardaki en iyi) */
const STATS = [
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
  'combo',
  'lv',
] as const;
export type Stat = Record<(typeof STATS)[number], number>;

export interface Save {
  v: 1;
  gold: number;
  forge: ForgeLevels;
  best: { t: number; kills: number; lv: number; combo: number };
  runs: number;
  /** Kızıl Kral kaç kez yenildi */
  champ: number;
  /** Boşsa cihaz dili */
  lang: string;
  sfx: boolean;
  music: boolean;
  shake: boolean;
  buzz: boolean;
  /** Cihaz yavaşsa inilen en yüksek çözünürlük katsayısı (0 = sınır yok) */
  maxK: number;
  /** Açılış filmi izlendi mi */
  film: boolean;
  /** Son seçilen yer ('' = henüz seçmedi) ve mod */
  arena: ArenaId | '';
  mode: ModeId;
  /** Açık Dünya: bütün oturumlarda süren av */
  hunt: HuntSave;
  /** Eşyalar: çanta, kuşanılanlar, yuva seviyeleri */
  gear: Bag;
  /** Giyilen ve alınan kıyafetler */
  suit: SuitId;
  suits: SuitId[];
  /** Öteki modların rekorları: devrilen boss (ve sonuncusunun devrildiği an), 3 dakikada leş */
  rec: { boss: { n: number; t: number }; fury: number };
  stat: Stat;
  /** Boss'lar kaç kez devrildi: ruhların seviyesi buna bakar */
  souls: Partial<Record<BossId, number>>;
  /** Kuşanılan ruhlar */
  worn: BossId[];
  /** Yanında dövüşen gölge; '' seçilmedi (en güçlüsü gelir), 'off' istenmiyor */
  ally: AllyId | '' | 'off';
  /** Tamamlanan hedefler */
  goals: string[];
  /** Görülen canavarlar: yenileri öne alınır */
  seen: string[];
  /** Kızıl Ay: seçili basamak ve Kral'ın devrildiği en yüksek basamak */
  moon: { on: number; won: number };
  /** Hediye alınan gün sayısı */
  days: number;
  /** Son etkinliğin anı (ms): yokken gölgenin avı buradan sayılır */
  left: number;
  day: {
    id: string;
    stat: Partial<Record<Metric, number>>;
    done: boolean[];
    gift: boolean;
    /** Günün Savaşı'nda en uzun dayanma; ödülü alındı mı */
    best: number;
    war: boolean;
    /** Bugün altınla açılan sandık */
    chests: number;
  };
}

const zero = (): Stat => Object.fromEntries(STATS.map((k) => [k, 0])) as Stat;

export const newSave = (): Save => ({
  v: 1,
  gold: 0,
  forge: { ...NO_FORGE },
  best: { t: 0, kills: 0, lv: 0, combo: 0 },
  runs: 0,
  champ: 0,
  lang: '',
  sfx: true,
  music: true,
  shake: true,
  buzz: true,
  maxK: 0,
  film: false,
  arena: '',
  mode: 'war',
  hunt: newHunt(),
  gear: newBag(),
  suit: 'moon',
  suits: [],
  rec: { boss: { n: 0, t: 0 }, fury: 0 },
  stat: zero(),
  souls: {},
  worn: [],
  ally: '',
  goals: [],
  seen: [],
  moon: { on: 0, won: 0 },
  days: 0,
  left: 0,
  day: { id: '', stat: {}, done: [false, false, false], gift: false, best: 0, war: false, chests: 0 },
});

const KEY = 'sfa_save';

/** Eksik ya da bozuk alan oyunu düşürmez: yalnızca türü tutan değer alınır. */
export function parseSave(txt: string | null): Save {
  const s = newSave();
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(txt ?? '') as Record<string, unknown>;
  } catch {
    return s;
  }
  if (typeof raw !== 'object' || raw === null) return s;
  const num = (v: unknown, d: number): number =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : d;
  s.gold = Math.floor(num(raw.gold, 0));
  s.runs = Math.floor(num(raw.runs, 0));
  s.champ = Math.floor(num(raw.champ, 0));
  s.maxK = num(raw.maxK, 0);
  const f = (raw.forge ?? {}) as Record<string, unknown>;
  for (const d of FORGE) s.forge[d.id] = Math.min(d.max, Math.floor(num(f[d.id], 0)));
  const b = (raw.best ?? {}) as Record<string, unknown>;
  for (const k of ['t', 'kills', 'lv', 'combo'] as const) s.best[k] = num(b[k], 0);
  if (typeof raw.lang === 'string') s.lang = raw.lang;
  for (const k of ['sfx', 'music', 'shake', 'buzz', 'film'] as const)
    if (typeof raw[k] === 'boolean') s[k] = raw[k] as boolean;
  s.arena = ARENA_IDS.find((a) => a === raw.arena) ?? s.arena;
  s.mode = MODE_IDS.find((m) => m === raw.mode) ?? s.mode;
  const r = (raw.rec ?? {}) as Record<string, unknown>;
  const rb = (r.boss ?? {}) as Record<string, unknown>;
  s.rec = { boss: { n: Math.floor(num(rb.n, 0)), t: num(rb.t, 0) }, fury: Math.floor(num(r.fury, 0)) };

  const obj = (v: unknown): Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
  const old = raw.stat === undefined;
  if (old) older(s);
  else {
    const st = obj(raw.stat);
    for (const k of STATS) s.stat[k] = num(st[k], 0);
  }
  const so = obj(raw.souls);
  for (const id of BOSS_IDS) if (num(so[id], 0) >= 1) s.souls[id] = Math.floor(num(so[id], 0));
  s.goals = [...new Set(list(raw.goals))].filter((id): id is string => GOALS.some((g) => g.id === id));
  s.seen = [...new Set(list(raw.seen))].filter((id): id is string => ENEMIES.some((e) => e.id === id));
  s.ally = typeof raw.ally === 'string' && (raw.ally === 'off' || isAlly(raw.ally)) ? raw.ally : '';
  s.worn = [...new Set(list(raw.worn))]
    .filter((id): id is BossId => (s.souls[id as BossId] ?? 0) > 0)
    .slice(0, soulSlots(s));
  s.gear = parseBag(raw.gear);
  s.suits = SUIT_IDS.filter((id) => id !== 'moon' && list(raw.suits).includes(id));
  s.suit = s.suits.find((id) => id === raw.suit) ?? 'moon';
  const hu = obj(raw.hunt);
  const h = s.hunt;
  const int = (v: unknown, d: number): number => Math.floor(num(v, d));
  const six = (v: unknown, f: (x: unknown) => number): number[] => ESS.map((_, i) => f(list(v)[i]));
  h.lv = Math.max(1, int(hu.lv, 1));
  h.xp = num(hu.xp, 0);
  h.wait = Math.min(20, int(hu.wait, 0));
  for (const c of CARDS) {
    const n = Math.min(c.max, int(obj(hu.cards)[c.id], 0));
    if (n > 0) h.cards[c.id] = n;
  }
  h.sl = six(hu.sl, (v) => int(v, 0));
  h.ess = six(hu.ess, (v) => num(v, 0));
  h.top = Math.max(1, int(hu.top, 1));
  h.at = Math.max(1, Math.min(h.top, int(hu.at, 1)));
  h.seals = [0, 1, 2].map((i) => list(hu.seals)[i] === true);
  h.kills = int(hu.kills, 0);
  h.eaten = int(hu.eaten, 0);
  h.t = num(hu.t, 0);
  const m = obj(raw.moon);
  s.moon.won = Math.min(MOON.max, Math.floor(num(m.won, 0)));
  s.moon.on = Math.min(moonMax(s), Math.floor(num(m.on, 0)));
  s.days = Math.floor(num(raw.days, 0));
  s.left = num(raw.left, 0);
  const d = obj(raw.day);
  if (typeof d.id === 'string' && /^\d{4}-\d\d-\d\d$/.test(d.id)) {
    const ds = obj(d.stat);
    const done = list(d.done);
    s.day = {
      id: d.id,
      stat: Object.fromEntries(Object.entries(ds).map(([k, v]) => [k, num(v, 0)])),
      done: [0, 1, 2].map((i) => done[i] === true),
      gift: d.gift === true,
      best: num(d.best, 0),
      war: d.war === true,
      chests: Math.floor(num(d.chests, 0)),
    };
  }
  // Eski kayıt: çoktan ulaşılmış hedefler baştan tamam sayılır
  if (old) claim(s, pending(s));
  return s;
}

/** Sayaçlar eklenmeden önceki kayıt: en iyi koşusundan bildiklerimiz sayılır, açık olan kapanmaz. */
function older(s: Save): void {
  if (s.runs === 0) return;
  const { best, champ, rec, stat } = s;
  stat.kills = Math.max(best.kills, rec.fury);
  stat.lv = best.lv;
  stat.combo = best.combo;
  stat.bosses = champ * 3 + (best.t > 150 ? 1 : 0) + rec.boss.n;
  stat.elites = Math.floor(best.t / 48);
  stat.chests = stat.elites + stat.bosses;
}

/** Seçilebilen en yüksek Kızıl Ay basamağı: Kral'dan sonra birincisi, her zaferde bir sonraki */
export const moonMax = (s: Save): number => (s.champ < 1 ? 0 : Math.min(MOON.max, s.moon.won + 1));

export const save: Save = parseSave(store.get(KEY));

/** Menüde sorulana dek açılışta okunan an kalır; sonrasında son etkinlik */
let mark = save.left;
let asked = false;
let haul: Haul | null = null;
/** Oyuncu burada: yokluk sayacı baştan başlar. */
export function touch(now = Date.now()): void {
  if (asked) mark = now;
  save.left = now;
}
export const persist = (): void => {
  touch();
  store.set(KEY, JSON.stringify(save));
};
/** Yokken biriken; alınana (`null` verilene) dek aynı kalır. */
export function awayHaul(now = Date.now()): Haul | null {
  if (haul) return haul;
  haul = haulOf(save, mark, now);
  asked = true;
  mark = now;
  return haul;
}
export const tookHaul = (): void => void (haul = null);

export interface RunResult {
  t: number;
  kills: number;
  lv: number;
  combo: number;
  gold: number;
  champion: boolean;
  mode: ModeId;
  /** Boss Yarışı: devrilen boss ve sonuncusunun devrildiği an */
  bosses: number;
  bossT: number;
  /** 3 Dakika tamamlandı mı */
  done: boolean;
  /** Hedefler ve günlük görevler için sayılar */
  tally?: Tally;
  /** Koşuda görülen canavarlar */
  seen?: readonly string[];
  /** Günün Savaşı mıydı */
  day?: boolean;
  /** Açık Dünya: açılan en uzak diyar, bu oturumda yutulan */
  land?: number;
  eaten?: number;
  /** Bulunan eşyalar */
  loot?: readonly Item[];
}

/** Koşu sonunda açılanlar */
export interface Spoils {
  record: boolean;
  goals: Goal[];
  quests: Quest[];
  /** Hedef, görev ve günün savaşından gelen altın */
  bonus: number;
  /** Bu koşuda ilk kez devrilen ya da seviye atlayan ruhlar */
  souls: { id: BossId; n: number }[];
  /** Kızıl Ay'ın yeni basamağı (0 = yok) */
  moon: number;
}

/**
 * Koşuyu bütün yönleriyle kayda işler: rekor, ruhlar, hedefler, günün görevleri. `more`: aynı av sürüyor,
 * yeni bir koşu sayılmaz.
 */
export function reckon(s: Save, r: RunResult, more = false): Spoils {
  const top = moonMax(s);
  const record = settle(s, r);
  if (more) s.runs--;
  const out: Spoils = { record, goals: [], quests: [], bonus: 0, souls: [], moon: 0 };
  const q = r.tally;
  if (!q) return out;
  const { stat } = s;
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
    stat[k] += q[k];
  stat.lv = Math.max(stat.lv, q.lv);
  stat.combo = Math.max(stat.combo, q.combo);
  for (const id of new Set(q.fell)) {
    const n = (s.souls[id] ?? 0) + q.fell.filter((x) => x === id).length;
    s.souls[id] = n;
    out.souls.push({ id, n });
  }
  // İlk ruh kendiliğinden kuşanılır
  if (s.worn.length === 0 && out.souls.length) s.worn.push(out.souls[0].id);
  for (const id of r.seen ?? []) if (!s.seen.includes(id)) s.seen.push(id);
  if (q.king) s.moon.won = Math.max(s.moon.won, q.moon);
  if (moonMax(s) > top) out.moon = moonMax(s);
  out.goals = pending(s);
  out.bonus += claim(s, out.goals);
  turnDay(s);
  addDay(s, q, more);
  const d = claimQuests(s);
  out.quests = d.list;
  out.bonus += d.gold;
  if (r.day) {
    s.day.best = Math.max(s.day.best, r.t);
    if (!s.day.war && r.t >= DAY_WAR.t) {
      s.day.war = true;
      s.gold += DAY_WAR.gold;
      out.bonus += DAY_WAR.gold;
    }
  }
  return out;
}

/** Koşuyu kayda işler; yeni rekor mu döner. */
export function settle(s: Save, r: RunResult): boolean {
  if (r.mode !== 'war') {
    s.runs++;
    s.gold += r.gold;
    // Avın rekoru, açılan diyardır: ilerlemesiyle birlikte zaten kayıtta
    if (r.mode === 'hunt') return false;
    if (r.mode === 'fury') {
      const old = s.rec.fury;
      s.rec.fury = Math.max(old, r.kills);
      return old > 0 && r.kills > old;
    }
    const old = s.rec.boss;
    const better = r.bosses > old.n || (r.bosses > 0 && r.bosses === old.n && r.bossT < old.t);
    if (better) s.rec.boss = { n: r.bosses, t: r.bossT };
    return better && old.n > 0;
  }
  const record = r.t > s.best.t && s.runs > 0;
  s.runs++;
  s.gold += r.gold;
  if (r.champion) s.champ++;
  s.best.t = Math.max(s.best.t, r.t);
  s.best.kills = Math.max(s.best.kills, r.kills);
  s.best.lv = Math.max(s.best.lv, r.lv);
  s.best.combo = Math.max(s.best.combo, r.combo);
  return record;
}

export type { ForgeId };
