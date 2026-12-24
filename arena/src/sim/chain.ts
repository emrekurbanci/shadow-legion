import { ENEMIES } from '../config';
import { CHAIN } from '../lands';
import { area, kill, MAX_R, strike } from './combat';
import type { Enemy } from './entities';
import { EV } from './events';
import { ring, sparks } from './fx';
import type { World } from './World';

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** Gölge zinciri: elden fırlar, değdiğini bağlar, geri sarar. */
export class Chain {
  /** 0 hazır, 1 uçuyor, 2 sarıyor, 3 şövalye ağır avın üstüne uçuyor */
  act = 0;
  cd = 0;
  a = 0;
  len = 0;
  range = 0;
  /** Zincirin ucu */
  x = 0;
  y = 0;
  /** Uçuşun süresi */
  t = 0;
  readonly held: Enemy[] = [];
  prey: Enemy | null = null;
}

/** Zincirin çektiği değil, zincire çekilen: şampiyon, boss ve yerinden oynamayan */
const heavy = (e: Enemy): boolean => e.elite || ENEMIES[e.type].mass >= 0.7;

export function cast(w: World, ix: number, iy: number): boolean {
  const c = w.chain;
  const p = w.p;
  if (!w.land || c.act !== 0 || c.cd > 0 || w.over || w.riseT >= 0 || w.ultT >= 0 || p.dashT > 0)
    return false;
  const go = Math.hypot(ix, iy) > 0.2;
  const base = go ? Math.atan2(iy, ix) : p.face > 0 ? 0 : Math.PI;
  c.range = CHAIN.range * (w.st.reach / 100);
  // Gidilen yöndeki en yakın av; duruyorsa en yakını
  let best: Enemy | null = null;
  let bs = 1e9;
  for (let i = 0; i < w.enemies.count; i++) {
    const e = w.enemies.items[i];
    if (e.enter > 0 || e.z > 40) continue;
    const dx = e.x - p.x;
    const dy = e.y - p.y;
    const d = Math.hypot(dx, dy) - e.r;
    if (d > c.range) continue;
    const off = Math.abs(wrap(Math.atan2(dy, dx) - base));
    if (go && off > CHAIN.aim) continue;
    // Dibindeki av zincirlik değildir: biraz uzaktaki yeğlenir
    const s = (d < 70 ? 260 : d) * (1 + (go ? 1 : 0.15) * off);
    if (s < bs) [bs, best] = [s, e];
  }
  c.a = best ? Math.atan2(best.y - p.y, best.x - p.x) : base;
  c.act = 1;
  c.len = 26;
  c.t = 0;
  c.cd = CHAIN.cd;
  c.held.length = 0;
  c.prey = null;
  c.x = p.x;
  c.y = p.y;
  if (Math.abs(Math.cos(c.a)) > 0.2) p.face = Math.cos(c.a) > 0 ? 1 : -1;
  w.ev.push(EV.CHAIN, p.x, p.y, c.a);
  return true;
}

export function stepChain(w: World, dt: number): void {
  const c = w.chain;
  if (c.cd > 0 && c.act === 0) c.cd -= dt * w.st.chainHaste;
  if (c.act === 0) return;
  c.t += dt;
  const p = w.p;
  if (c.act === 3) {
    zip(w, dt);
    return;
  }
  const [ux, uy] = [Math.cos(c.a), Math.sin(c.a)];
  if (c.act === 1) {
    c.len += CHAIN.out * dt;
    c.x = p.x + ux * c.len;
    c.y = p.y + uy * c.len;
    const n = w.hash.query(c.x - ux * 14, c.y - uy * 14, CHAIN.width + 20 + MAX_R, w.qa);
    for (let i = 0; i < n && c.act === 1; i++) {
      const e = w.enemies.all[w.qa[i]];
      if (!e.active || e.hook || e.enter > 0) continue;
      if (Math.hypot(e.x - c.x, e.y - c.y) > CHAIN.width + e.r) continue;
      if (w.land && !e.awake) w.land.wake(w, e);
      sparks(w, e.x, e.y - 30, 0xc79bff, 6, 210);
      w.ev.push(EV.HOOK, e.x, e.y);
      if (heavy(e)) {
        c.prey = e;
        c.act = 3;
        c.t = 0;
        p.safe = Math.max(p.safe, 0.5);
        return;
      }
      e.hook = true;
      e.act = 0;
      e.kb = 0;
      c.held.push(e);
      if (c.held.length >= CHAIN.max) c.act = 2;
    }
    if (c.len >= c.range) c.act = 2;
    return;
  }
  c.len -= CHAIN.back * dt;
  c.x = p.x + ux * Math.max(0, c.len);
  c.y = p.y + uy * Math.max(0, c.len);
  c.held.forEach((e, i) => {
    if (!e.active || !e.hook) return;
    const s = (i - (c.held.length - 1) / 2) * 20;
    const k = Math.min(1, dt * 26);
    e.x += (c.x - uy * s - e.x) * k;
    e.y += (c.y + ux * s - e.y) * k;
  });
  if (c.len > 40) return;
  c.act = 0;
  for (const e of c.held) if (e.active && e.hook) swallow(w, e);
  c.held.length = 0;
}

/** Çekilen av: dayanamazsa yutulur, dayanırsa sersemler. */
function swallow(w: World, e: Enemy): void {
  const p = w.p;
  const dmg = w.st.chainDmg;
  e.hook = false;
  if (e.hp <= dmg) {
    e.eaten = true;
    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * CHAIN.heal);
    w.tally.eaten++;
    w.ev.push(EV.EAT, e.x, e.y, e.type);
    kill(w, e);
    return;
  }
  e.x = p.x + Math.cos(w.chain.a) * (46 + e.r);
  e.y = p.y + Math.sin(w.chain.a) * (46 + e.r);
  strike(w, e, dmg, 0, 0, 0);
  e.kb = 0.35;
  e.kx = e.ky = 0;
  e.cd = Math.max(e.cd, 0.9);
}

/** Ağır av yerinden oynamaz: şövalye zincirle ona uçar ve çarpar. */
function zip(w: World, dt: number): void {
  const c = w.chain;
  const p = w.p;
  const e = c.prey;
  if (!e || !e.active || c.t > 0.6) {
    c.act = 0;
    c.prey = null;
    return;
  }
  const dx = e.x - p.x;
  const dy = e.y - p.y;
  const d = Math.hypot(dx, dy) || 1;
  c.a = Math.atan2(dy, dx);
  c.x = e.x;
  c.y = e.y;
  c.len = d;
  const gap = d - e.r - 34;
  const v = Math.min(gap, 1250 * dt);
  if (gap > 2) {
    p.x += (dx / d) * v;
    p.y += (dy / d) * v;
    p.vx = p.vy = 0;
    p.safe = Math.max(p.safe, 0.3);
    return;
  }
  c.act = 0;
  c.prey = null;
  ring(w, e.x, e.y, 120, 0xc79bff, 0.3);
  w.ev.push(EV.SLAM, e.x, e.y);
  area(w, e.x, e.y, 88, w.st.chainDmg, 0.16);
}
