import type { SpriteId } from './art/sprites';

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
  /** Testlerin kullandığı adım */
  step: 1 / 60,
  /** Tek adımda en fazla ilerlenecek süre; daha yavaş kareler bölünür */
  maxStep: 1 / 40,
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
  texts: 20,
} as const;

// ---------- Kahraman ----------
export const PLAYER = {
  r: 14,
  hp: 120,
  spd: 155,
  magnet: 85,
  invSec: 0.7,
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
  // Elektrik alanı: kahramanın çevresine sürekli hasar
  auraBaseR: 74,
  auraPerLvR: 13,
  auraBaseDmg: 5,
  auraPerLvDmg: 3,
  auraTick: 0.4,
  // Fırtına: ekrandaki rastgele düşmanlara yıldırım
  stormCdBase: 2.6,
  stormCdPerLv: 0.25,
  stormBaseDmg: 26,
  stormPerLvDmg: 10,
  stormR: 46,
  /** Yıldırım yalnızca ekranda görünen düşmanlara düşer (yarım genişlik/yükseklik) */
  stormHalfW: 250,
  stormHalfH: 420,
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
  healChance: 0.03,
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
export type EnemyAi = 'chase' | 'ranged' | 'kamikaze' | 'boss';
export type ShadowKind = 'soldier' | 'archer' | 'brute' | 'general';

/** Boss saldırıları: ışınsal mermi yağmuru + haber verilen hücum. */
export interface BossDef {
  final: boolean;
  volleyCd: number;
  volleyN: number;
  volleySpd: number;
  volleyDmg: number;
  chargeCd: number;
  /** Hücumdan önce kırmızı yanıp durduğu süre (oyuncunun kaçma payı) */
  windup: number;
  chargeSec: number;
  chargeSpd: number;
}

export interface EnemyDef {
  id: string;
  /** art/sprites.ts içindeki karakter */
  spr: SpriteId;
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
  /** Ekran büyütmesi (sanat pikseli başına oyun birimi) */
  scale: number;
  /** Sprite'ın sabit renk tonu */
  tint?: number;
  range?: number;
  shootCd?: number;
  projSpd?: number;
  projDmg?: number;
  explodeR?: number;
  /** Aynı anda kaç tane doğar (sürü) */
  group?: number;
  split?: { child: string; n: number };
  boss?: BossDef;
  /** Zamanla can ölçeği uygulansın mı */
  noScale?: boolean;
}

/** Oyunda doğabilen 6 düşman tipi (ghoulet, bölünen düşmanın yavrusudur). */
export const ENEMY_DEFS: EnemyDef[] = [
  {
    id: 'runner',
    spr: 'imp',
    scale: 2,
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
    spr: 'brute',
    scale: 2,
    r: 24,
    hp: 120,
    spd: 42,
    dmg: 16,
    xp: 8,
    ai: 'chase',
    resurrect: 'normal',
    shadow: 'brute',
  },
  {
    id: 'ranged',
    spr: 'caster',
    scale: 2,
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
    spr: 'ghoul',
    scale: 2,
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
    spr: 'warlord',
    scale: 2.5,
    r: 28,
    hp: 260,
    spd: 58,
    dmg: 18,
    xp: 20,
    ai: 'chase',
    resurrect: 'elite',
    shadow: 'brute',
    hitstop: true,
  },
  {
    id: 'kamikaze',
    spr: 'bat',
    scale: 2,
    r: 9,
    hp: 8,
    spd: 150,
    dmg: 11,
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
    spr: 'ghoul',
    scale: 1.25,
    r: 8,
    hp: 8,
    spd: 92,
    dmg: 4,
    xp: 1,
    ai: 'chase',
    resurrect: 'none',
    shadow: 'soldier',
  },
  // 2:30 — Mezar Bekçisi (mini-boss): yenilince güçlü bir gölge olarak dirilir
  {
    id: 'miniboss',
    spr: 'warlord',
    scale: 3.5,
    tint: 0xff9a9a,
    r: 34,
    hp: 1800,
    spd: 52,
    dmg: 16,
    xp: 30,
    ai: 'boss',
    resurrect: 'elite',
    shadow: 'brute',
    hitstop: true,
    noScale: true,
    boss: {
      final: false,
      volleyCd: 4.5,
      volleyN: 8,
      volleySpd: 130,
      volleyDmg: 7,
      chargeCd: 7,
      windup: 0.9,
      chargeSec: 0.6,
      chargeSpd: 300,
    },
  },
  // 5:00 — Gece Lordu (final boss): yenilince General olur
  {
    id: 'boss',
    spr: 'boss',
    scale: 3,
    r: 42,
    hp: 9500,
    spd: 50,
    dmg: 20,
    xp: 60,
    ai: 'boss',
    resurrect: 'none',
    shadow: 'general',
    hitstop: true,
    noScale: true,
    boss: {
      final: true,
      volleyCd: 3.6,
      volleyN: 14,
      volleySpd: 140,
      volleyDmg: 9,
      chargeCd: 6,
      windup: 0.85,
      chargeSec: 0.75,
      chargeSpd: 340,
    },
  },
];

export const ENEMY_INDEX: Record<string, number> = Object.fromEntries(ENEMY_DEFS.map((d, i) => [d.id, i]));

export const RUN = {
  minibossAt: 150,
  /** Koşu süresi: final boss bu saniyede gelir, yenilince koşu kazanılır. */
  bossAt: 300,
  /** Boss sahnedeyken normal dalganın yoğunluğu */
  bossWaveMul: 0.35,
  /** Zaferden sonra General'in dirilişini izleme süresi */
  victorySec: 3.2,
} as const;

export const SPAWN = {
  /** Oyuncudan doğma halkasının yarıçapı (ekran köşegeninin biraz dışı). */
  ring: 600,
  /** Bu uzaklığın ötesindeki düşman sessizce silinir. */
  despawn: 1100,
  /** Zamanla can ölçeği: hp * (1 + t * hpPerSec) */
  hpPerSec: 1 / 130,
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
  { from: 0, rate: 1.9, mix: { runner: 1 } },
  { from: 15, rate: 3.0, mix: { runner: 3, splitter: 1 } },
  { from: 35, rate: 4.0, mix: { runner: 3, splitter: 2, kamikaze: 0.6 } },
  { from: 60, rate: 4.8, mix: { runner: 4, splitter: 2, ranged: 0.7, kamikaze: 0.7 } },
  { from: 95, rate: 5.6, mix: { runner: 4, splitter: 2, ranged: 1.2, tank: 0.6, kamikaze: 0.8 } },
  { from: 140, rate: 6.2, mix: { runner: 4, splitter: 2.5, ranged: 1.3, tank: 1, kamikaze: 1 } },
  { from: 200, rate: 6.9, mix: { runner: 4, splitter: 3, ranged: 1.6, tank: 1.3, kamikaze: 1.1 } },
  { from: 260, rate: 7.6, mix: { runner: 4, splitter: 3, ranged: 1.8, tank: 1.7, kamikaze: 1.2 } },
];

// ---------- Gölge ordusu ----------
export interface ShadowDef {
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
  soldier: { r: 10, hp: 50, dmg: 9, spd: 135, atkCd: 0.6, aggro: 170 },
  brute: { r: 15, hp: 170, dmg: 20, spd: 95, atkCd: 0.85, aggro: 150 },
  archer: {
    r: 9,
    hp: 26,
    dmg: 8,
    spd: 120,
    atkCd: 0.95,
    aggro: 260,
    range: 210,
    arrowSpd: 380,
  },
  general: { r: 26, hp: 900, dmg: 45, spd: 125, atkCd: 0.7, aggro: 230 },
};

/** Gölge kopyasının, düşman hâline göre boyutu */
export const SHADOW_SCALE = { big: 0.75, general: 0.6 } as const;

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
  explodeBaseR: 64,
  explodePerLvR: 10,
  explodeBaseDmg: 28,
  explodePerLvDmg: 16,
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
  | 'aura'
  | 'storm'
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
  { id: 'aura', cat: 'hero', icon: 'ϟ', max: 5, effects: { aura: 1 }, disp: 1, weight: 1.5 },
  { id: 'storm', cat: 'hero', icon: '☇', max: 5, effects: { storm: 1 }, disp: 1, weight: 1.5 },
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
  lowEnemyCap: 200,
  /** Kare süresi ortalaması bu değeri (ms) `windowSec` boyunca aşarsa düşük kaliteye geçilir */
  slowFrameMs: 20,
  windowSec: 2,
} as const;

/** Elit/boss ölümündeki kısa donma (sn). Vuruşlarda YOK: ordu saniyede onlarca kez vurur, oyun kasıyor gibi görünür. */
export const HITSTOP_KILL = 0.06;
