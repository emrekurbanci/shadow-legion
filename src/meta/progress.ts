import { weekOf } from '../board/codec';
import { rankOf, sectionOf } from './tower';
import {
  AFK,
  CHAPTERS,
  GEAR_BONUS,
  GEAR_SLOTS,
  LOGIN,
  MERGE_N,
  QUESTS,
  RARITIES,
  REWARD,
  SEALS,
  SOUL_CHEST,
  TALENTS,
  talentCost,
  type GearSlot,
  type TalentId,
} from './data';
import type { SaveData } from './save';

/** Kalıcı bonusların koşuya taşınan hâli (Stats okur). */
export interface MetaBonus {
  hp: number;
  dmgPct: number;
  spdPct: number;
  army: number;
  resChance: number;
  shadePct: number;
  magnetPct: number;
}
export const NO_META: MetaBonus = {
  hp: 0,
  dmgPct: 0,
  spdPct: 0,
  army: 0,
  resChance: 0,
  shadePct: 0,
  magnetPct: 0,
};

export function talentValue(s: SaveData, id: TalentId): number {
  return s.talents[id] * (TALENTS.find((t) => t.id === id)?.per ?? 0);
}

/** Slotun en iyi parçasının nadirliği; yoksa -1. */
export function equipped(s: SaveData, slot: GearSlot): number {
  for (let r = RARITIES - 1; r >= 0; r--) if (s.gear[slot][r] > 0) return r;
  return -1;
}

export function gearValue(s: SaveData, slot: GearSlot): number {
  const r = equipped(s, slot);
  return r < 0 ? 0 : GEAR_BONUS[slot][r];
}

/** `kind` mühründen kaç bölümde kazanıldı */
export function sealCount(s: SaveData, kind: number): number {
  return s.seals.reduce((n, m) => n + ((m >> kind) & 1), 0);
}
const sealValue = (s: SaveData, bonus: (typeof SEALS)[number]['bonus']): number =>
  SEALS.reduce((v, d, i) => (d.bonus === bonus ? v + d.per * sealCount(s, i) : v), 0);

export function metaBonus(s: SaveData): MetaBonus {
  return {
    hp: talentValue(s, 'hp') + gearValue(s, 'armor') + sealValue(s, 'hp'),
    dmgPct: (talentValue(s, 'dmg') + gearValue(s, 'weapon') + sealValue(s, 'dmg')) / 100,
    spdPct: talentValue(s, 'spd') / 100,
    army: talentValue(s, 'army'),
    resChance: (talentValue(s, 'rise') + gearValue(s, 'ring')) / 100,
    shadePct: (talentValue(s, 'shade') + sealValue(s, 'shade')) / 100,
    magnetPct: talentValue(s, 'magnet') / 100,
  };
}

// ---------- Yetenek ----------
export function canBuyTalent(s: SaveData, id: TalentId): boolean {
  const d = TALENTS.find((t) => t.id === id)!;
  return s.talents[id] < d.max && s.gold >= talentCost(s.talents[id]);
}
export function buyTalent(s: SaveData, id: TalentId): boolean {
  if (!canBuyTalent(s, id)) return false;
  s.gold -= talentCost(s.talents[id]);
  s.talents[id]++;
  return true;
}

// ---------- Ekipman ----------
export function canMerge(s: SaveData, slot: GearSlot, r: number): boolean {
  return r < RARITIES - 1 && s.gear[slot][r] >= MERGE_N;
}
export function merge(s: SaveData, slot: GearSlot, r: number): boolean {
  if (!canMerge(s, slot, r)) return false;
  s.gear[slot][r] -= MERGE_N;
  s.gear[slot][r + 1]++;
  return true;
}
export function anyMerge(s: SaveData): boolean {
  return GEAR_SLOTS.some((g) => s.gear[g].some((_, r) => canMerge(s, g, r)));
}

export interface Item {
  slot: GearSlot;
  rarity: number;
}
function giveItem(s: SaveData, rarity: number, rnd: () => number): Item {
  const slot = GEAR_SLOTS[Math.min(GEAR_SLOTS.length - 1, Math.floor(rnd() * GEAR_SLOTS.length))];
  s.gear[slot][rarity]++;
  return { slot, rarity };
}
export function openSoulChest(s: SaveData, rnd: () => number = Math.random): Item | null {
  if (s.souls < SOUL_CHEST.cost) return null;
  s.souls -= SOUL_CHEST.cost;
  return giveItem(s, SOUL_CHEST.rarity, rnd);
}

