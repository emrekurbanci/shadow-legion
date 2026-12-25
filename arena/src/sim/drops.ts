import { DROP, PLAYER, TORCHES, XP } from '../config';
import { RARE } from '../gear';
import { jackpot } from './cards';
import { EV } from './events';
import { ring, smoke, sparks } from './fx';
import type { World } from './World';

const TAU = Math.PI * 2;

/**
 * Yerden sıçrayarak düşen ganimet. kind: 0/1 kristal, 2 can, 3 altın, 4 rün sandığı, 5 öz (`s` gücü), 6 eşya (`s` nadirlik).
 * `hold`: şövalye dibindeyken bile bu süre saçılmış durur, sonra toplanır.
 */
export function dropAt(
  w: World,
  kind: number,
  x: number,
  y: number,
  v: number,
  spread: number,
  s = 0,
  hold = 0,
): void {
  const g = w.gems.acquire();
  if (!g) {
    // Havuz dolu: değeri doğrudan ver
    if (kind < 2) w.p.xp += v * w.xpMul;
    else if (kind === 3) w.gold += v * w.st.gold;
    else if (kind === 5) w.feed(s, v * w.st.xp);
    else if (kind === 6) w.gain(v);
    return;
  }
  const a = w.rng.next() * TAU;
  const far = spread * (0.5 + w.rng.next() * 0.8);
  g.kind = kind;
  g.s = s;
  g.x = x;
  g.y = y;
  g.vx = Math.cos(a) * far * 2.4;
  g.vy = Math.sin(a) * far * 2.4;
  g.v = v;
  g.pull = false;
  g.hold = hold;
  g.ph = w.rng.next() * TAU;
}

export function dropGem(
  w: World,
  x: number,
  y: number,
  v: number,
  big = v >= XP.big,
  spread = 16,
  hold = 0,
): void {
  dropAt(w, big ? 1 : 0, x, y, v, spread, 0, hold);
}

export function updateDrops(w: World, dt: number): void {
  const p = w.p;
  const gs = w.gems;
  const mag = w.st.magnet;
  const drag = Math.pow(0.004, dt);
  for (let i = gs.count - 1; i >= 0; i--) {
    const g = gs.items[i];
    const dx = p.x - g.x;
    const dy = p.y - 12 - g.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 0.001;
    // Öz, sıçraması bitince nerede olursa olsun şövalyeye akar
    if (g.hold > 0) g.hold -= dt;
    else if (
      d < mag * (g.kind === 4 || g.kind === 6 ? 0.7 : 1) ||
      (g.kind === 5 && Math.abs(g.vx) + Math.abs(g.vy) < 30)
    )
      g.pull = true;
    if (g.pull) {
      const s = XP.fly + (g.kind === 4 || g.kind === 6 ? -120 : g.kind === 5 ? 160 : 0);
      g.x += (dx / d) * s * dt;
      g.y += (dy / d) * s * dt;
    } else if (g.vx !== 0 || g.vy !== 0) {
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.vx *= drag;
      g.vy *= drag;
      const c = w.clamp(g.x, g.y, 14);
      g.x = c.x;
      g.y = c.y;
      if (Math.abs(g.vx) + Math.abs(g.vy) < 2) g.vx = g.vy = 0;
    }
    if (g.hold > 0 || d > PLAYER.r + 9) continue;
    if (g.kind < 2) {
      p.xp += g.v * w.xpMul;
      w.ev.push(EV.GEM, g.x, g.y, g.kind);
    } else if (g.kind === 2) {
      p.hp = Math.min(p.maxHp, p.hp + PLAYER.healOrb * w.healMul * (w.land ? p.maxHp / 110 : 1));
      sparks(w, p.x, p.y - 20, 0x7dffb0, 8, 120);
      w.ev.push(EV.HEAL, g.x, g.y);
    } else if (g.kind === 3) {
      w.gold += g.v * w.st.gold;
      w.ev.push(EV.COIN, g.x, g.y, g.v);
    } else if (g.kind === 5) {
      w.feed(g.s, g.v * w.st.xp);
      w.ev.push(EV.ESS, g.x, g.y, g.s);
    } else if (g.kind === 6) {
      ring(w, p.x, p.y, 110, RARE[g.s].color, 0.45);
      sparks(w, p.x, p.y - 20, RARE[g.s].color, 12 + g.s * 5, 230, 1.1);
      w.gain(g.v);
    } else {
      // Rün sandığı: tek seçim ya da ikramiye (üç, beş yükseltme birden)
      w.tally.chests++;
      const n = Math.max(1, g.v);
      if (n > 1) w.jackpots.push(jackpot(w, n));
      else w.pending++;
      ring(w, p.x, p.y, n > 1 ? 190 : 120, 0xf0c76a, 0.5);
      sparks(w, p.x, p.y - 20, 0xf0c76a, n > 1 ? 34 : 18, 240);
      w.ev.push(EV.CHEST, g.x, g.y, n);
    }
    gs.release(g);
  }
}

/** Meşaleler: kılıç menziline girince kırılır, bir süre sonra yeniden yanar. */
export function updateTorches(w: World, dt: number): void {
  const p = w.p;
  const R = w.st.reach * 0.9;
  for (let i = 0; i < w.torches.length; i++) {
    const t = w.torches[i];
    if (!t.lit) {
      t.t -= dt;
      if (t.t <= 0) {
        t.lit = true;
        w.ev.push(EV.RELIGHT, t.x, t.y);
      }
      continue;
    }
    const dx = p.x - t.x;
    const dy = p.y - t.y;
    if (dx * dx + dy * dy > R * R || p.slashT > p.slashDur + 0.02) continue;
    t.lit = false;
    t.t = DROP.relight;
    w.tally.torches++;
    sparks(w, t.x, t.y - 34, 0xffa23a, 14, 230, 1.2);
    smoke(w, t.x, t.y - 26, 0x3a3040, 4);
    const r = w.rng.next();
    // Açık Dünya'da kristal ve altın yerin seviyesine göre
    const k = w.land ? w.land.gain(w.land.level) : 1 + Math.floor(w.age / 60);
    const c = w.land ? Math.ceil(w.land.goldK(w.land.level)) : 1 + Math.floor(w.age / 120);
    if (r < DROP.torchHeal) dropAt(w, 2, t.x, t.y, 0, 30);
    else if (r < DROP.torchHeal + DROP.torchCoin) for (let i = 0; i < 3; i++) dropAt(w, 3, t.x, t.y, c, 50);
    else for (let i = 0; i < 4; i++) dropAt(w, 0, t.x, t.y, k, 50);
    w.ev.push(EV.TORCH, t.x, t.y);
  }
}

export const newTorches = (): World['torches'] => TORCHES.map(([x, y]) => ({ x, y, lit: true, t: 0 }));
