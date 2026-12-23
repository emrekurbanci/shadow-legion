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

export function metaBonus(s: SaveData): MetaBonus {
  return {
    hp: talentValue(s, 'hp') + gearValue(s, 'armor'),
    dmgPct: (talentValue(s, 'dmg') + gearValue(s, 'weapon')) / 100,
    spdPct: talentValue(s, 'spd') / 100,
    army: talentValue(s, 'army'),
    resChance: (talentValue(s, 'rise') + gearValue(s, 'ring')) / 100,
    shadePct: talentValue(s, 'shade') / 100,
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
}
export interface RunReward {
  gold: number;
  items: Item[];
  souls: number;
  /** Bu koşuyla açılan bölüm (yoksa -1) */
  unlocked: number;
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
    // Sonraki bölümlerde nadir parça ihtimali artar
    const up = 0.12 + r.chapter * 0.2;
    const rarity = rnd() < up ? (rnd() < up * 0.4 ? 2 : 1) : 0;
    items.push(giveItem(s, rarity, rnd));
  }

  const c = s.chapters;
  c.best[r.chapter] = Math.max(c.best[r.chapter], Math.floor(r.time));
  let souls = 0;
  let unlocked = -1;
  if (r.won) {
    s.general = true;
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
  s.stats.runs++;
  s.stats.kills += r.kills;

  rollQuestDay(s, now);
  const p = s.daily.progress;
  p.kills += r.kills;
  p.raised += r.raised;
  if (r.miniboss) p.minibosses++;
  return { gold, items, souls, unlocked };
}

/** Koşu başında: varsa General'i kullanır. */
export function takeGeneral(s: SaveData): boolean {
  const had = s.general;
  s.general = false;
  return had;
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
