/** Shadowfall Arena: tüm denge sayıları burada. */

/**
 * Arayüzün sahnesi (oyun birimi). Dik tutuşta 540x960, yatayda 960x540: yazılar bilgisayarda ve yan tutulan
 * telefonda da okunur kalır. Ekrana göre `ui/view.ts` doldurur.
 */
export const VIEW = { w: 540, h: 960, cx: 270, cy: 480, wide: false };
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

export const LIMITS = { enemies: 260, shots: 160, gems: 260, fx: 420, texts: 36, zones: 96 } as const;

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

/** Diriliş: ışığın indiği, dövüşün sürdüğü an ve sonraki dokunulmazlık (sn); ışığın yarıçapı ve hasarı */
export const RISE = {
  hit: 1.15,
  total: 2.1,
  safe: 4.5,
  r: 560,
  dmg: 260,
  /** Düşmanın canına oranla ek hasar: sürü, boss */
  share: 0.55,
  boss: 0.08,
} as const;
/** Altınla dirilme: koşuda bir kez. Bu saniyeden sonra düşene sorulur; bedeli dayanılan süreyle artar. */
export const SECOND = { from: 40, base: 60, per: 0.4, wait: 8 } as const;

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
/** Silahın ultiye kattığı; kılıçta ultinin kendisi daha sert keser. */
export const ULT_ARM = {
  /** Kılıç: hasar çarpanı */
  sword: 1.25,
  /** Katana: ardından kaç saniye, ne kadar hızlı savurur */
  rage: 5,
  haste: 1.6,
  /** Tırpan: biçilen ruh başına canın payı ve sınırı; boss bir kerede çok verir */
  soul: 0.01,
  boss: 0.08,
  feast: 0.3,
  /** Çekiç: sağ kalan iblis ve boss kaç saniye sersemler */
  daze: 3,
  bossDaze: 1.6,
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
export type Ai =
  | 'chase'
  | 'bat'
  | 'claw'
  | 'horned'
  | 'brute'
  | 'hound'
  | 'wisp'
  | 'wraith'
  | 'guard'
  | 'egg'
  | 'totem'
  | 'gold'
  | 'boss';
export type Attack =
  | 'slam'
  | 'charge'
  | 'ring'
  | 'fan'
  | 'bats'
  | 'fire'
  | 'spiral'
  /** İç içe halkalar hâlinde yükselen taşlar */
  | 'pillars'
  /** Oyuncunun gittiği yere art arda kaya */
  | 'boulder'
  /** Ağ: içinde yavaşlanır */
  | 'web'
  | 'eggs'
  /** Sıçrar, oyuncunun üstüne iner */
  | 'leap'
  /** Peşinden gelen kan küreleri */
  | 'orbs'
  /** Dönen ışın */
  | 'beam'
  /** Kaybolur, başka yerde belirir */
  | 'blink'
  | 'breath'
  | 'howl'
  /** Arka arkaya çizgi boyunca atılma */
  | 'slashes'
  | 'waves'
  /** Gölge ikizler: arenayı kesen çizgiler */
  | 'clones'
  | 'whirl';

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
  /** Art arda kaç hücum daha (öfkeliyken bir fazla) */
  chain?: number;
  /** Boss bu uzaklıkta durur */
  keep?: number;
  /** Yerden biter: kapıdan girmez */
  ground?: boolean;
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
  // Kurt sürüsü: çevrende döner, sırayla atılır
  {
    id: 'hound',
    ai: 'hound',
    r: 15,
    hp: 34,
    spd: 168,
    dmg: 9,
    xp: 2,
    mass: 0.15,
    tall: 50,
    color: 0x8a4ad0,
    group: 3,
  },
  // Kor Kafa: dibine gelir, patlar; yakındaki iblisleri de yakar
  { id: 'wisp', ai: 'wisp', r: 13, hp: 22, spd: 104, dmg: 0, xp: 2, mass: 0.1, tall: 66, color: 0xffa03a },
  // Oburcuk: ölünce üç iblise bölünür
  { id: 'split', ai: 'chase', r: 21, hp: 115, spd: 50, dmg: 14, xp: 4, mass: 0.6, tall: 74, color: 0x9ab83a },
  // Koza: vaktinde kırılmazsa çatlar
  {
    id: 'egg',
    ai: 'egg',
    r: 18,
    hp: 52,
    spd: 0,
    dmg: 0,
    xp: 4,
    mass: 1,
    tall: 50,
    color: 0xe0405a,
    group: 3,
    ground: true,
  },
  // Kan Sunağı: çevresindekileri coşturur
  {
    id: 'totem',
    ai: 'totem',
    r: 20,
    hp: 175,
    spd: 0,
    dmg: 0,
    xp: 9,
    mass: 1,
    tall: 100,
    color: 0xe0203a,
    ground: true,
  },
  // Ağıtçı: silinir, yanında belirir, tırpanını savurur
  {
    id: 'wraith',
    ai: 'wraith',
    r: 15,
    hp: 56,
    spd: 78,
    dmg: 10,
    xp: 3,
    mass: 0.3,
    tall: 92,
    color: 0x3fd6b0,
  },
  // Muhafız: önden gelen darbeyi kalkanıyla karşılar
  {
    id: 'guard',
    ai: 'guard',
    r: 17,
    hp: 105,
    spd: 50,
    dmg: 13,
    xp: 5,
    mass: 0.55,
    tall: 86,
    color: 0x6a8ad8,
  },
  // Hazine iblisi: kaçar, yakalarsan sandık bırakır
  {
    id: 'gold',
    ai: 'gold',
    r: 15,
    hp: 95,
    spd: 150,
    dmg: 0,
    xp: 12,
    mass: 0.35,
    tall: 58,
    color: 0xffc83a,
    gold: 40,
  },
  // Boss canı koşudaki sırasına göre belirlenir (BOSS_HP); buradaki `hp` onun çarpanıdır
  {
    id: 'chainbreaker',
    ai: 'boss',
    r: 44,
    hp: 1,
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
    hp: 0.95,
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
    id: 'golem',
    ai: 'boss',
    r: 48,
    hp: 1.12,
    spd: 46,
    dmg: 20,
    xp: 50,
    mass: 1,
    tall: 160,
    color: 0x4ad8e8,
    gold: 60,
    attacks: ['pillars', 'boulder', 'charge', 'slam', 'pillars', 'boulder'],
    every: 2.1,
    chain: 1,
  },
  {
    id: 'brood',
    ai: 'boss',
    r: 50,
    hp: 1,
    spd: 82,
    dmg: 18,
    xp: 50,
    mass: 1,
    tall: 150,
    color: 0xe0407a,
    gold: 60,
    attacks: ['web', 'leap', 'eggs', 'fan', 'leap', 'web', 'leap'],
    every: 1.9,
  },
  {
    id: 'witch',
    ai: 'boss',
    r: 32,
    hp: 0.85,
    spd: 70,
    dmg: 16,
    xp: 60,
    mass: 1,
    tall: 175,
    color: 0xff2a4a,
    gold: 80,
    attacks: ['orbs', 'blink', 'spiral', 'beam', 'blink', 'ring', 'orbs'],
    every: 1.5,
    keep: 215,
  },
  {
    id: 'cerberus',
    ai: 'boss',
    r: 48,
    hp: 1.05,
    spd: 96,
    dmg: 21,
    xp: 60,
    mass: 1,
    tall: 140,
    color: 0xff8a2a,
    gold: 80,
    attacks: ['charge', 'breath', 'leap', 'howl', 'charge', 'fire', 'breath'],
    every: 1.6,
    chain: 1,
  },
  {
    id: 'twin',
    ai: 'boss',
    r: 20,
    hp: 0.82,
    spd: 150,
    dmg: 15,
    xp: 60,
    mass: 1,
    tall: 112,
    color: 0xb05aff,
    gold: 80,
    attacks: ['slashes', 'waves', 'whirl', 'clones', 'slashes', 'waves'],
    every: 1.1,
    chain: 2,
  },
  {
    id: 'king',
    ai: 'boss',
    r: 40,
    hp: 1,
    spd: 66,
    dmg: 24,
    xp: 90,
    mass: 1,
    tall: 180,
    color: 0xff7a2a,
    gold: 150,
    attacks: ['charge', 'fire', 'spiral', 'slam', 'charge', 'fire', 'ring'],
    every: 1.7,
    chain: 1,
  },
];
export const E = {
  imp: 0,
  bat: 1,
  claw: 2,
  horned: 3,
  brute: 4,
  hound: 5,
  wisp: 6,
  split: 7,
  egg: 8,
  totem: 9,
  wraith: 10,
  guard: 11,
  gold: 12,
  chainbreaker: 13,
  terror: 14,
  golem: 15,
  brood: 16,
  witch: 17,
  cerberus: 18,
  twin: 19,
  king: 20,
} as const;
export type EnemyId = keyof typeof E;
/** Boss'lar: her birinin bir ruhu var */
export const BOSS_IDS = [
  'chainbreaker',
  'golem',
  'brood',
  'terror',
  'witch',
  'cerberus',
  'twin',
  'king',
] as const satisfies readonly EnemyId[];
export type BossId = (typeof BOSS_IDS)[number];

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
  /** Kurt: bu uzaklıkta döner, sırası gelince büzülüp atılır */
  houndR: 165,
  houndWind: 0.4,
  houndLeap: 0.42,
  houndSpd: 520,
  houndCd: 2.7,
  /** Kor Kafa: fitil, patlama */
  wispRange: 58,
  wispFuse: 0.55,
  wispR: 82,
  wispDmg: 17,
  /** Patlamanın iblislere hasarı (oyuncunun hasar çarpanıyla) */
  wispBurn: 60,
  /** Koza: çatlama süresi */
  eggSec: 6.5,
  /** Sunak: coşku yarıçapı, aralığı, süresi */
  totemR: 235,
  totemEvery: 3.4,
  totemSec: 3.2,
  totemHaste: 1.42,
  /** Ağıtçı: silinme, belirme uzaklığı, tırpan */
  wraithRange: 300,
  wraithFade: 0.45,
  wraithNear: 62,
  wraithWind: 0.62,
  wraithR: 84,
  wraithDmg: 15,
  wraithCd: 3.6,
  /** Muhafız: önden gelen hasarın geçen payı, kalkan darbesi */
  guardBlock: 0.18,
  guardRange: 84,
  guardWind: 0.5,
  guardBash: 0.4,
  guardSpd: 300,
  guardCd: 3.1,
  /** Hazine iblisi: kaçışı, görünme aralığı */
  goldSec: 15,
  goldFirst: 62,
  goldEvery: 95,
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
  /** Taş halkaları: iç içe kaç halka, aralarındaki süre */
  pillarN: 3,
  pillarGap: 0.42,
  pillarR: 40,
  pillarDmg: 16,
  boulderN: 4,
  boulderGap: 0.45,
  boulderR: 66,
  boulderDmg: 17,
  webN: 4,
  webR: 74,
  webSec: 6,
  /** Ağın içinde hız */
  webSlow: 0.45,
  eggN: 4,
  leapSec: 0.78,
  leapR: 128,
  leapDmg: 20,
  orbN: 4,
  orbSpd: 128,
  orbTurn: 1.7,
  orbSec: 5,
  orbDmg: 12,
  /** Işın: uyarı, dönme süresi ve açısı, boyu, kalınlığı */
  beamWarn: 0.75,
  beamSec: 2.3,
  beamTurn: 1.15,
  beamLen: 620,
  beamW: 17,
  beamDmg: 17,
  blinkR: 235,
  breathSec: 1.5,
  breathGap: 0.07,
  breathCone: 0.62,
  breathSpd: 290,
  breathLife: 1.05,
  howlN: 3,
  /** Yanan toprak */
  burnR: 30,
  burnSec: 3.2,
  burnDmg: 7,
  /** Ayna Şövalye'nin çizgi kesikleri */
  lineWarn: 0.52,
  lineLen: 330,
  lineW: 30,
  lineDmg: 18,
  cloneN: 5,
  waveN: 3,
  waveSpdE: 330,
  /** Uzun süren dövüşte de öfkelenir: zayıf güçle gelen de dövüşün tamamını görür */
  rageAt: 42,
  /** Canı bunun altına inince hızlanır */
  rage: 0.45,
  rageMul: 1.35,
} as const;