// ---------- Koşu sonu ----------
export interface RunSummary {
  chapter: number;
  time: number;
  kills: number;
  raised: number;
  miniboss: boolean;
  won: boolean;
  /** Mühürler için: son boss kaç sn'de yenildi, dövüşte yenen darbe, en büyük ordu */
  bossSec?: number;
  bossHits?: number;
  army?: number;
}
/** Kule koşusu: düşülen kat ve o kata çıkılan saniye */
export interface TowerSummary {
  floor: number;
  floorAt: number;
  time: number;
  kills: number;
  raised: number;
  /** false: test botu/hata ayıklama koşusu; altın verir ama rekor ve sıralama sayılmaz */
  ranked: boolean;
}
export interface RunReward {
  gold: number;
  items: Item[];
  souls: number;
  /** Bu koşuyla açılan bölüm (yoksa -1) */
  unlocked: number;
  /** Yeni kazanılan mühürler (bit maskesi) */
  seals: number;
  /** Kule: yeni rekor mu, yeni rütbe (yoksa -1) */
  record: boolean;
  rank: number;
}

/** Sonraki bölümlerde ve üst katlarda nadir parça ihtimali artar. */
function rollRarity(up: number, rnd: () => number): number {
  if (rnd() >= up) return 0;
  if (rnd() >= up * 0.4) return 1;
  return rnd() < up - 0.7 ? 3 : 2;
}

function countRun(s: SaveData, kills: number, raised: number, now: number): void {
  s.stats.runs++;
  s.stats.kills += kills;
  rollQuestDay(s, now);
  s.daily.progress.kills += kills;
  s.daily.progress.raised += raised;
}

/** Yenilen bir lordun mühür koşullarından tutanlar (bit maskesi). */
export function sealsFor(chapter: number, r: Pick<RunSummary, 'bossSec' | 'bossHits' | 'army'>): number {
  const g = CHAPTERS[chapter].seal;
  return (
    ((r.bossSec ?? Infinity) <= g.sec ? 1 : 0) |
    ((r.bossHits ?? Infinity) <= g.hits ? 2 : 0) |
    ((r.army ?? 0) >= g.army ? 4 : 0)
  );
}

export function applyRun(
  s: SaveData,
  r: RunSummary,
  now = Date.now(),
  rnd: () => number = Math.random,
): RunReward {
  const ch = CHAPTERS[r.chapter];
  const base =
    r.kills * REWARD.goldPerKill +
    r.time * REWARD.goldPerSec +
    (r.miniboss ? REWARD.goldMiniboss : 0) +
    (r.won ? REWARD.goldWin : 0);
  const gold = Math.round(base * ch.gold * (1 + talentValue(s, 'gold') / 100));
  s.gold += gold;

  const n = r.won ? REWARD.itemsWin : (r.time >= REWARD.itemMinSec ? 1 : 0) + (r.miniboss ? 1 : 0);
  const items: Item[] = [];
  for (let i = 0; i < n; i++) {
    items.push(giveItem(s, rollRarity(0.12 + r.chapter * 0.2, rnd), rnd));
  }

  const c = s.chapters;
  c.best[r.chapter] = Math.max(c.best[r.chapter], Math.floor(r.time));
  let souls = 0;
  let unlocked = -1;
  let seals = 0;
  if (r.won) {
    seals = sealsFor(r.chapter, r) & ~s.seals[r.chapter];
    s.seals[r.chapter] |= seals;
    s.general = true;
    s.generalOf = r.chapter;
    s.stats.wins++;
    if (!c.cleared[r.chapter]) {
      c.cleared[r.chapter] = true;
      souls = REWARD.firstClearSouls;
      s.souls += souls;
    }
    if (r.chapter + 1 < CHAPTERS.length && c.unlocked < r.chapter + 2) {
      c.unlocked = r.chapter + 2;
      c.selected = r.chapter + 1;
      unlocked = r.chapter + 1;
    }
  }
  countRun(s, r.kills, r.raised, now);
  if (r.miniboss) s.daily.progress.minibosses++;
  return { gold, items, souls, unlocked, seals, record: false, rank: -1 };
}

