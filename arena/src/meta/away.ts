import { soulLevel } from '../config';
import type { Save } from '../save';

/** Oyuncu yokken gölgesi avlanır: altın saatle birikir, dolunca bir de eşya bulur. */
export const AWAY = {
  /** Sayılan en az ve en çok süre (saat) */
  min: 0.5,
  full: 8,
  /** Saatlik altın: taban; rekorun saniyesi, açılan diyar ve ruh seviyesi başına */
  base: 12,
  best: 0.2,
  land: 10,
  soul: 3,
} as const;

export function awayRate(s: Save): number {
  const souls = Object.values(s.souls).reduce((a, n) => a + soulLevel(n), 0);
  return Math.round(
    AWAY.base + Math.min(1200, s.best.t) * AWAY.best + (s.hunt.top - 1) * AWAY.land + souls * AWAY.soul,
  );
}

export interface Haul {
  hours: number;
  gold: number;
  /** Süre doldu: bir de eşya var */
  full: boolean;
}
/** `since`: son etkinlik (ms). İlk koşularında olana, saati geri alana ve erken dönene bir şey yok. */
export function haulOf(s: Save, since: number, now: number): Haul | null {
  const h = (now - since) / 3_600_000;
  if (s.runs < 2 || since <= 0 || !(h >= AWAY.min)) return null;
  const hours = Math.min(AWAY.full, h);
  return { hours, gold: Math.round(hours * awayRate(s)), full: h >= AWAY.full };
}
