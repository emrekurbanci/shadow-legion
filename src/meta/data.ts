/** Kalıcı ilerlemenin tüm denge sayıları (koşu içi sayılar config.ts'te). */

export type TalentId = 'hp' | 'dmg' | 'spd' | 'army' | 'rise' | 'shade' | 'magnet' | 'gold';

export interface TalentDef {
  id: TalentId;
  icon: string;
  max: number;
  /** Seviye başına etki (yüzdeler tam sayı: 4 = %4) */
  per: number;
}

export const TALENTS: TalentDef[] = [
  { id: 'hp', icon: '♥', max: 10, per: 10 },
  { id: 'dmg', icon: '✦', max: 10, per: 5 },
  { id: 'army', icon: '⚑', max: 10, per: 2 },
  { id: 'rise', icon: '☠', max: 10, per: 1 },
  { id: 'shade', icon: '♛', max: 10, per: 6 },
  { id: 'spd', icon: '»', max: 10, per: 2 },
  { id: 'magnet', icon: '◈', max: 10, per: 8 },
  { id: 'gold', icon: '●', max: 10, per: 8 },
];

export function talentCost(level: number): number {
  return Math.round((80 * Math.pow(1.42, level)) / 10) * 10;
}

export const GEAR_SLOTS = ['weapon', 'armor', 'ring'] as const;
export type GearSlot = (typeof GEAR_SLOTS)[number];
export const RARITY_COLORS = [0xb9ad9c, 0x5fb4ff, 0xc77dff, 0xffb347, 0xff5470] as const;
export const RARITIES = RARITY_COLORS.length;
/** Nadirlik başına etki: silah hasar %, zırh can, yüzük diriliş şansı % */
export const GEAR_BONUS: Record<GearSlot, readonly number[]> = {
  weapon: [8, 16, 30, 48, 75],
  armor: [15, 30, 55, 90, 140],
  ring: [2, 4, 7, 11, 16],
};
export const MERGE_N = 3;
/** Ruh taşıyla açılan sandık */
export const SOUL_CHEST = { cost: 3, rarity: 2 } as const;

export interface ChapterDef {
  id: string;
  hp: number;
  dmg: number;
  rate: number;
  gold: number;
  /** Dalga karışımına çarpan (tip bazında) */
  mix: Record<string, number>;
  /** Boss halkasına eklenen mermi */
  volleyAdd: number;
  /** Düşmanların renk tonu */
  tint: number;
  bossTint: number;
  ground: {
    stones: string[];
    gap: string;
    light: string;
    dark: string;
    moss: string;
    bone: string;
  };
}

export const CHAPTERS: ChapterDef[] = [
  {
    id: 'dungeon',
    hp: 1,
    dmg: 1,
    rate: 1,
    gold: 1,
    mix: {},
    volleyAdd: 0,
    tint: 0xffffff,
    bossTint: 0xffffff,
    ground: {
      stones: ['#231c33', '#272038', '#20192e', '#2a223d'],
      gap: '#130e1d',
      light: '#342b4a',
      dark: '#1a1427',
      moss: '#2f4230',
      bone: '#6f6780',
    },
  },
  {
    id: 'swamp',
    hp: 1.7,
    dmg: 1.3,
    rate: 1.12,
    gold: 1.6,
    mix: { splitter: 1.8, kamikaze: 1.5, runner: 0.8 },
    volleyAdd: 4,
    tint: 0xd8ffb0,
    bossTint: 0x9dff7a,
    ground: {
      stones: ['#1a2a1e', '#1d3022', '#17261b', '#213526'],
      gap: '#0d1710',
      light: '#2b4430',
      dark: '#132017',
      moss: '#4d7a35',
      bone: '#7d8468',
    },
  },
  {
    id: 'frost',
    hp: 2.3,
    dmg: 1.45,
    rate: 1.15,
    gold: 2.4,
    mix: { ranged: 1.9, tank: 1.6, runner: 0.8 },
    volleyAdd: 8,
    tint: 0xa8dcff,
    bossTint: 0x7fc8ff,
    ground: {
      stones: ['#223044', '#26364c', '#1e2b3d', '#2a3b53'],
      gap: '#121a27',
      light: '#3d5472',
      dark: '#192435',
      moss: '#5f86a8',
      bone: '#a9bccd',
    },
  },
];

export const REWARD = {
  goldPerKill: 1 / 14,
  goldPerSec: 0.3,
  goldMiniboss: 40,
  goldWin: 200,
  /** Parça düşmesi için en az süre (sn) */
  itemMinSec: 60,
  itemsWin: 3,
  /** Bir bölüm ilk kez geçilince */
  firstClearSouls: 2,
} as const;

/** 7 günlük giriş ödülü */
export const LOGIN: { gold?: number; rarity?: number; souls?: number }[] = [
  { gold: 100 },
  { gold: 150 },
  { rarity: 1 },
  { gold: 250 },
  { souls: 1 },
  { gold: 400 },
  { souls: 3 },
];

export type QuestStat = 'kills' | 'raised' | 'minibosses';
export const QUESTS: { stat: QuestStat; n: number; gold: number }[] = [
  { stat: 'kills', n: 1500, gold: 100 },
  { stat: 'raised', n: 80, gold: 120 },
  { stat: 'minibosses', n: 2, gold: 150 },
];

export const AFK = { goldPerHour: 22, maxHours: 8, minMinutes: 10 } as const;
