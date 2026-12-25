import { save } from './save';

/** Dokunmatik ve titreyebilen cihaz mı (iPhone tarayıcısı titreşim vermez) */
export const canBuzz = (): boolean =>
  typeof navigator !== 'undefined' &&
  typeof navigator.vibrate === 'function' &&
  matchMedia('(pointer: coarse)').matches;

let last = 0;
/** Kısa titreşim; oyuncu ayarlardan kapatabilir. Art arda gelenler atlanır. */
export function buzz(p: number | number[]): void {
  if (!save.buzz || !canBuzz()) return;
  const now = performance.now();
  if (now - last < 110) return;
  last = now;
  try {
    navigator.vibrate(p);
  } catch {
    /* tarayıcı izin vermedi */
  }
}
