/** En iyi süre (saniye). M5'te SaveService içine taşınacak. */
const KEY = 'sl_best_time';

export function loadBest(): number {
  try {
    return Number(localStorage.getItem(KEY)) || 0;
  } catch {
    return 0;
  }
}

export function saveBest(sec: number): number {
  const best = loadBest();
  if (sec > best) {
    try {
      localStorage.setItem(KEY, String(Math.floor(sec)));
    } catch {
      /* depolama kapalı */
    }
    return Math.floor(sec);
  }
  return best;
}

export function fmtTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