/** Kule koşusunun sonu: altın, yenilen lord başına parça, ilk kez ulaşılan her diyar için ruh taşı. */
export function applyTower(
  s: SaveData,
  r: TowerSummary,
  now = Date.now(),
  rnd: () => number = Math.random,
): RunReward {
  const t = s.tower;
  const lords = sectionOf(r.floor);
  const base = r.kills * REWARD.goldPerKill + r.time * REWARD.goldPerSec;
  const gold = Math.round(
    base * (1 + r.floor * REWARD.towerGoldPerFloor) * (1 + talentValue(s, 'gold') / 100),
  );
  s.gold += gold;

  const items: Item[] = [];
  const n = lords > 0 ? Math.min(REWARD.towerItemsMax, lords) : r.time >= REWARD.itemMinSec ? 1 : 0;
  for (let i = 0; i < n; i++) items.push(giveItem(s, rollRarity(0.12 + r.floor * 0.012, rnd), rnd));

  countRun(s, r.kills, r.raised, now);
  if (!r.ranked) return { gold, items, souls: 0, unlocked: -1, seals: 0, record: false, rank: -1 };

  const oldRank = rankOf(t.best);
  const souls = Math.max(0, lords - (t.best > 0 ? sectionOf(t.best) : 0));
  s.souls += souls;

  const sec = Math.floor(r.floorAt);
  const better = (floor: number, at: number): boolean => r.floor > floor || (r.floor === floor && sec < at);
  const record = r.floor > t.best;
  if (better(t.best, t.bestSec)) {
    t.best = r.floor;
    t.bestSec = sec;
  }
  const week = weekOf(now);
  if (t.week !== week || better(t.weekBest, t.weekSec)) {
    t.week = week;
    t.weekBest = r.floor;
    t.weekSec = sec;
  }
  t.runs++;
  if (lords > 0) {
    // Yenilen son lord bir sonraki koşuya General olarak gelir
    s.general = true;
    s.generalOf = (lords - 1) % CHAPTERS.length;
  }
  const rank = rankOf(t.best);
  return { gold, items, souls, unlocked: -1, seals: 0, record, rank: rank > oldRank ? rank : -1 };
}

/** Koşu başında: varsa General'i kullanır; hangi bölümün lordu olduğunu döndürür (yoksa -1). */
export function takeGeneral(s: SaveData): number {
  const had = s.general;
  s.general = false;
  return had ? s.generalOf : -1;
}

// ---------- Günlük ----------
/** Yerel takvim günü (gece yarısında değişir). */
export function dayKey(now: number): string {
  const d = new Date(now);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}
export function rollQuestDay(s: SaveData, now: number): void {
  const k = dayKey(now);
  if (s.daily.questDay === k) return;
  s.daily.questDay = k;
  s.daily.progress = { kills: 0, raised: 0, minibosses: 0 };
  s.daily.claimed = QUESTS.map(() => false);
}
export function loginReady(s: SaveData, now: number): boolean {
  return s.daily.lastLogin !== dayKey(now);
}
/** Seri kaçırılınca sıfırlanmaz: oyuncu bir gün girmedi diye cezalandırılmaz. */
export function claimLogin(s: SaveData, now: number, rnd: () => number = Math.random): Item | null {
  if (!loginReady(s, now)) return null;
  const r = LOGIN[s.daily.streak % LOGIN.length];
  s.daily.lastLogin = dayKey(now);
  s.daily.streak++;
  s.gold += r.gold ?? 0;
  s.souls += r.souls ?? 0;
  return r.rarity !== undefined ? giveItem(s, r.rarity, rnd) : null;
}
export function questReady(s: SaveData, i: number): boolean {
  return !s.daily.claimed[i] && s.daily.progress[QUESTS[i].stat] >= QUESTS[i].n;
}
export function claimQuest(s: SaveData, i: number): boolean {
  if (!questReady(s, i)) return false;
  s.daily.claimed[i] = true;
  s.gold += QUESTS[i].gold;
  return true;
}

// ---------- AFK sandığı ----------
export function afkGold(s: SaveData, now: number): number {
  const h = Math.min(AFK.maxHours, Math.max(0, now - s.afkSince) / 3_600_000);
  if (h * 60 < AFK.minMinutes) return 0;
  return Math.floor(h * AFK.goldPerHour * s.chapters.unlocked);
}
export function claimAfk(s: SaveData, now: number): number {
  const g = afkGold(s, now);
  if (g <= 0) return 0;
  s.gold += g;
  s.afkSince = now;
  return g;
}

/** Ana menüdeki kırmızı noktalar */
export const badge = {
  talents: (s: SaveData): boolean => TALENTS.some((t) => canBuyTalent(s, t.id)),
  gear: (s: SaveData): boolean => anyMerge(s) || s.souls >= SOUL_CHEST.cost,
  rewards: (s: SaveData, now: number): boolean =>
    loginReady(s, now) ||
    afkGold(s, now) > 0 ||
    (s.daily.questDay === dayKey(now) && QUESTS.some((_, i) => questReady(s, i))),
};
