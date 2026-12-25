import type { ArenaId } from './arenas';
import type { BossId, EnemyId } from './config';

/** Açık Dünya: diyarların görünüşü, canavarları ve bütün denge sayıları. */
export type BiomeId = 'garden' | 'keep' | 'sky' | 'ash';

/**
 * Eşyalar: [çarpışma yarıçapı, gölge yarıçapı, uzun mu]. Uzun olanın arkasına geçilince saydamlaşır.
 * Adlar `assets/lands/props.json` ile aynıdır.
 */
export const PROPS = {
  sakura1: [15, 62, 1],
  sakura2: [13, 50, 1],
  green1: [14, 56, 1],
  bush1: [0, 40, 0],
  bush2: [0, 32, 0],
  bamboo: [30, 46, 1],
  rock1: [32, 40, 0],
  rock2: [20, 26, 0],
  torii: [0, 0, 1],
  pillar1: [30, 38, 1],
  pillar2: [30, 40, 0],
  ruin1: [34, 0, 1],
  ruin2: [28, 0, 0],
  graves: [22, 30, 0],
  statue1: [30, 38, 1],
  dead1: [14, 30, 1],
  night1: [14, 56, 1],
  banner1: [12, 18, 1],
  column1: [30, 38, 1],
  column2: [30, 40, 0],
  arch1: [0, 0, 1],
  crystal1: [24, 30, 0],
  crystal2: [18, 22, 0],
  statue2: [30, 38, 1],
  white1: [14, 60, 1],
  spire1: [38, 46, 1],
  rock3: [30, 38, 0],
  dead2: [14, 30, 1],
  ribs1: [0, 0, 1],
  skull1: [36, 44, 0],
  cage1: [12, 16, 1],
  red1: [14, 58, 1],
  banner2: [12, 18, 1],
  camp1: [30, 0, 0],
  gate1: [0, 0, 1],
  chest1: [22, 30, 0],
  chest1_x: [22, 30, 0],
  spring1: [54, 60, 0],
  altar1: [34, 44, 1],
  altar1_x: [34, 44, 1],
  tent1: [66, 80, 1],
} as const;
export type PropId = keyof typeof PROPS;

/** Bir köşe: ortasına göre eşyalar ve ışıklar. `w` ne sıklıkta çıktığı. */
export interface Corner {
  w: number;
  items: readonly (readonly [PropId, number, number])[];
  lamps?: readonly (readonly [number, number])[];
}
export interface Biome {
  id: BiomeId;
  /** Müzik, ışık, uçuşan yaprak ve köz bu arenadan */
  arena: ArenaId;
  /** Sürüler: her sürü bunlardan birinin karışımı (ağırlık: kaç tane) */
  packs: readonly Partial<Record<EnemyId, number>>[];
  /** İkinci turdan (beşinci diyardan) sonra katılanlar */
  late: readonly Partial<Record<EnemyId, number>>[];
  /** Mührün şampiyonu olabilecekler */
  chiefs: readonly EnemyId[];
  corners: readonly Corner[];
  /** Boşluklara serpilenler */
  bits: readonly PropId[];
  /** Mührün ve inin çevresine dizilen anıtlar */
  marks: readonly PropId[];
  /** Zemindeki koyu ve açık lekeler */
  spots: readonly [dark: number, light: number, alpha: number];
  /** Haritadaki zemin rengi */
  map: number;
}

