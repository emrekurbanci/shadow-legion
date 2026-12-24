/** Shadowfall Arena: tüm denge sayıları burada. */

export const VIEW = { w: 540, h: 960 } as const;
/** Arenanın iç sınırları (merkezden yarı ölçüler) */
export const ARENA = { hw: 640, hh: 640 } as const;

export const CSS = {
  ink: '#e8ecff',
  dim: '#98a2c6',
  cyan: '#7df3ff',
  gold: '#f0c76a',
  blood: '#ff5a4e',
  violet: '#c79bff',
} as const;

export const LIMITS = { enemies: 260, shots: 160, gems: 260, fx: 420, texts: 36, zones: 48 } as const;

export const PLAYER = {
  r: 13,
  hp: 100,
  spd: 172,
  magnet: 92,
  /** Darbe sonrası dokunulmazlık */
  invSec: 0.6,
  healOrb: 22,
} as const;

/** Ula'nın savuruşu */
export const SLASH = {
  dmg: 21,
  /** İki savuruş arası (sn) */
  cd: 0.66,
  /** Kılıcın yayı geçme süresi */
  dur: 0.15,
  /** Yay (radyan): ~143 derece */
  arc: 2.5,
  reach: 100,
  /** Yayın iki ucunda vuruş payı (radyan) */
  pad: 0.2,
  /** Kaçıncı vuruş tam tur olur */
  combo: 4,
  finDur: 0.24,
  finDmg: 1.5,
  finReach: 1.22,
  /** Hedef aranan ek mesafe */
  seek: 34,
  /** İz süresi (sn): kuyruk kılıcın bu kadar önceki yerine uzanır */
  trail: 0.15,
  crit: 0.05,
  critMul: 2,
  knock: 0.14,
} as const;

export const DASH = { sec: 0.15, spd: 880, cd: 2.8, safe: 0.3, width: 40 } as const;

export const WAVE = { cd: 2.1, dmg: 20, perLv: 7, spd: 430, life: 0.75, r: 34, spread: 0.42 } as const;
export const BOLT = { cd: 2.5, cdPerLv: 0.2, dmg: 34, perLv: 9, r: 50 } as const;
export const ORBIT = { r: 78, spd: 2.7, dmg: 11, perLv: 3, hit: 17, cd: 0.35 } as const;

/** Öldürme kombosu: süre dolmadan devam ederse her eşikte rün patlaması */
export const COMBO = { window: 2.2, first: 30, step: 30, r: 210, dmg: 34, perLv: 3 } as const;

/** Ulti "Uyanış": öldürdükçe dolar. Dünya durur, ekran biçilir, hasar sonda bir anda gelir. */
export const ULT = {
  /** İlk dolum için gereken leş; her kullanımda artar */
  need: 75,
  more: 25,
  /** Göz yakın çekimi, kesiklerin sonu (hasar anı), toplam süre (sn) */
  cutIn: 0.95,
  hit: 1.95,
  total: 2.35,
  cuts: 11,
  dmg: 240,
  perLv: 22,
  /** Boss'un canına oranla ek hasar */
  boss: 0.06,
} as const;

export const XP = { base: 5, per: 3.6, quad: 0.42, fly: 430, big: 5 } as const;

export const DROP = {
  heal: 0.015,
  coin: 0.035,
  /** Meşale: can, altın, kalanı kristal */
  torchHeal: 0.34,
  torchCoin: 0.3,
  relight: 45,
} as const;

/** Meşalelerin yeri */
export const TORCHES: readonly (readonly [number, number])[] = [
  [-250, -210],
  [250, -210],
  [-250, 210],
  [250, 210],
  [-520, -470],
  [520, -470],
  [-520, 0],
  [520, 0],
  [-520, 470],
  [520, 470],
  [0, -500],
  [0, 500],
];

/** Kapılar: konum ve içeri doğru yön */
export const GATES: readonly { x: number; y: number; dx: number; dy: number }[] = [
  { x: -400, y: -ARENA.hh, dx: 0, dy: 1 },
  { x: 0, y: -ARENA.hh, dx: 0, dy: 1 },
  { x: 400, y: -ARENA.hh, dx: 0, dy: 1 },
  { x: -ARENA.hw, y: -240, dx: 1, dy: 0 },
  { x: -ARENA.hw, y: 240, dx: 1, dy: 0 },
  { x: ARENA.hw, y: -240, dx: -1, dy: 0 },
  { x: ARENA.hw, y: 240, dx: -1, dy: 0 },
  { x: -320, y: ARENA.hh, dx: 0, dy: -1 },
  { x: 320, y: ARENA.hh, dx: 0, dy: -1 },
];

// ---------- Sürü ----------
export type Ai = 'chase' | 'bat' | 'claw' | 'horned' | 'brute' | 'boss';
export type Attack = 'slam' | 'charge' | 'ring' | 'fan' | 'bats' | 'fire' | 'spiral';

