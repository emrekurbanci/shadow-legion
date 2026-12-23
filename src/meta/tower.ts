/**
 * Sonsuz Kule kuralları. BAŞKA DOSYA IMPORT ETMEZ: liderlik tablosunu denetleyen
 * `scripts/board.ts` de aynı sayıları kullanır (GitHub Actions'ta derlemeden çalışır).
 */
export const TOWER = {
  /** Bir diyar kaç kat sürer; son katında o diyarın lordu bekler */
  section: 10,
  /** Kulenin büyük hedefi; sonrası da devam eder */
  goal: 100,
  /** Kat geçince ve lord yenince dolan can (azami canın oranı) */
  healFloor: 0.03,
  healBoss: 0.35,
  /** Sahada az düşman varsa doğma hızı bu kata kadar çıkar: güçlü oyuncu daha hızlı tırmanır */
  rushMax: 2.4,
  rushBelow: 45,
  /** Bir diyar bitince sahanın boşaldığı an (sn) */
  gateSec: 1.2,
  /** Lordun hasar çarpanı (normal düşmanlara göre) */
  bossDmg: 0.6,
  /** Lord bu kadar sn yaşarsa dalga yeniden yoğunlaşmaya başlar */
  enrageAt: 40,
  enrageSec: 45,
} as const;

export const isBossFloor = (f: number): boolean => f % TOWER.section === 0;
/** Kaçıncı diyar (0'dan) */
export const sectionOf = (f: number): number => Math.floor((f - 1) / TOWER.section);
/** Katı geçmek için öldürülecek düşman (lord katlarında 0: lordu yenmek gerekir) */
export const floorNeed = (f: number): number => (isBossFloor(f) ? 0 : Math.round(Math.min(90, 18 + f * 2.2)));
/** Kattaki boynuzlu şövalye sayısı */
export const floorElites = (f: number): number =>
  isBossFloor(f) || f < 7 ? 0 : f < 25 ? (f % 3 === 0 ? 1 : 0) : f < 45 ? 1 : 2;
/** Katın dalga karışımı, bölümün hangi saniyesine denk */
export const floorTime = (f: number): number => (f - 1) * 8.5;
export const towerHp = (f: number): number => (1 + 0.045 * (f - 1)) * Math.pow(1.028, f - 1);
export const towerDmg = (f: number): number => (1 + 0.035 * (f - 1)) * Math.pow(1.012, f - 1);
/** Lordun canı, bölüm sonundaki hâline oranla */
export const towerBossHp = (f: number): number => 0.12 * towerHp(f) * (1 + 0.01 * f);

/** Avcı rütbeleri: en yüksek kata göre (her lord bir rütbe) */
export const RANKS = [
  { id: 'E', from: 1, color: 0xb9ad9c },
  { id: 'D', from: 11, color: 0x7bd88f },
  { id: 'C', from: 21, color: 0x5fb4ff },
  { id: 'B', from: 31, color: 0xc77dff },
  { id: 'A', from: 41, color: 0xffb347 },
  { id: 'S', from: 51, color: 0xff5470 },
  { id: 'SS', from: 71, color: 0xffe066 },
] as const;

export function rankOf(floor: number): number {
  let r = 0;
  for (let i = 0; i < RANKS.length; i++) if (floor >= RANKS[i].from) r = i;
  return r;
}