export const BIOMES: Record<BiomeId, Biome> = {
  garden: {
    id: 'garden',
    arena: 'garden',
    packs: [
      { imp: 7 },
      { imp: 4, bat: 4 },
      { imp: 5, claw: 2 },
      { bat: 7 },
      { split: 2, imp: 3 },
      { claw: 4 },
    ],
    late: [{ hound: 5 }, { wraith: 3, imp: 4 }, { brute: 2, bat: 5 }],
    chiefs: ['claw', 'split', 'claw'],
    corners: [
      {
        w: 4,
        items: [
          ['sakura1', -150, -90],
          ['sakura2', 120, -140],
          ['sakura1', 60, 120],
          ['bush1', -60, 20],
          ['bush2', 200, 60],
          ['rock2', -210, 90],
        ],
      },
      {
        w: 3,
        items: [
          ['green1', -170, -70],
          ['green1', 150, 50],
          ['bush1', 0, -140],
          ['rock1', -30, 130],
          ['bush1', 210, -150],
        ],
      },
      {
        w: 2,
        items: [
          ['bamboo', -170, -90],
          ['bamboo', -30, -130],
          ['bamboo', 110, -80],
          ['rock2', 190, 70],
          ['bush1', -120, 90],
        ],
        lamps: [[20, 60]],
      },
      {
        w: 1.6,
        items: [
          ['torii', 0, -70],
          ['rock1', -230, -90],
          ['sakura2', 230, -130],
          ['bush2', -190, 70],
        ],
        lamps: [
          [-150, 10],
          [150, 10],
        ],
      },
      {
        w: 3,
        items: [
          ['bush1', -120, -60],
          ['bush2', 90, 40],
          ['rock2', 170, -130],
        ],
      },
    ],
    bits: ['bush1', 'bush2', 'rock2', 'bush1'],
    marks: ['rock1', 'sakura2', 'rock1', 'bamboo'],
    spots: [0x1d5a3a, 0xd8f27a, 0.2],
    map: 0x3f8f4a,
  },
  keep: {
    id: 'keep',
    arena: 'keep',
    packs: [
      { imp: 5, claw: 2 },
      { claw: 4, bat: 3 },
      { wraith: 3, imp: 3 },
      { guard: 2, imp: 4 },
      { horned: 3, imp: 3 },
      { bat: 8 },
    ],
    late: [{ brute: 2, claw: 3 }, { wisp: 6 }, { hound: 5, wraith: 1 }],
    chiefs: ['guard', 'wraith', 'horned'],
    corners: [
      {
        w: 3,
        items: [
          ['pillar1', -190, -120],
          ['pillar2', -50, -130],
          ['pillar1', 90, -120],
          ['pillar2', 200, -90],
          ['banner1', 20, -190],
        ],
        lamps: [
          [-180, 70],
          [190, 80],
        ],
      },
      {
        w: 2.4,
        items: [
          ['graves', -150, -100],
          ['graves', -10, -90],
          ['graves', 130, -110],
          ['graves', -90, 40],
          ['graves', 60, 50],
          ['dead1', 210, -40],
        ],
        lamps: [[-10, -10]],
      },
      {
        w: 3,
        items: [
          ['ruin1', -70, -110],
          ['ruin2', 160, 50],
          ['pillar2', -200, 90],
          ['dead1', 200, -150],
        ],
      },
      {
        w: 1.8,
        items: [
          ['statue1', -140, -70],
          ['statue1', 140, -70],
          ['night1', -240, -150],
          ['night1', 240, -160],
        ],
        lamps: [[0, -100]],
      },
      {
        w: 2.6,
        items: [
          ['night1', -140, -80],
          ['night1', 130, 30],
          ['dead1', 20, -150],
          ['graves', -30, 90],
        ],
      },
    ],
    bits: ['graves', 'pillar2', 'dead1', 'ruin2'],
    marks: ['statue1', 'pillar1', 'banner1', 'pillar1'],
    spots: [0x0a0a24, 0x7f86ff, 0.22],
    map: 0x3f4278,
  },
  sky: {
    id: 'sky',
    arena: 'sky',
    packs: [
      { guard: 2, imp: 3 },
      { wraith: 4 },
      { wisp: 5 },
      { bat: 9 },
      { brute: 1, imp: 5 },
      { hound: 5 },
      { horned: 3, guard: 1 },
    ],
    late: [{ split: 3, bat: 4 }, { totem: 1, guard: 4 }, { claw: 6 }],
    chiefs: ['guard', 'brute', 'wraith'],
    corners: [
      {
        w: 3,
        items: [
          ['column1', -210, -100],
          ['column1', -70, -100],
          ['column2', 70, -100],
          ['column1', 210, -100],
          ['crystal2', 130, 70],
        ],
      },
      {
        w: 2.4,
        items: [
          ['crystal1', -110, -50],
          ['crystal2', -30, 20],
          ['crystal2', -180, 30],
          ['crystal1', 160, -100],
        ],
      },
      {
        w: 1.8,
        items: [
          ['arch1', 0, -90],
          ['crystal2', -200, 60],
          ['white1', 240, -120],
        ],
        lamps: [
          [-180, 10],
          [180, 10],
        ],
      },
      {
        w: 2,
        items: [
          ['statue2', 0, -80],
          ['white1', -220, -130],
          ['white1', 220, -110],
        ],
        lamps: [
          [-110, 20],
          [110, 20],
        ],
      },
      {
        w: 2.6,
        items: [
          ['white1', -150, -80],
          ['white1', 120, 40],
          ['crystal2', 10, -120],
          ['column2', -60, 110],
        ],
      },
    ],
    bits: ['crystal2', 'column2', 'crystal2'],
    marks: ['column1', 'statue2', 'column1', 'crystal1'],
    spots: [0x5a7fd0, 0xffffff, 0.22],
    map: 0x8fb0e6,
  },
  ash: {
    id: 'ash',
    arena: 'dawn',
    packs: [
      { brute: 2, imp: 4 },
      { wisp: 6 },
      { hound: 6 },
      { horned: 4, claw: 2 },
      { split: 3, wisp: 2 },
      { claw: 5, totem: 1 },
      { guard: 3, horned: 1 },
    ],
    late: [{ wraith: 5 }, { egg: 3, hound: 3 }, { brute: 3, wisp: 3 }],
    chiefs: ['brute', 'horned', 'split'],
    corners: [
      {
        w: 3,
        items: [
          ['spire1', -150, -70],
          ['spire1', 130, -130],
          ['rock3', 10, 90],
          ['rock3', 210, 70],
        ],
      },
      {
        w: 2.4,
        items: [
          ['ribs1', -70, -70],
          ['skull1', 170, 20],
          ['rock3', -210, 110],
        ],
      },
      {
        w: 1.8,
        items: [
          ['cage1', -170, -80],
          ['cage1', 0, -120],
          ['cage1', 170, -70],
          ['banner2', 80, 60],
        ],
        lamps: [[-70, 70]],
      },
      {
        w: 2.4,
        items: [
          ['dead2', -160, -60],
          ['dead2', 30, -140],
          ['dead2', 150, 60],
          ['rock3', -50, 110],
        ],
      },
      {
        w: 2,
        items: [
          ['red1', -140, -80],
          ['red1', 130, 20],
          ['dead2', 210, -150],
        ],
        lamps: [[0, 40]],
      },
    ],
    bits: ['rock3', 'dead2', 'rock3'],
    marks: ['spire1', 'banner2', 'spire1', 'skull1'],
    spots: [0x120a1a, 0xff8a4a, 0.2],
    map: 0x5a4a5c,
  },
};
const CYCLE: readonly BiomeId[] = ['garden', 'keep', 'sky', 'ash'];
export const biomeOf = (tier: number): BiomeId => CYCLE[(tier - 1) % CYCLE.length];

