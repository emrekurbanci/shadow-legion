/** Kazanılan General bir sonraki koşuda orduya katılır. M5'te SaveService içine taşınacak. */
const KEY = 'sl_general';

export function saveGeneral(): void {
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    /* depolama kapalı */
  }
}

export function hasGeneral(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

/** Koşu başında çağrılır: varsa kullanır ve siler. */
export function takeGeneral(): boolean {
  const has = hasGeneral();
  if (has) {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* depolama kapalı */
    }
  }
  return has;
}
