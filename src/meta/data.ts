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
  /** Bölümün özel düşmanı: hangi saniyeden sonra, hangi ağırlıkla */
  extra?: { id: string; from: number; weight: number };
  /** Son boss (ENEMY_DEFS kimliği) */
  boss: string;
  /** Mühür hedefleri: boss'u kaç sn'de, en fazla kaç darbeyle yenmek ve en az kaç gölge toplamak gerekir */
  seal: { sec: number; hits: number; army: number };
  /** Boss halkasına eklenen mermi */
  volleyAdd: number;
  /** Düşmanların renk tonu */
  tint: number;
  bossTint: number;
  ground: {
    /** Zemin deseni: taş, arnavut kaldırımı, çini karo, yıldızlı boşluk */
    style: 'stone' | 'cobble' | 'tile' | 'astral';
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
    boss: 'boss',
    seal: { sec: 20, hits: 2, army: 45 },
    volleyAdd: 0,
    tint: 0xffffff,
    bossTint: 0xffffff,
    ground: {
      style: 'stone',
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
    boss: 'boss',
    seal: { sec: 20, hits: 2, army: 48 },
    volleyAdd: 4,
    tint: 0xd8ffb0,
    bossTint: 0x9dff7a,
    ground: {
      style: 'stone',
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
    boss: 'boss',
    seal: { sec: 25, hits: 3, army: 50 },
    volleyAdd: 8,
    tint: 0xa8dcff,
    bossTint: 0x7fc8ff,
    ground: {
      style: 'stone',
      stones: ['#223044', '#26364c', '#1e2b3d', '#2a3b53'],
      gap: '#121a27',
      light: '#3d5472',
      dark: '#192435',
      moss: '#5f86a8',
      bone: '#a9bccd',
    },
  },
  // Kapılar şehirlerde açılıyor: önce Galata, sonra Kütahya; en sonda Astral Çekirdek
  {
    id: 'galata',
    hp: 2.9,
    dmg: 1.6,
    rate: 1.18,
    gold: 3.4,
    mix: { runner: 0.8, kamikaze: 1.3, ranged: 1.2 },
    extra: { id: 'wraith', from: 15, weight: 2.2 },
    boss: 'boss_fog',
    seal: { sec: 30, hits: 3, army: 55 },
    volleyAdd: 6,
    tint: 0xe4ecff,
    bossTint: 0xffffff,
    ground: {
      style: 'cobble',
      stones: ['#252b3a', '#2a3142', '#212736', '#2f3749'],
      gap: '#11141d',
      light: '#465069',
      dark: '#191e2a',
      moss: '#3d5a63',
      bone: '#3a3630',
    },
  },
  {
    id: 'kiln',
    hp: 3.4,
    dmg: 1.7,
    rate: 1.2,
    gold: 4.6,
    mix: { runner: 0.7, splitter: 0.8, tank: 1.5 },
    extra: { id: 'ember', from: 15, weight: 2.2 },
    boss: 'boss_ember',
    seal: { sec: 35, hits: 4, army: 60 },
    volleyAdd: 6,
    tint: 0xffe2cc,
    bossTint: 0xffffff,
    ground: {
      style: 'tile',
      stones: ['#18223f', '#1b2748', '#151e38', '#1e2b50'],
      gap: '#0b1020',
      light: '#2c4a86',
      dark: '#111830',
      moss: '#1f7f86',
      bone: '#e0662a',
    },
  },
  {
    id: 'astral',
    hp: 3.8,
    dmg: 1.75,
    rate: 1.22,
    gold: 6,
    mix: { runner: 0.7, ranged: 1.4, tank: 1.3 },
    extra: { id: 'star', from: 15, weight: 2.4 },
    boss: 'boss_void',
    seal: { sec: 40, hits: 4, army: 64 },
    volleyAdd: 8,
    tint: 0xe0ccff,
    bossTint: 0xffffff,
    ground: {
      style: 'astral',
      stones: ['#140f2e', '#181238', '#110c27', '#1c1542'],
      gap: '#080514',
      light: '#3a2c78',
      dark: '#0d0920',
      moss: '#6a4bd0',
      bone: '#ffe9a8',
    },
  },
];

/**
 * Çini mühürleri: her bölümde boss'u nasıl yendiğine göre üç mühür kazanılır, her biri kalıcı bonus verir.
 * Rumi = hız, geçme = savunma, çintemani = lejyon. Hedefler bölümün `seal` alanında.
 */
export const SEALS = [
  { id: 'rumi', goal: 'sec', bonus: 'dmg', per: 3 },
  { id: 'gecme', goal: 'hits', bonus: 'hp', per: 10 },
  { id: 'cintemani', goal: 'army', bonus: 'shade', per: 4 },
] as const;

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
  /** Kule: altın çarpanı 1 + kat * bu; en fazla kaç lorda kadar parça */
  towerGoldPerFloor: 0.03,
  towerItemsMax: 4,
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
