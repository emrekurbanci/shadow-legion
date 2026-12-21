/**
 * Gölge Lejyonu — TÜM denge sayıları burada.
 * Oyun mantığı (systems/*) hiçbir sihirli sayı içermez; hepsi bu dosyadan okunur.
 */

// ---------- Görünüm ----------
export const VIEW = { w: 540, h: 960 } as const;

export const PALETTE = {
  bg: 0x0d0a14,
  bg2: 0x1a1424,
  gold: 0xe8b04a,
  blood: 0xc8283c,
  xp: 0x4fd1e8,
  shadow: 0x8b5cf6,
  shadowLight: 0xc4a8ff,
  ink: 0xefe6d6,
  inkDim: 0xb9ad9c,
  panel: 0x1a1424,
  panelEdge: 0x5b4630,
} as const;

export const CSS = {
  bg: '#0d0a14',
  gold: '#e8b04a',
  blood: '#c8283c',
  xp: '#4fd1e8',
  shadow: '#8b5cf6',
  shadowLight: '#c4a8ff',
  ink: '#efe6d6',
  inkDim: '#b9ad9c',
} as const;

export const FONT = {
  title: 'Cinzel, serif',
  body: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
} as const;

// ---------- Simülasyon ----------
export const SIM = {
  step: 1 / 60,
  maxStepsPerFrame: 4,
  /** Level-up anında zaman yavaşlama süresi ve çarpanı. */
  levelUpSlowSec: 0.35,
  levelUpSlowScale: 0.25,
} as const;

/** Havuz kapasiteleri (ekranda aynı anda en fazla bu kadar obje). */
export const LIMITS = {
  enemies: 300,
  shadows: 80,
  shots: 200,
  gems: 300,
  fx: 400,
  texts: 36,
} as const;

// ---------- Kahraman ----------
export const PLAYER = {
  r: 14,
  hp: 100,
  spd: 150,
  magnet: 70,
  invSec: 0.5,
  swordCount: 1,
  swordDmg: 12,
  swordSpd: 2.6,
  swordR: 62,
  swordHitR: 16,
  swordHitCd: 0.1,
  daggerCd: 0.9,
  daggerDmg: 14,
  daggerSpd: 420,
  daggerLife: 1.2,
  daggerPierce: 1,
  daggerRange: 420,
  daggerSpread: 0.18,
  daggerCount: 1,
  novaBaseR: 110,
  novaPerLvR: 25,
  novaBaseDmg: 18,
  novaPerLvDmg: 8,
  novaCdBase: 4.5,
  novaCdPerLv: 0.5,
  novaCdMin: 1.6,
  gemFly: 380,
  gemHealAmount: 30,
  /** level başına gereken XP: base + perLevel*L + quad*L² */
  xpBase: 4,
  xpPerLevel: 3,
  xpQuad: 0.35,
  /** Kristal XP değerleri */
  gemBigValue: 5,
} as const;

export const GEMS = {
  healChance: 0.025,
  healChanceElite: 0.35,
  /** Kristal şu mesafede oyuncuya yapışır (px) */
  pickupR: 6,
  bigThreshold: 5,
} as const;

export const FX = {
  hitSparks: 4,
  killSparks: 6,
  textLife: 0.6,
  /** Düşman/gölge ölümü için en fazla kıvılcım sayısı (düşük kalitede ölçeklenir) */
  maxSparkSpeed: 160,
} as const;

export const JOYSTICK = {
  radius: 60,
  deadzone: 6,
  /** ekranın alt kısmı: y > h*(1-zone) */ zone: 0.6,
} as const;

// ---------- Düşmanlar ----------
export type EnemyAi = 'chase' | 'ranged' | 'kamikaze';
export type ShadowKind = 'soldier' | 'archer' | 'brute';

