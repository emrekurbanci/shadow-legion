import { EV } from './Events';
import { spawnRing, spawnSparks, spawnSprite } from './FxSpawn';
import { hurtPlayer } from './Combat';
import { hurtShadow } from './ShadowArmy';
import type { World } from './World';

const FIRE_TICK = 0.45;

export function spawnFire(
  w: World,
  x: number,
  y: number,
  r: number,
  sec: number,
  dmg: number,
  src: number,
): void {
  const z = w.zones.acquire();
  if (!z) return;
  z.kind = 0;
  z.x = x;
  z.y = y;
  z.r = r;
  z.t = z.max = sec;
  z.dmg = dmg;
  // İlk an yakmaz: düşmanı kesen oyuncunun çekilmeye vakti olsun
  z.tick = 0.5;
  z.src = src;
}

/** Yerde büyüyen uyarı dairesi; `warn` saniye sonra patlar. */
export function spawnBomb(
  w: World,
  x: number,
  y: number,
  r: number,
  warn: number,
  dmg: number,
  src: number,
): void {
  const z = w.zones.acquire();
  if (!z) return;
  z.kind = 1;
  z.x = x;
  z.y = y;
  z.r = r;
  z.t = z.max = warn;
  z.dmg = dmg;
  z.tick = 0;
  z.src = src;
}

function hitShadows(w: World, x: number, y: number, r: number, dmg: number): void {
  const n = w.hashS.query(x, y, r + 20, w.qb);
  for (let i = 0; i < n; i++) {
    const s = w.shadows.all[w.qb[i]];
    if (!s.active) continue;
    const dx = s.x - x;
    const dy = s.y - y;
    if (dx * dx + dy * dy < r * r) hurtShadow(w, s, dmg);
  }
}

export function updateZones(w: World, dt: number): void {
  const p = w.p;
  const zs = w.zones;
  for (let i = zs.count - 1; i >= 0; i--) {
    const z = zs.items[i];
    z.t -= dt;
    const dx = p.x - z.x;
    const dy = p.y - z.y;
    const inside = dx * dx + dy * dy < (z.r + p.r * 0.4) * (z.r + p.r * 0.4);
    if (z.kind === 0) {
      z.tick -= dt;
      if (z.tick <= 0) {
        z.tick = FIRE_TICK;
        if (inside) hurtPlayer(w, z.dmg, z.src);
        hitShadows(w, z.x, z.y, z.r, z.dmg * 0.3);
      }
    } else if (z.t <= 0) {
      if (inside) hurtPlayer(w, z.dmg, z.src);
      hitShadows(w, z.x, z.y, z.r, z.dmg * 1.6);
      spawnSprite(w, 5, z.x, z.y, 0.35, z.r / 24);
      spawnRing(w, z.x, z.y, z.r, 0x7fe6f7, 0.35);
      spawnSparks(w, z.x, z.y, 0xf4f0e6, 7);
      w.ev.push(EV.EXPLODE, z.x, z.y, z.r);
    }
    if (z.t <= 0) zs.release(z);
  }
}