export interface EnemyDef {
  id: string;
  ai: Ai;
  r: number;
  hp: number;
  spd: number;
  dmg: number;
  xp: number;
  /** Geri tepmeye direnç (0 yok, 1 hiç kıpırdamaz) */
  mass: number;
  /** Çizimin yarı yüksekliği: can barı ve sayılar için */
  tall: number;
  color: number;
  group?: number;
  gold?: number;
  /** Boss saldırı sırası */
  attacks?: Attack[];
  every?: number;
}

export const ENEMIES: readonly EnemyDef[] = [
  { id: 'imp', ai: 'chase', r: 13, hp: 20, spd: 82, dmg: 7, xp: 1, mass: 0, tall: 50, color: 0xe0403a },
  {
    id: 'bat',
    ai: 'bat',
    r: 10,
    hp: 9,
    spd: 158,
    dmg: 5,
    xp: 1,
    mass: 0,
    tall: 34,
    color: 0x97407a,
    group: 4,
  },
  { id: 'claw', ai: 'claw', r: 14, hp: 44, spd: 74, dmg: 12, xp: 2, mass: 0.2, tall: 50, color: 0x6a62a8 },
  { id: 'horned', ai: 'horned', r: 14, hp: 48, spd: 54, dmg: 9, xp: 3, mass: 0.2, tall: 62, color: 0xa33358 },
  {
    id: 'brute',
    ai: 'brute',
    r: 25,
    hp: 210,
    spd: 46,
    dmg: 17,
    xp: 8,
    mass: 0.75,
    tall: 88,
    color: 0x6b7494,
  },
  {
    id: 'chainbreaker',
    ai: 'boss',
    r: 44,
    hp: 2300,
    spd: 58,
    dmg: 18,
    xp: 40,
    mass: 1,
    tall: 160,
    color: 0xa9353a,
    gold: 40,
    attacks: ['slam', 'charge', 'slam', 'ring'],
    every: 2.3,
  },
  {
    id: 'terror',
    ai: 'boss',
    r: 40,
    hp: 5600,
    spd: 74,
    dmg: 20,
    xp: 60,
    mass: 1,
    tall: 165,
    color: 0xff4fb0,
    gold: 80,
    attacks: ['fan', 'charge', 'bats', 'ring', 'charge', 'fan'],
    every: 1.9,
  },
  {
    id: 'king',
    ai: 'boss',
    r: 40,
    hp: 11500,
    spd: 66,
    dmg: 24,
    xp: 90,
    mass: 1,
    tall: 180,
    color: 0xff7a2a,
    gold: 150,
    attacks: ['charge', 'fire', 'spiral', 'slam', 'charge', 'fire', 'ring'],
    every: 1.7,
  },
];
export const E = {
  imp: 0,
  bat: 1,
  claw: 2,
  horned: 3,
  brute: 4,
  chainbreaker: 5,
  terror: 6,
  king: 7,
} as const;
export type EnemyId = keyof typeof E;

export const AI = {
  /** Pençeli: bu uzaklıkta büzülür, sonra atılır */
  clawRange: 175,
  clawWind: 0.45,
  clawLeap: 0.34,
  clawSpd: 440,
  clawCd: 2.6,
  /** Boynuzlu büyücü */
  hornRange: 265,
  hornCd: 3,
  hornShot: 172,
  hornDmg: 8,
  /** Dev: yere vurur */
  bruteRange: 92,
  bruteWind: 0.75,
  bruteR: 104,
  bruteCd: 3.4,
  /** Vurduktan sonra yerde kalakaldığı süre */
  bruteRest: 0.4,
  bruteDmg: 15,
} as const;

export const BOSS = {
  windup: 0.8,
  slamR: 150,
  slamDmg: 20,
  /** Yere vuruştan sonra yayılan halka */
  waveSpd: 330,
  waveR: 430,
  waveDmg: 12,
  chargeSec: 0.62,
  chargeSpd: 560,
  ringN: 18,
  ringSpd: 150,
  fanN: 7,
  fanSpd: 215,
  shotDmg: 10,
  fireN: 7,
  fireWarn: 1,
  fireR: 60,
  fireDmg: 16,
  spiralSec: 2.4,
  spiralGap: 0.12,
  spiralArms: 3,
  spiralTurn: 1.7,
  spiralSpd: 135,
  batsN: 10,
  /** Canı bunun altına inince hızlanır */
  rage: 0.45,
  rageMul: 1.35,
} as const;

export interface Phase {
  from: number;
  /** Saniyede doğan */
  rate: number;
  mix: Partial<Record<EnemyId, number>>;
}
export const PHASES: readonly Phase[] = [
  { from: 0, rate: 1.7, mix: { imp: 1 } },
  { from: 20, rate: 2.5, mix: { imp: 5, bat: 1 } },
  { from: 50, rate: 3.1, mix: { imp: 6, bat: 1.1, claw: 1.2 } },
  { from: 85, rate: 3.7, mix: { imp: 6, bat: 1.2, claw: 1.3, horned: 0.6 } },
  { from: 130, rate: 4.4, mix: { imp: 6, bat: 1.3, claw: 1.7, horned: 0.9, brute: 0.45 } },
  { from: 200, rate: 5.2, mix: { imp: 6, bat: 1.5, claw: 2.6, horned: 1.6, brute: 0.8 } },
  { from: 300, rate: 6.1, mix: { imp: 5, bat: 1.6, claw: 3.2, horned: 2, brute: 1.2 } },
  { from: 420, rate: 7, mix: { imp: 4, bat: 1.8, claw: 3.6, horned: 2.4, brute: 1.7 } },
];