/** Bekçiler: her diyarın kendininki; sekizinciden sonra güçlenerek yeniden dizilirler */
const GUARDS: readonly BossId[] = [
  'chainbreaker',
  'golem',
  'witch',
  'cerberus',
  'brood',
  'terror',
  'twin',
  'king',
];
export const guardOf = (tier: number): BossId => GUARDS[(tier - 1) % GUARDS.length];

/** Avlanan canavarın özü bu altı güçten birine gider; seviyelerinin sonu yoktur */
export const ESS = ['might', 'vigor', 'swift', 'guard', 'keen', 'rune'] as const;
export type EssId = (typeof ESS)[number];
export const ESS_LOOK: Record<EssId, { icon: string; color: number; ink: string }> = {
  might: { icon: 'ic_edge', color: 0xff6a4a, ink: '#ffb09a' },
  vigor: { icon: 'ic_vigor', color: 0xff4a7a, ink: '#ffa8c0' },
  swift: { icon: 'ic_boots', color: 0x6af0a0, ink: '#b4ffd2' },
  guard: { icon: 'ic_armor', color: 0xffc85a, ink: '#ffe2a0' },
  keen: { icon: 'ic_crit', color: 0xffffff, ink: '#ffffff' },
  rune: { icon: 'ic_wave', color: 0xa87aff, ink: '#d8c0ff' },
};
/** Hangi canavar hangi gücü, ne kadar verir */
export const FEED: Record<EnemyId, readonly [EssId, number]> = {
  imp: ['might', 1],
  bat: ['swift', 0.8],
  claw: ['keen', 2],
  horned: ['rune', 2.6],
  brute: ['vigor', 5],
  hound: ['swift', 1.9],
  wisp: ['rune', 1.6],
  split: ['vigor', 4],
  egg: ['vigor', 1.5],
  totem: ['guard', 7],
  wraith: ['keen', 2.6],
  guard: ['guard', 4.4],
  gold: ['might', 14],
  chainbreaker: ['might', 46],
  golem: ['guard', 46],
  brood: ['vigor', 46],
  terror: ['swift', 46],
  witch: ['rune', 46],
  cerberus: ['might', 46],
  twin: ['keen', 46],
  king: ['might', 60],
};
export const feedOf = (id: string): number => ESS.indexOf(FEED[id as EnemyId][0]);

