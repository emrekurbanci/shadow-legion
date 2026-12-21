import { CARDS, LEVELUP, PLAYER } from '../config';
import { recomputeMods } from './Stats';
import type { World } from './World';

export const HEAL_CARD = -1;

/**
 * 3 benzersiz kart seçer. Havuzda ordu kartı varsa, `armyPityChance` ihtimalle
 * en az bir ordu kartı garanti edilir. Kart indekslerini `out`'a yazar; sayıyı döndürür.
 * Hepsi maksimumdaysa tek bir "Şifa" (HEAL_CARD) döner.
 */
export function rollChoices(w: World, out: number[]): number {
  const pool: number[] = [];
  for (let i = 0; i < CARDS.length; i++) if (w.picks[i] < CARDS[i].max) pool.push(i);
  out.length = 0;
  if (pool.length === 0) {
    out.push(HEAL_CARD);
    return 1;
  }
  const take = (i: number): void => {
    out.push(pool[i]);
    pool.splice(i, 1);
  };
  /** Ağırlıklı seçim; `onlyArmy` ise yalnızca ordu kartları arasından. */
  const pickWeighted = (onlyArmy: boolean): number => {
    let total = 0;
    for (const ci of pool) if (!onlyArmy || CARDS[ci].cat === 'army') total += CARDS[ci].weight ?? 1;
    let r = w.rng.next() * total;
    for (let i = 0; i < pool.length; i++) {
      const c = CARDS[pool[i]];
      if (onlyArmy && c.cat !== 'army') continue;
      r -= c.weight ?? 1;
      if (r < 0) return i;
    }
    return pool.length - 1;
  };
  const hasArmy = pool.some((ci) => CARDS[ci].cat === 'army');
  if (hasArmy && w.rng.chance(LEVELUP.armyPityChance)) take(pickWeighted(true));
  while (out.length < LEVELUP.choices && pool.length) take(pickWeighted(false));
  return out.length;
}

/** Seçilen kartı uygular (HEAL_CARD: tam can). */
export function applyCard(w: World, idx: number): void {
  if (idx === HEAL_CARD) {
    w.p.hp = w.st.maxHp;
    return;
  }
  const card = CARDS[idx];
  const oldHp = w.st.shadowHpMul;
  const oldMax = w.st.maxHp;
  w.picks[idx]++;
  recomputeMods(w.mods, w.picks);
  w.st.derive(w.mods);
  w.p.maxHp = w.st.maxHp;
  if (card.heal) w.p.hp = w.p.maxHp;
  else if (w.st.maxHp > oldMax) w.p.hp += w.st.maxHp - oldMax;
  if (w.st.shadowHpMul !== oldHp) {
    const k = w.st.shadowHpMul / oldHp;
    const sh = w.shadows;
    for (let i = 0; i < sh.count; i++) {
      sh.items[i].maxHp *= k;
      sh.items[i].hp *= k;
    }
  }
}

/** Bir sonraki seviye için gereken XP. */
export function xpNeeded(level: number): number {
  return Math.round(PLAYER.xpBase + level * PLAYER.xpPerLevel + level * level * PLAYER.xpQuad);
}

export function cardLevel(w: World, idx: number): number {
  return w.picks[idx];
}