export interface EnemyDef {
  id: string;
  tex: string;
  r: number;
  hp: number;
  spd: number;
  dmg: number;
  xp: number;
  ai: EnemyAi;
  /** 'normal' | 'elite' | 'none' — diriliş ihtimali sınıfı */
  resurrect: 'normal' | 'elite' | 'none';
  shadow: ShadowKind;
  /** Hit-stop uygulanır mı (elit/boss) */
  hitstop?: boolean;
  scale?: number;
  range?: number;
  shootCd?: number;
  projSpd?: number;
  projDmg?: number;
  explodeR?: number;
  /** Aynı anda kaç tane doğar (sürü) */
  group?: number;
  split?: { child: string; n: number };
  /** Zamanla can ölçeği uygulansın mı */
  noScale?: boolean;
}

/** Oyunda doğabilen 6 düşman tipi (ghoulet, bölünen düşmanın yavrusudur). */
export const ENEMY_DEFS: EnemyDef[] = [
  {
    id: 'runner',
    tex: 'imp',
    r: 10,
    hp: 10,
    spd: 95,
    dmg: 6,
    xp: 1,
    ai: 'chase',
    resurrect: 'normal',
    shadow: 'soldier',
  },
  {
    id: 'tank',
    tex: 'brute',
    r: 24,
    hp: 120,
    spd: 42,
    dmg: 20,
    xp: 8,
    ai: 'chase',
    resurrect: 'normal',
    shadow: 'brute',
  },
  {
    id: 'ranged',
    tex: 'caster',
    r: 11,
    hp: 14,
    spd: 55,
    dmg: 8,
    xp: 2,
    ai: 'ranged',
    resurrect: 'normal',
    shadow: 'archer',
    range: 230,
    shootCd: 2.2,
    projSpd: 170,
    projDmg: 8,
  },
  {
    id: 'splitter',
    tex: 'ghoul',
    r: 14,
    hp: 26,
    spd: 62,
    dmg: 10,
    xp: 2,
    ai: 'chase',
    resurrect: 'normal',
    shadow: 'soldier',
    split: { child: 'ghoulet', n: 2 },
  },
  {
    id: 'elite',
    tex: 'warlord',
    r: 28,
    hp: 260,
    spd: 58,
    dmg: 24,
    xp: 20,
    ai: 'chase',
    resurrect: 'elite',
    shadow: 'brute',
    hitstop: true,
  },
  {
    id: 'kamikaze',
    tex: 'bat',
    r: 9,
    hp: 8,
    spd: 150,
    dmg: 14,
    xp: 1,
    ai: 'kamikaze',
    resurrect: 'none',
    shadow: 'soldier',
    explodeR: 56,
    group: 3,
  },
  // yavru (bölünenden doğar, wave'lerde doğmaz)
  {
    id: 'ghoulet',
    tex: 'ghoul',
    r: 8,
    hp: 8,
    spd: 92,
    dmg: 4,
    xp: 1,
    ai: 'chase',
    resurrect: 'none',
    shadow: 'soldier',
    scale: 0.6,
  },
  // boss (M4'te kullanılacak)
  {
    id: 'boss',
    tex: 'boss',
    r: 38,
    hp: 900,
    spd: 55,
    dmg: 30,
    xp: 60,
    ai: 'chase',
    resurrect: 'none',
    shadow: 'brute',
    hitstop: true,
  },
];

export const ENEMY_INDEX: Record<string, number> = Object.fromEntries(ENEMY_DEFS.map((d, i) => [d.id, i]));

export const SPAWN = {
  /** Oyuncudan doğma halkasının yarıçapı (ekran köşegeninin biraz dışı). */
  ring: 600,
  /** Bu uzaklığın ötesindeki düşman sessizce silinir. */
  despawn: 1100,
  /** Zamanla can ölçeği: hp * (1 + t * hpPerSec) */
  hpPerSec: 1 / 110,
  /** Elit doğma aralığı */
  eliteFirst: 60,
  eliteEvery: 30,
  knockbackSpeed: 260,
  knockbackSec: 0.12,
  /** Çakışma itişi */
  separationMaxNeighbors: 6,
} as const;

export interface WaveDef {
  /** Bu saniyeden itibaren geçerli */
  from: number;
  /** Saniyede doğan düşman sayısı */
  rate: number;
  mix: Record<string, number>;
}

