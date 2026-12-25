import { CARDS, CARD_INDEX, CHOICES, EVO_PULL, XP } from '../config';
import { EV } from './events';
import type { World } from './World';

/** Hepsi doluysa: tam can */
export const HEAL = -1;

export const xpNeed = (lv: number): number => Math.round(XP.base + lv * XP.per + lv * lv * XP.quad);

/** Evrim alınabilir mi: kaynağı son seviyede, eşi elde. */
export const evoReady = (w: World, i: number): boolean => {
  const c = CARDS[i];
  if (!c.from || !w.open[i] || w.picks[i] > 0) return false;
  const [a, b] = c.from.map((id) => CARD_INDEX[id]);
  return w.picks[a] >= CARDS[a].max && w.picks[b] > 0;
};

/** Bu kart, başlanmış bir evrim yolunun eksik parçası mı? */
export const evoHint = (w: World, i: number): number => {
  for (let k = 0; k < CARDS.length; k++) {
    const f = CARDS[k].from;
    if (!f || w.picks[k] > 0) continue;
    const [a, b] = f.map((id) => CARD_INDEX[id]);
    if (i === a && w.picks[a] < CARDS[a].max && (w.picks[b] > 0 || w.picks[a] >= 2)) return k;
    if (i === b && w.picks[b] === 0 && w.picks[a] >= 2) return k;
  }
  return -1;
};

function weigh(w: World, i: number): number {
  return (CARDS[i].weight ?? 1) * (evoHint(w, i) >= 0 ? EVO_PULL : 1);
}

/** Ağırlıklı seçimle `n` farklı kart; hazır evrim hep başta. `avoid`: yenilenirken az önce görünenler, yeterince başkası varsa gelmez. */
export function roll(w: World, out: number[], n: number = CHOICES, avoid: readonly number[] = []): void {
  out.length = 0;
  let pool: number[] = [];
  for (let i = 0; i < CARDS.length; i++) {
    if (CARDS[i].from) {
      if (evoReady(w, i)) out.push(i);
    } else if (w.open[i] && w.picks[i] < CARDS[i].max) pool.push(i);
  }
  if (out.length > 1) out.length = Math.min(out.length, n - 1);
  const rest = pool.filter((i) => !avoid.includes(i));
  if (rest.length >= n - out.length) pool = rest;
  if (pool.length === 0) {
    if (!out.length) out.push(HEAL);
    return;
  }
  // Yeni açılan kart bir sonraki seçimde kesin gelir
  if (w.fresh >= 0 && pool.includes(w.fresh)) {
    out.push(w.fresh);
    pool.splice(pool.indexOf(w.fresh), 1);
  }
  w.fresh = -1;
  while (out.length < n && pool.length > 0) {
    let total = 0;
    for (const i of pool) total += weigh(w, i);
    let r = w.rng.next() * total;
    let k = 0;
    while (k < pool.length - 1 && (r -= weigh(w, pool[k])) >= 0) k++;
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
  w.derive();
  p.maxHp = w.st.maxHp;
  if (p.maxHp > old) p.hp = Math.min(p.maxHp, p.hp + (p.maxHp - old) + p.maxHp * 0.25);
  if (CARDS[i].from) {
    w.tally.evos++;
    w.ev.push(EV.EVO, p.x, p.y, i);
  }
}

/** Seçilecek kart kalmadı mı */
export const full = (w: World): boolean =>
  CARDS.every((c, i) => !w.open[i] || (c.from ? w.picks[i] > 0 || !evoReady(w, i) : w.picks[i] >= c.max));

/** İkramiyeli sandık: `n` yükseltme kendiliğinden gelir; hazır evrim varsa önce o, sonra eldeki kartlar. */
export function jackpot(w: World, n: number): number[] {
  const got: number[] = [];
  const out: number[] = [];
  for (let k = 0; k < n; k++) {
    roll(w, out, 6);
    // Başlanmış kartları büyütmek yeni kart açmaktan önce gelir
    const own = out.filter((i) => i >= 0 && w.picks[i] > 0);
    const evo = out.find((i) => i >= 0 && CARDS[i].from);
    const i = evo ?? (own.length && w.rng.next() < 0.7 ? own[0] : out[0]);
    take(w, i);
    got.push(i);
  }
  return got;
}