export const HUNT = {
  /** Parça boyu (birim) */
  chunk: 640,
  /** Diyar başına canavar seviyesi */
  perTier: 6,
  /** Kamptan bu kadar uzaklaşınca canavarlar bir seviye güçlenir */
  perLevel: 820,
  /** Seviye başına çarpanlar: can, hasar, öz ve deneyim; altın düz artar */
  hp: 1.17,
  /** İlk seviyedeki can (arenadakinin katı): savuruşa dayanan zincire yem olur */
  hide: 2,
  /** Şövalye kartlarını toplarken (ilk `ripe` seviye) canavarlar da ek can kazanır */
  hpCard: 0.1,
  ripe: 26,
  dmg: 1.135,
  /** İlk seviyedeki hasar (arenadakinin katı) */
  bite: 1.6,
  /** Bekçinin darbeleri buna göre hafiftir: tek hatada düşürmesin */
  guardBite: 0.7,
  gain: 1.16,
  gold: 0.045,
  /** Kamp: içi güvenli, can dolar */
  camp: 250,
  heal: 0.16,
  /** Mühürlerin ve bekçi ininin kampa uzaklığı */
  seals: [1250, 2150, 3000],
  lair: 3800,
  /** Mührün açıklığı; inin açıklığı ve dövüşün çemberi */
  sealR: 300,
  lairR: 900,
  ringR: 840,
  /** İne bu kadar yaklaşınca bekçi uyanır */
  wake: 430,
  /** Bekçinin canı (1. seviyedeki karşılığı) */
  guardHp: 11000,
  /** Bekçi, şövalyenin gücüne göre de sertleşir: dövüş kabaca bu kadar sürsün (sn) */
  guardSec: 42,
  /** İlk diyarlarda kart sayısıyla birlikte artan ek can: diyar başına, en çok */
  guardCard: 1.5,
  guardMax: 9,
  /** Sürüler: parça başına ikinci ve üçüncü sürü olasılığı, yeniden doğma süresi */
  second: 0.75,
  third: 0.35,
  respawn: 50,
  /** Sürünün kalabalığı; başıboş gezenler: saniyede, en çok */
  crowd: 1.9,
  stray: 2.2,
  strayMax: 36,
  /** Uyanma uzaklığı, vazgeçme uzaklığı (yuvasından ve şövalyeden) */
  aggro: 370,
  leash: 1050,
  lose: 620,
  /** Öz seviyesinin bedeli: ilki, seviye başına artış (güce göre çarpan) */
  essBase: 22,
  essMul: 1.16,
  /** Çadırda altınla alınan güç seviyesinin bedeli */
  price: 60,
  priceMul: 1.075,
  /** Deneyim: ilk seviye, başlangıçtaki artış, sonraki üs */
  xpBase: 8,
  xpAdd: 7,
  xpGrow: 110,
  xpMul: 1.16,
  /** Şövalyenin her seviyesi: hasar ve can */
  lvDmg: 1.04,
  lvHp: 1.04,
  /** Güçlerin seviye başına etkisi */
  might: 1.05,
  vigor: 1.035,
  rune: 1.035,
  keen: 0.05,
  /** Gizli sandık, şifa pınarı olasılığı (parça başına) */
  chest: 0.13,
  spring: 0.05,
  chestEvery: 360,
  springEvery: 45,
  springHeal: 0.65,
  /** Pusu: açık alanda arada bir dört yandan gelirler */
  raidFirst: 95,
  raidEvery: 120,
  raidN: 26,
} as const;
/** Gece ve gündüz (sn). Gece öz ve deneyim artar, başıboş gezenler çoğalır, darbeler biraz sertleşir. */
export const DAY = { len: 300, dusk: 12, night: 88, gain: 1.4, stray: 1.7, bite: 1.1 } as const;
/** Dünyada kendiliğinden olanlar: ne zaman, ne kadar uzakta, ne kadar süreyle */
export const HAPPEN = {
  first: 45,
  every: 85,
  far: [560, 880],
  /** Ödüldeki öz tanesi; saçılıp görünsün diye toplanmadan önce geçen süre (sn) */
  ess: 18,
  show: 0.55,
  star: { life: 65, fall: 1.15, guard: 6, r: 74 },
  prey: { life: 95, hp: 3.2, size: 1.25 },
  curse: { life: 80, hold: 20, gap: 3.1, n: 5, r: 560 },
} as const;