/** Boss'un çağırdığı canavarlar: resimleri onunla birlikte iner */
export const BOSS_KIN: Partial<Record<BossId, readonly EnemyId[]>> = {
  brood: ['egg', 'claw'],
  cerberus: ['hound'],
  terror: ['bat'],
};

/** Sürüdeki görevler: her koşuda bu görevlere başka canavarlar gelir */
export type Role = 'swarm' | 'fast' | 'lunge' | 'shoot' | 'heavy' | 'odd';
export const ROLES: Record<Role, readonly EnemyId[]> = {
  swarm: ['imp'],
  fast: ['bat', 'hound'],
  lunge: ['claw', 'wraith'],
  shoot: ['horned', 'wisp'],
  heavy: ['brute', 'guard'],
  odd: ['split', 'egg', 'totem'],
};
/** Kapıda küçük iblise göre ne kadar az gelir: tehlikesi ve canı yüksek olan seyrek çıkar */
export const SHARE: Partial<Record<EnemyId, number>> = {
  hound: 0.55,
  wisp: 1.35,
  wraith: 0.8,
  guard: 1.25,
  egg: 0.5,
  totem: 0.34,
};
export interface Phase {
  from: number;
  /** Saniyede doğan */
  rate: number;
  mix: Partial<Record<Role, number>>;
}
export const PHASES: readonly Phase[] = [
  { from: 0, rate: 2.3, mix: { swarm: 1 } },
  { from: 18, rate: 3, mix: { swarm: 5, fast: 1 } },
  { from: 45, rate: 3.4, mix: { swarm: 6, fast: 1.1, lunge: 1.2 } },
  { from: 80, rate: 3.8, mix: { swarm: 6, fast: 1.2, lunge: 1.3, shoot: 0.6 } },
  { from: 125, rate: 4.4, mix: { swarm: 6, fast: 1.3, lunge: 1.5, shoot: 0.8, heavy: 0.42, odd: 0.32 } },
  { from: 200, rate: 5.2, mix: { swarm: 6, fast: 1.5, lunge: 2.3, shoot: 1.4, heavy: 0.75, odd: 0.55 } },
  { from: 300, rate: 6.1, mix: { swarm: 5, fast: 1.6, lunge: 2.9, shoot: 1.8, heavy: 1.1, odd: 0.7 } },
  { from: 420, rate: 7, mix: { swarm: 4, fast: 1.8, lunge: 3.3, shoot: 2.2, heavy: 1.6, odd: 0.85 } },
];
/** Bu saniyeden sonra her göreve ikinci bir tür de katılır */
export const SECOND_WIND = 235;
/** Kurtlar bundan önce gelmez: ilk dakika yarasalarındır */
export const WOLF_AT = 50;