export const SPAWN = {
  /** Zamanla can ve hasar artışı */
  hpPerSec: 1 / 95,
  hpLate: 1 / 70_000,
  dmgPerSec: 1 / 520,
  /** Kral devrildikten sonraki sonsuz sürüde hasar giderek hızlanır */
  endless: 480,
  dmgLate: 1 / 26_000,
  ratePerSec: 1 / 420,
  /** Oyuncuya bundan yakın kapıdan çıkmazlar */
  gateMin: 230,
  /** Baskın: tüm kapılardan aynı anda */
  rushFirst: 75,
  rushEvery: 80,
  rushN: 26,
  /** Şampiyon düşman */
  eliteFirst: 40,
  eliteEvery: 48,
  eliteHp: 6.5,
  eliteScale: 1.38,
  eliteGold: 8,
  knockSpd: 330,
  neighbors: 6,
} as const;

/** Boss takvimi (sn); sonrasında her `loop` saniyede biri güçlenerek döner */
export const BOSSES: readonly { at: number; id: EnemyId }[] = [
  { at: 120, id: 'chainbreaker' },
  { at: 270, id: 'terror' },
  { at: 430, id: 'king' },
];
export const BOSS_LOOP = { every: 110, hp: 0.55, wave: 0.4 } as const;

// ---------- Yükseltme kartları ----------
export type CardId =
  | 'edge'
  | 'crit'
  | 'swift'
  | 'reach'
  | 'twin'
  | 'wave'
  | 'bolt'
  | 'whirl'
  | 'orbit'
  | 'vigor'
  | 'regen'
  | 'boots'
  | 'magnet'
  | 'dash'
  | 'armor';
export interface CardDef {
  id: CardId;
  max: number;
  /** Seviye başına etki */
  per: number;
  /** Açıklamada görünen sayı */
  show: number;
  kind: 'blade' | 'rune' | 'body';
  weight?: number;
}
export const CARDS: readonly CardDef[] = [
  { id: 'edge', max: 5, per: 0.16, show: 16, kind: 'blade' },
  { id: 'crit', max: 5, per: 0.08, show: 8, kind: 'blade' },
  { id: 'swift', max: 5, per: 0.14, show: 14, kind: 'blade' },
  { id: 'reach', max: 5, per: 0.12, show: 12, kind: 'blade' },
  { id: 'twin', max: 3, per: 1, show: 1, kind: 'blade' },
  { id: 'whirl', max: 5, per: 0.25, show: 25, kind: 'blade' },
  { id: 'wave', max: 5, per: 1, show: 1, kind: 'rune', weight: 1.4 },
  { id: 'bolt', max: 5, per: 1, show: 1, kind: 'rune', weight: 1.4 },
  { id: 'orbit', max: 5, per: 1, show: 1, kind: 'rune', weight: 1.2 },
  { id: 'dash', max: 5, per: 0.18, show: 18, kind: 'body' },
  { id: 'vigor', max: 5, per: 22, show: 22, kind: 'body' },
  { id: 'regen', max: 5, per: 0.7, show: 0.7, kind: 'body' },
  { id: 'armor', max: 5, per: 0.07, show: 7, kind: 'body' },
  { id: 'boots', max: 5, per: 0.07, show: 7, kind: 'body' },
  { id: 'magnet', max: 5, per: 0.35, show: 35, kind: 'body' },
];
export const CARD_INDEX = Object.fromEntries(CARDS.map((c, i) => [c.id, i])) as Record<CardId, number>;
export const CHOICES = 3;

// ---------- Kalıcı güçler (Demirhane) ----------
export type ForgeId = 'hp' | 'dmg' | 'crit' | 'armor' | 'spd' | 'magnet' | 'gold' | 'revive';
export const FORGE: readonly { id: ForgeId; max: number; per: number; cost: number; mul: number }[] = [
  { id: 'hp', max: 10, per: 10, cost: 30, mul: 1.42 },
  { id: 'dmg', max: 10, per: 4, cost: 40, mul: 1.45 },
  { id: 'crit', max: 8, per: 2, cost: 45, mul: 1.5 },
  { id: 'armor', max: 8, per: 2, cost: 45, mul: 1.5 },
  { id: 'spd', max: 6, per: 2, cost: 50, mul: 1.6 },
  { id: 'magnet', max: 6, per: 10, cost: 30, mul: 1.5 },
  { id: 'gold', max: 8, per: 8, cost: 60, mul: 1.5 },
  { id: 'revive', max: 1, per: 1, cost: 900, mul: 1 },
];
export const forgeCost = (i: number, lv: number): number =>
  Math.round((FORGE[i].cost * Math.pow(FORGE[i].mul, lv)) / 5) * 5;
/** Koşu sonu: hayatta kalınan her 10 saniye için altın */
export const GOLD_PER_10S = 1;
