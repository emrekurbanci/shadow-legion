/** Oyun modları: açık dünya, dalgalara dayan, boss yarışı, üç dakika. */
export type ModeId = 'hunt' | 'war' | 'boss' | 'fury';
export const MODE_IDS: readonly ModeId[] = ['hunt', 'war', 'boss', 'fury'];

/** 3 Dakika: süre dolana kadar en çok iblis. Zorluk saati oyununkinden hızlı akar. */
export const FURY = {
  sec: 180,
  /** Son düzlük: sürü coşar */
  last: 30,
  lastRate: 1.5,
  /** Zorluk saati = from + t * speed */
  from: 25,
  speed: 1.6,
  rate: 1.65,
  xp: 0.6,
  /** Sürü çok kalabalık: tek tek daha hafif vurur */
  dmg: 0.68,
  picks: 3,
  eliteFirst: 18,
  eliteEvery: 17,
  rushFirst: 30,
  rushEvery: 30,
} as const;

/** Boss Yarışı: boss'lar peş peşe; aralarda can toplanan, kart seçilen kısa mola. */
export const DUEL = {
  picks: 4,
  /** İlk boss'a ve sonrakilere kadar mola (sn) */
  first: 3.5,
  rest: 9,
  /** Molada dolan can (en yüksek canın oranı) */
  heal: 0.4,
  /** Boss canı: ilk boss; tur başına artış ve artışın hızlanması (çarpan) */
  hp: 1150,
  hpStep: 1,
  hpGrow: 0.42,
  /** Zorluk saati: sürünün canı ve hasarı */
  from: 40,
  perRound: 104,
  /** Boss dövüşürken gelen küçükler: saniyede, en çok, tur başına artış */
  mobs: 0.75,
  mobsMax: 9,
  mobsStep: 2,
  /** Bu turdan sonra şampiyon korumalar */
  guards: 3,
  xp: 2.6,
} as const;
