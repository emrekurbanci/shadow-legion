/**
 * Anonim oyun sayaçları: oyun artırır, `scripts/stats.ts` okuyup rapor yazar.
 * Bu dosya BAŞKA DOSYA IMPORT ETMEZ: GitHub Actions onu derlemeden doğrudan Node ile çalıştırır.
 * Kimlik, isim, IP ya da cihaz numarası gönderilmez; yalnızca aşağıdaki sayaçlara +1 eklenir.
 */
export const COUNTER_API = 'https://abacus.jasoncameron.dev';
export const NS_LIVE = 'golge-lejyonu-h4vq7t';
export const NS_TEST = 'golge-lejyonu-h4vq7t-test';

/** Bir oturumun geçtiği dakikalar: oyuncular nerede bırakıyor? */
export const MINUTES = [1, 2, 3, 5, 8, 12, 20, 30] as const;
/** Bir cihazın bitirdiği koşu sayısı basamakları */
export const RUN_STEPS = [1, 2, 3, 5, 10, 20] as const;
/** Ölüm zamanı: 0-1 dk, 1-2 dk … 5 dk ve sonrası (boss) */
export const DEATH_BUCKETS = 6;
export const CHAPTER_COUNT = 6;
/** Sonsuz Kule'de ulaşılan kat basamakları */
export const TOWER_STEPS = [5, 10, 20, 30, 40, 50, 60, 80, 100] as const;
/** config.ts ENEMY_DEFS ile aynı (testte denetlenir) */
export const KILLER_IDS = [
  'runner',
  'tank',
  'ranged',
  'splitter',
  'elite',
  'kamikaze',
  'ghoulet',
  'miniboss',
  'boss',
  'wraith',
  'ember',
  'star',
  'boss_fog',
  'boss_ember',
  'boss_void',
] as const;
export const LANG_IDS = ['en', 'tr', 'es', 'it', 'fr', 'zh', 'ja', 'ko', 'hi'] as const;
/** Paylaşılan linkin sonuna ?k=whatsapp gibi eklenir */
export const SOURCE_IDS = [
  'whatsapp',
  'instagram',
  'tiktok',
  'shorts',
  'discord',
  'reddit',
  'meydan',
] as const;

export const K = {
  player: 'oyuncu',
  session: 'oturum',
  minute: 'dakika',
  back1: 'donus-1gun',
  back2: 'donus-2-6gun',
  back7: 'donus-7gun',
  touch: 'cihaz-dokunmatik',
  mouse: 'cihaz-fare',
  lag: 'kasma',
  /** Kurulum denemesi: GitHub'ın sayaçlara ulaşabildiğini gösterir */
  setup: 'kurulum',
  sessionMin: (m: number): string => `sure-${m}dk`,
  runStep: (n: number): string => `kosu-${n}`,
  start: (c: number): string => `b${c + 1}-basla`,
  death: (c: number): string => `b${c + 1}-olum`,
  win: (c: number): string => `b${c + 1}-zafer`,
  quit: (c: number): string => `b${c + 1}-yarim`,
  deathMin: (c: number, m: number): string => `b${c + 1}-olum-${m}dk`,
  towerStart: 'kule-basla',
  towerDeath: 'kule-olum',
  towerQuit: 'kule-yarim',
  towerStep: (n: number): string => `kule-${n}kat`,
  /** Sıralama tablosuna adını yazan */
  boardJoin: 'tablo-katilan',
  challenge: 'meydan-okuma',
  killer: (id: string): string => `katil-${id}`,
  lang: (l: string): string => `dil-${l}`,
  source: (s: string): string => `kaynak-${s}`,
} as const;

const chapters = Array.from({ length: CHAPTER_COUNT }, (_, c) => c);

/** Önce yalnızca bunlar okunur; hiçbiri değişmediyse gerisi okunmaz (ücretsiz servisi yormayalım). */
export const GATE_KEYS: string[] = [
  K.player,
  K.session,
  K.minute,
  K.lag,
  K.setup,
  K.towerStart,
  ...chapters.map(K.start),
];

export const DETAIL_KEYS: string[] = [
  K.back1,
  K.back2,
  K.back7,
  K.touch,
  K.mouse,
  ...MINUTES.map(K.sessionMin),
  ...RUN_STEPS.map(K.runStep),
  ...chapters.flatMap((c) => [
    K.death(c),
    K.win(c),
    K.quit(c),
    ...Array.from({ length: DEATH_BUCKETS }, (_, m) => K.deathMin(c, m)),
  ]),
  K.towerDeath,
  K.towerQuit,
  ...TOWER_STEPS.map(K.towerStep),
  K.boardJoin,
  K.challenge,
  ...KILLER_IDS.map(K.killer),
  ...LANG_IDS.map(K.lang),
  ...SOURCE_IDS.map(K.source),
];
