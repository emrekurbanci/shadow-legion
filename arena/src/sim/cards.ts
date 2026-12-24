import { CARDS, CHOICES, XP } from '../config';
import type { World } from './World';

/** Hepsi doluysa: tam can */
export const HEAL = -1;

export const xpNeed = (lv: number): number => Math.round(XP.base + lv * XP.per + lv * lv * XP.quad);

/** Üç farklı kart; ağırlıklı seçim. */
export function roll(w: World, out: number[]): void {
  out.length = 0;
  const pool: number[] = [];
  for (let i = 0; i < CARDS.length; i++) if (w.picks[i] < CARDS[i].max) pool.push(i);
  if (pool.length === 0) {
    out.push(HEAL);
    return;
  }
  while (out.length < CHOICES && pool.length > 0) {
    let total = 0;
    for (const i of pool) total += CARDS[i].weight ?? 1;
    let r = w.rng.next() * total;
    let k = 0;
    while (k < pool.length - 1 && (r -= CARDS[pool[k]].weight ?? 1) >= 0) k++;
    out.push(pool[k]);
    pool.splice(k, 1);
  }
}

export function take(w: World, i: number): void {
  const p = w.p;
  if (i === HEAL) {
    p.hp = p.maxHp;
    return;
  }
  const old = w.st.maxHp;
  w.picks[i]++;
  w.st.derive(w.picks, w.forge);
  p.maxHp = w.st.maxHp;
  if (p.maxHp > old) p.hp = Math.min(p.maxHp, p.hp + (p.maxHp - old) + p.maxHp * 0.25);
}