export const SPAWN = {
  /** Zamanla can ve hasar artışı */
  hpPerSec: 1 / 95,
  hpLate: 1 / 13_000,
  dmgPerSec: 1 / 300,
  /** Kral devrildikten sonraki sonsuz sürüde hasar giderek hızlanır */
  endless: 480,
  dmgLate: 1 / 9_000,
  ratePerSec: 1 / 420,
  /** Açılış: çevresinden bir halka iblis yükselir (kaçıncı saniyede, kaç tane, uzaklık) */
  wakeAt: 0.4,
  wakeN: 12,
  wakeR: [200, 260],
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
export const BOSS_AT = [120, 270, 430] as const;
/** Sıradaki boss'un canı: ilk, ikinci, Kral */
export const BOSS_HP = [2700, 11000, 25000] as const;
export const BOSS_LOOP = { every: 110, hp: 0.55, wave: 0.4 } as const;
/** İlk iki boss bu havuzlardan gelir; üçüncüsü hep Kral */
export const BOSS_POOL: readonly (readonly BossId[])[] = [
  ['chainbreaker', 'golem', 'brood'],
  ['terror', 'witch', 'cerberus', 'twin'],
];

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
  | 'armor'
  | EvoId;
/** Evrimler: son seviyedeki kart, eşiyle birleşir */
export type EvoId = 'storm' | 'judge' | 'bastion' | 'cyclone' | 'thousand' | 'phantom';
export interface CardDef {
  id: CardId;
  max: number;
  /** Seviye başına etki */
  per: number;
  /** Açıklamada görünen sayı */
  show: number;
  kind: 'blade' | 'rune' | 'body' | 'evo';
  weight?: number;
  /** Evrimin koşulu: son seviyede olması gereken kart ve eşi */
  from?: readonly [CardId, CardId];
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
  { id: 'storm', max: 1, per: 1, show: 8, kind: 'evo', from: ['wave', 'reach'] },
  { id: 'judge', max: 1, per: 1, show: 3, kind: 'evo', from: ['bolt', 'crit'] },
  { id: 'bastion', max: 1, per: 1, show: 5, kind: 'evo', from: ['orbit', 'armor'] },
  { id: 'cyclone', max: 1, per: 1, show: 1, kind: 'evo', from: ['whirl', 'edge'] },
  { id: 'thousand', max: 1, per: 1, show: 6, kind: 'evo', from: ['twin', 'swift'] },
  { id: 'phantom', max: 1, per: 1, show: 1, kind: 'evo', from: ['dash', 'boots'] },
];
/** Evrimlerin eşlerini bulmak kolaylaşsın: başlanmış yolun kartları daha sık çıkar */
export const EVO_PULL = 1.7;
export const EVO = {
  stormN: 8,
  stormDmg: 1.35,
  stormR: 1.3,
  judgeDmg: 1.25,
  judgeR: 1.4,
  judgeHops: 3,
  judgeHop: 200,
  judgeFall: 0.5,
  bastionN: 5,
  bastionR: 124,
  cycloneSec: 2.6,
  cycloneSpd: 92,
  cycloneR: 78,
  cycloneDmg: 0.68,
  cycloneTick: 0.2,
  flurryN: 6,
  flurryGap: 0.05,
  flurryDmg: 0.85,
  riftDelay: 0.2,
  riftW: 50,
  riftDmg: 2.4,
} as const;
export const CARD_INDEX = Object.fromEntries(CARDS.map((c, i) => [c.id, i])) as Record<CardId, number>;
export const CHOICES = 3;
/** Kartları yenileme hakkı: koşu başında, her boss'tan sonra eklenen ve en çok */
export const REROLL = { first: 2, boss: 1, max: 5 } as const;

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
  { id: 'revive', max: 3, per: 1, cost: 900, mul: 3 },
];
export const forgeCost = (i: number, lv: number): number =>
  Math.round((FORGE[i].cost * Math.pow(FORGE[i].mul, lv)) / 5) * 5;
