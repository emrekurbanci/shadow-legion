import { LIMITS } from '../config';
import type { Enemy } from './entities';
import type { World } from './World';

const TAU = Math.PI * 2;

/** Düşük kalitede parçacık sayısı azalır. */
const scaled = (w: World, n: number): number =>
  w.fxScale < 1 ? Math.round(n * w.fxScale + w.rng.next() * 0.99) : n;

export function sparks(w: World, x: number, y: number, color: number, n: number, spd = 190, size = 1): void {
  for (let i = scaled(w, n); i > 0; i--) {
    const f = w.fx.acquire();
    if (!f) return;
    const a = w.rng.next() * TAU;
    const s = spd * (0.3 + w.rng.next());
    f.kind = 0;
    f.x = x;
    f.y = y;
    f.vx = Math.cos(a) * s;
    f.vy = Math.sin(a) * s;
    f.t = f.max = 0.28 + w.rng.next() * 0.26;
    f.size = size * (0.6 + w.rng.next() * 0.8);
    f.rot = a;
    f.vr = 0;
    f.color = color;
  }
}

export function smoke(w: World, x: number, y: number, color: number, n: number, size = 1): void {
  for (let i = scaled(w, n); i > 0; i--) {
    const f = w.fx.acquire();
    if (!f) return;
    const a = w.rng.next() * TAU;
    const s = 14 + w.rng.next() * 34;
    f.kind = 1;
    f.x = x + Math.cos(a) * 7 * size;
    f.y = y + Math.sin(a) * 5 * size;
    f.vx = Math.cos(a) * s;
    f.vy = Math.sin(a) * s - 22;
    f.t = f.max = 0.34 + w.rng.next() * 0.3;
    f.size = size * (0.6 + w.rng.next() * 0.6);
    f.rot = a;
    f.vr = 1.5;
    f.color = color;
  }
}

/** Genişleyen halka; `size` = son yarıçap. */
export function ring(w: World, x: number, y: number, R: number, color: number, life = 0.35): void {
  const f = w.fx.acquire();
  if (!f) return;
  f.kind = 2;
  f.x = x;
  f.y = y;
  f.vx = f.vy = f.vr = f.rot = 0;
  f.t = f.max = life;
  f.size = R;
  f.color = color;
}

export function flash(w: World, x: number, y: number, size: number, color: number, life = 0.16): void {
  const f = w.fx.acquire();
  if (!f) return;
  f.kind = 5;
  f.x = x;
  f.y = y;
  f.vx = f.vy = f.vr = 0;
  f.rot = w.rng.next() * TAU;
  f.t = f.max = life;
  f.size = size;
  f.color = color;
}

/** Kılıcın düşmanda bıraktığı ince yarık. */
export function cut(w: World, x: number, y: number, a: number, size: number): void {
  if (w.fx.count > LIMITS.fx * 0.8) return;
  const f = w.fx.acquire();
  if (!f) return;
  f.kind = 6;
  f.x = x;
  f.y = y;
  f.vx = f.vy = f.vr = 0;
  f.rot = a;
  f.t = f.max = 0.14;
  f.size = size;
  f.color = 0xffffff;
}

export function lightning(w: World, x: number, y: number): void {
  const f = w.fx.acquire();
  if (!f) return;
  f.kind = 3;
  f.x = x;
  f.y = y;
  f.vx = f.vy = f.vr = f.rot = 0;
  f.t = f.max = 0.26;
  f.size = 1;
  f.ref = w.rng.int(2);
  f.color = 0xffffff;
}

/** Ölen düşman vuruşun yönünde ikiye ayrılır, iki yarısı köze dönüp söner. */
export function body(w: World, e: Enemy, kx: number, ky: number): void {
  const f = w.fx.acquire();
  if (!f) return;
  f.kind = 4;
  f.x = e.x;
  f.y = e.y;
  f.vx = kx * 210;
  f.vy = ky * 210;
  f.t = f.max = 0.46;
  f.size = e.scale;
  f.rot = 0;
  f.vr = kx < 0 ? -1 : 1;
  f.ref = e.type;
  f.face = e.face;
  f.color = 0xffffff;
}

/** Zincirle yutulan beden: küçülerek şövalyeye akar. */
export function swallowed(w: World, e: Enemy): void {
  const f = w.fx.acquire();
  if (!f) return;
  f.kind = 8;
  f.x = e.x;
  f.y = e.y;
  f.vx = f.vy = f.vr = 0;
  f.t = f.max = 0.24;
  f.size = e.scale;
  f.rot = 0;
  f.ref = e.type;
  f.face = e.face;
  f.color = 0xffffff;
}

/** Yükselen köz taneleri. */
export function embers(w: World, x: number, y: number, n: number, spread: number, color = 0xff8a3a): void {
  for (let i = scaled(w, n); i > 0; i--) {
    const f = w.fx.acquire();
    if (!f) return;
    f.kind = 7;
    f.x = x + (w.rng.next() - 0.5) * spread;
    f.y = y + (w.rng.next() - 0.5) * spread;
    f.vx = (w.rng.next() - 0.5) * 70;
    f.vy = -50 - w.rng.next() * 110;
    f.t = f.max = 0.5 + w.rng.next() * 0.6;
    f.size = 0.6 + w.rng.next() * 0.9;
    f.rot = 0;
    f.vr = 0;
    f.color = color;
  }
}

export function number(w: World, x: number, y: number, v: number, crit: boolean): void {
  // Kalabalıkta kritikler öncelikli: son birkaç yer onlara kalır
  if (w.texts.count >= LIMITS.texts - (crit ? 0 : 8)) return;
  const d = w.texts.acquire();
  if (!d) return;
  d.x = x + (w.rng.next() - 0.5) * 18;
  d.y = y;
  d.v = Math.round(v);
  d.t = crit ? 0.75 : 0.55;
  d.crit = crit;
  d.dirty = true;
}

/** Şövalyeyi gören sürünün başında beliren ünlem. */
export function shout(w: World, x: number, y: number): void {
  number(w, x, y, -1, true);
}

export function updateFx(w: World, dt: number): void {
  const fx = w.fx;
  const drag = Math.pow(0.02, dt);
  for (let i = fx.count - 1; i >= 0; i--) {
    const f = fx.items[i];
    f.t -= dt;
    if (f.t <= 0) {
      fx.release(f);
      continue;
    }
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.rot += f.vr * dt;
    if (f.kind !== 7) {
      f.vx *= drag;
      f.vy *= drag;
    }
  }
  const tx = w.texts;
  for (let i = tx.count - 1; i >= 0; i--) {
    const d = tx.items[i];
    d.t -= dt;
    d.y -= (d.crit ? 46 : 34) * dt;
    if (d.t <= 0) tx.release(d);
  }
}