export const WAVES: WaveDef[] = [
  { from: 0, rate: 2.0, mix: { runner: 1 } },
  { from: 15, rate: 3.2, mix: { runner: 3, splitter: 1 } },
  { from: 35, rate: 4.4, mix: { runner: 3, splitter: 2, kamikaze: 1 } },
  { from: 60, rate: 5.6, mix: { runner: 3, splitter: 2, ranged: 1, kamikaze: 1 } },
  { from: 95, rate: 7.0, mix: { runner: 3, splitter: 2, ranged: 2, tank: 1, kamikaze: 1 } },
  { from: 140, rate: 7.6, mix: { runner: 3, splitter: 2, ranged: 2, tank: 2, kamikaze: 2 } },
  { from: 200, rate: 8.6, mix: { runner: 3, splitter: 3, ranged: 3, tank: 2, kamikaze: 2 } },
  { from: 260, rate: 9.6, mix: { runner: 3, splitter: 3, ranged: 3, tank: 3, kamikaze: 2 } },
];

// ---------- Gölge ordusu ----------
export interface ShadowDef {
  tex: string;
  r: number;
  hp: number;
  dmg: number;
  spd: number;
  atkCd: number;
  aggro: number;
  range?: number;
  arrowSpd?: number;
}

export const SHADOW_DEFS: Record<ShadowKind, ShadowDef> = {
  soldier: { tex: 'shadow_soldier', r: 10, hp: 50, dmg: 9, spd: 135, atkCd: 0.6, aggro: 170 },
  brute: { tex: 'shadow_brute', r: 15, hp: 170, dmg: 20, spd: 95, atkCd: 0.85, aggro: 150 },
  archer: {
    tex: 'shadow_archer',
    r: 9,
    hp: 26,
    dmg: 8,
    spd: 120,
    atkCd: 0.95,
    aggro: 260,
    range: 210,
    arrowSpd: 380,
  },
};

export const ARMY = {
  limitStart: 20,
  limitMax: 80,
  resChanceNormal: 0.15,
  resChanceElite: 1.0,
  /** Diriliş duman süresi (bu sürede gölge pasif ve dokunulmaz) */
  smokeSec: 0.4,
  /** Formasyon: Vogel sarmalı, r = ringBase + ringStep*sqrt(i) */
  ringBase: 38,
  ringStep: 15,
  /** Oyuncunun hareketinin ardına formasyon merkezini kaydırma (sn) */
  trailSec: 0.25,
  /** Oyuncudan bu kadar uzaktaki gölge savaşı bırakıp döner */
  leash: 290,
  leashArcher: 330,
  separationR: 22,
  separationForce: 160,
  accel: 7,
  /** Düşmanın gölgeye temas hasarı (düşman.dmg × bu / sn) */
  contactDps: 0.5,
  /** Gölge can yenilenmesi (hp/sn) */
  regen: 1.5,
  /** Güçlendirme: tier başına çarpan, en fazla tier */
  empowerMul: 1.12,
  empowerMaxTier: 6,
  /** Ordu bu sayılara ilk kez ulaşınca "LEJYON N!" */
  milestones: [25, 50, 75],
  /** "Ordu 30+ iken kahraman bonusu" eşiği */
  legionThreshold: 30,
  arrowLife: 0.9,
  arrowPierce: 0,
  explodeBaseR: 44,
  explodePerLvR: 8,
  explodeBaseDmg: 16,
  explodePerLvDmg: 10,
} as const;

// ---------- Level-up kartları ----------
export type CardCategory = 'hero' | 'army';

/** Mods alanları (hepsi toplanır; türetilmiş değerler LevelUp.deriveMods içinde). */
export type ModKey =
  | 'swordCount'
  | 'swordSpdPct'
  | 'swordRadius'
  | 'swordDmgFlat'
  | 'daggerCount'
  | 'daggerRatePct'
  | 'dmgPct'
  | 'moveSpdPct'
  | 'maxHpFlat'
  | 'regen'
  | 'magnetPct'
  | 'nova'
  | 'resChance'
  | 'explode'
  | 'archerChance'
  | 'legionBonusPct'
  | 'armyLimit'
  | 'shadowHpPct'
  | 'shadowDmgPct'
  | 'shadowSpdPct';