/** Koşu sonu: hayatta kalınan her 10 saniye için altın */
export const GOLD_PER_10S = 1;

// ---------- Ruhlar ----------
/** Bir boss'un ruhu: 1., 3. ve 6. devirişte güçlenir */
export const SOUL_NEED = [1, 3, 6] as const;
export const soulLevel = (kills: number): number => SOUL_NEED.filter((n) => kills >= n).length;
/** Seviyeye göre etkiler (açıklamada {v} ve {w} olarak görünür) */
export const SOULS: Record<BossId, { v: readonly number[]; w?: readonly number[] }> = {
  /** Tam tur düşmanları çeker; daha sert vurur (%) */
  chainbreaker: { v: [20, 35, 50] },
  /** Darbe alınca yer sarsılır (hasar); zırh (%) */
  golem: { v: [120, 190, 280], w: [6, 10, 14] },
  /** Yakındakiler yavaşlar (%) */
  brood: { v: [20, 28, 36] },
  /** Fazladan atılma; dolum hızı (%) */
  terror: { v: [1, 1, 2], w: [10, 20, 30] },
  /** Şu kadar leşte 3 can */
  witch: { v: [14, 11, 8] },
  /** Koşarken ardında ateş (saniyede hasar) */
  cerberus: { v: [12, 18, 26] },
  /** Gölge ikiz: hasarın yüzdesi */
  twin: { v: [40, 55, 75] },
  /** Ulti daha çabuk dolar ve daha sert vurur (%) */
  king: { v: [20, 30, 40] },
};
export const SOUL = {
  pullR: 200,
  quakeR: 175,
  webR: 155,
  trailGap: 0.17,
  trailSec: 1.5,
  trailR: 27,
} as const;