/** Gölge zinciri: çeker, küçüğü yutar; ağır olana şövalye uçar */
export const CHAIN = {
  cd: 3.4,
  out: 1650,
  back: 1500,
  range: 390,
  width: 34,
  /** Bir atışta en çok */
  max: 4,
  /** Hasar (savuruşun katı); buna dayanamayan yutulur */
  dmg: 2.3,
  /** Yutulanın özü bu kadar katı; can payı */
  ess: 3,
  heal: 0.035,
  /** Nişan payı (radyan) */
  aim: 0.75,
} as const;

/** Canavarın seviyesine göre can çarpanı */
export const foeHp = (lv: number): number =>
  HUNT.hide * Math.pow(HUNT.hp, lv - 1) * (1 + HUNT.hpCard * Math.min(HUNT.ripe, lv - 1));
/** Bekçinin canı */
export const guardHp = (tier: number): number =>
  HUNT.guardHp *
  Math.pow(HUNT.hp, guardLevel(tier) - 1) *
  Math.min(HUNT.guardMax, 1 + (tier - 1) * HUNT.guardCard);

/** Bu diyarın başlangıç seviyesi */
export const baseLevel = (tier: number): number => 1 + (tier - 1) * HUNT.perTier;
/** Bekçinin seviyesi */
export const guardLevel = (tier: number): number => baseLevel(tier) + HUNT.perTier - 1;
/** Şövalyenin sonraki seviyesine gereken deneyim */
export const huntXp = (lv: number): number =>
  Math.round(HUNT.xpBase + HUNT.xpAdd * (lv - 1) + HUNT.xpGrow * (Math.pow(HUNT.xpMul, lv - 1) - 1));
/** Gücün sonraki seviyesine gereken öz */
export const essNeed = (lv: number): number => HUNT.essBase * Math.pow(HUNT.essMul, lv);

/** Çadırdaki bedel */
export const essPrice = (lv: number): number =>
  Math.round((HUNT.price * Math.pow(HUNT.priceMul, lv)) / 5) * 5;
/** Diyarın sürüleri: ikinci turda yenileri katılır */
export const packsOf = (tier: number): Biome['packs'] => {
  const b = BIOMES[biomeOf(tier)];
  return tier > CYCLE.length ? [...b.packs, ...b.late] : b.packs;
};

/** Kayıttaki av: bütün oturumlarda sürer */
export interface HuntSave {
  lv: number;
  xp: number;
  /** Seçilen kartlar (ad → kaç kez) ve bekleyen seçimler */
  cards: Record<string, number>;
  wait: number;
  /** Güçlerin seviyesi ve birikmiş özü */
  sl: number[];
  ess: number[];
  /** Açılan en uzak diyar, içinde bulunulan diyar, en uzak diyarda kırılan mühürler */
  top: number;
  at: number;
  seals: boolean[];
  kills: number;
  eaten: number;
  t: number;
}
export const newHunt = (): HuntSave => ({
  lv: 1,
  xp: 0,
  cards: {},
  wait: 0,
  sl: ESS.map(() => 0),
  ess: ESS.map(() => 0),
  top: 1,
  at: 1,
  seals: [false, false, false],
  kills: 0,
  eaten: 0,
  t: 0,
});
/** Devrilen bekçilerin ruhları avda hep işler: kaç kez devrildiği */
export function fellGuards(top: number): Partial<Record<BossId, number>> {
  const n: Partial<Record<BossId, number>> = {};
  for (let i = 1; i < top; i++) n[guardOf(i)] = (n[guardOf(i)] ?? 0) + 1;
  return n;
}