export interface CardDef {
  id: string;
  cat: CardCategory;
  icon: string;
  max: number;
  /** Her seviye için eklenen miktar. Tek sayı = her seviyede aynı. */
  effects: Partial<Record<ModKey, number>>;
  /** Açıklamadaki {v} değeri (kullanıcıya gösterilen sayı). */
  disp: number;
  /** Seçilince can dolsun mu */
  heal?: boolean;
  /** Havuzda seçilme ağırlığı (varsayılan 1) */
  weight?: number;
}

export const CARD_MAX_LEVEL = 5;

export const CARDS: CardDef[] = [
  // Kahraman
  { id: 'sword', cat: 'hero', icon: '⚔', max: 5, effects: { swordCount: 1 }, disp: 1 },
  { id: 'whirl', cat: 'hero', icon: '↻', max: 5, effects: { swordSpdPct: 0.25 }, disp: 25 },
  { id: 'orbit', cat: 'hero', icon: '◎', max: 5, effects: { swordRadius: 14, swordDmgFlat: 4 }, disp: 4 },
  { id: 'daggers', cat: 'hero', icon: '➶', max: 5, effects: { daggerCount: 1 }, disp: 1 },
  { id: 'agile', cat: 'hero', icon: '⚡', max: 5, effects: { daggerRatePct: 0.2 }, disp: 20 },
  { id: 'bloodhone', cat: 'hero', icon: '✦', max: 5, effects: { dmgPct: 0.2 }, disp: 20 },
  { id: 'shadowstep', cat: 'hero', icon: '»', max: 5, effects: { moveSpdPct: 0.1 }, disp: 10 },
  { id: 'ironheart', cat: 'hero', icon: '♥', max: 5, effects: { maxHpFlat: 25 }, disp: 25, heal: true },
  { id: 'ancientblood', cat: 'hero', icon: '✚', max: 5, effects: { regen: 1 }, disp: 1 },
  { id: 'soulmagnet', cat: 'hero', icon: '◈', max: 5, effects: { magnetPct: 0.35 }, disp: 35 },
  { id: 'nova', cat: 'hero', icon: '✺', max: 5, effects: { nova: 1 }, disp: 1 },
  // Ordu
  { id: 'rise', cat: 'army', icon: '☠', max: 5, effects: { resChance: 0.05 }, disp: 5, weight: 2 },
  { id: 'boom', cat: 'army', icon: '✹', max: 5, effects: { explode: 1 }, disp: 1 },
  { id: 'archers', cat: 'army', icon: '➹', max: 5, effects: { archerChance: 0.15 }, disp: 15 },
  { id: 'legionpower', cat: 'army', icon: '♛', max: 5, effects: { legionBonusPct: 0.15 }, disp: 15 },
  { id: 'legioncall', cat: 'army', icon: '⚑', max: 5, effects: { armyLimit: 6 }, disp: 6, weight: 3 },
  { id: 'ironshade', cat: 'army', icon: '⛨', max: 5, effects: { shadowHpPct: 0.25 }, disp: 25 },
  { id: 'bloodpact', cat: 'army', icon: '⚔', max: 5, effects: { shadowDmgPct: 0.2 }, disp: 20 },
  { id: 'windshade', cat: 'army', icon: '≋', max: 5, effects: { shadowSpdPct: 0.12 }, disp: 12 },
];

export const LEVELUP = {
  choices: 3,
  /** Üç karttan en az biri ordu kartı olma ihtimali (havuzda varsa). */
  armyPityChance: 0.7,
} as const;

// ---------- Kalite / debug ----------
export const QUALITY = {
  /** Düşük kalite: partikül oranı */
  lowFxFactor: 0.3,
} as const;