// ---------- Gölge yoldaş ----------
/** Devrilince gölgesi şövalyenin yanında dövüşen boss'lar. Ayna Şövalye'nin ruhu zaten bir gölgedir. */
export const ALLY_IDS = ['chainbreaker', 'golem', 'brood', 'terror', 'witch', 'cerberus', 'king'] as const;
export type AllyId = (typeof ALLY_IDS)[number];
export const isAlly = (id: string): id is AllyId => (ALLY_IDS as readonly string[]).includes(id);
export interface AllyDef {
  /** slam çevresine vurur, dash bir hattı biçer, bolts birkaç hedefe iner, web uzaktan sersemletir, waves hilal salar, breath önünü yakar */
  kind: 'slam' | 'dash' | 'bolts' | 'web' | 'waves' | 'breath';
  /** Hasar katı: ruhun 1., 2. ve 3. seviyesinde */
  dmg: readonly [number, number, number];
  /** Kurulma, vuruş ve dinlenme (sn) */
  wind: number;
  hit: number;
  cd: number;
  /** Etki yarıçapı; bu kadar yaklaşınca saldırır */
  r: number;
  reach: number;
  /** Boss hâline göre boyu */
  size: number;
}
export const ALLIES: Record<AllyId, AllyDef> = {
  chainbreaker: {
    kind: 'slam',
    dmg: [1.3, 1.8, 2.5],
    wind: 0.38,
    hit: 0.42,
    cd: 0.9,
    r: 150,
    reach: 92,
    size: 1,
  },
  golem: {
    kind: 'slam',
    dmg: [1.7, 2.35, 3.2],
    wind: 0.56,
    hit: 0.46,
    cd: 1.6,
    r: 190,
    reach: 112,
    size: 0.84,
  },
  brood: { kind: 'web', dmg: [1.8, 2.5, 3.4], wind: 0.4, hit: 0.42, cd: 1.1, r: 118, reach: 290, size: 0.8 },
  terror: {
    kind: 'dash',
    dmg: [2.4, 3.3, 4.4],
    wind: 0.32,
    hit: 0.3,
    cd: 0.9,
    r: 58,
    reach: 230,
    size: 0.94,
  },
  witch: {
    kind: 'bolts',
    dmg: [0.9, 1.2, 1.7],
    wind: 0.42,
    hit: 0.52,
    cd: 1,
    r: 66,
    reach: 320,
    size: 0.96,
  },
  cerberus: {
    kind: 'breath',
    dmg: [1.05, 1.45, 2],
    wind: 0.38,
    hit: 0.62,
    cd: 1.1,
    r: 62,
    reach: 150,
    size: 0.82,
  },
  king: { kind: 'waves', dmg: [1.1, 1.5, 2.1], wind: 0.4, hit: 0.42, cd: 1, r: 34, reach: 270, size: 0.98 },
};
export const ALLY = {
  /** Taban hasar ve seviye başına artışı (bütün hasar güçleriyle çarpılır) */
  dmg: 30,
  perLv: 2.1,
  /** Yükselme ve batma (sn); koşu başında ve boss'un cesedinden kalkarken bekleme */
  rise: 1.1,
  sink: 0.4,
  first: 0.9,
  wake: 1.3,
  /** Bundan uzakta kalırsa batıp şövalyenin yanından çıkar; hedefi şövalyenin bu kadar yakınında arar */
  leash: 620,
  near: 400,
  spd: 1.25,
  /** Şövalyenin ardındaki yeri */
  back: 82,
  side: 26,
  stun: 0.85,
} as const;

/** Rün sandığı: tek seçim, ya da ikramiye */
export const CHEST = { three: 0.13, five: 0.03 } as const;

// ---------- Kızıl Ay (Kral'dan sonraki zorluk basamakları) ----------
export const MOON = {
  max: 20,
  hp: 0.14,
  rate: 0.05,
  dmg: 0.06,
  gold: 0.12,
  rage: 3,
  heal: 5,
  elite: 7,
} as const;
