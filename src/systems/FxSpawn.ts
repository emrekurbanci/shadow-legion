import { FX, LIMITS } from '../config';
import type { World } from './World';

export function spawnSparks(
  w: World,
  x: number,
  y: number,
  color: number,
  n: number,
  speed: number = FX.maxSparkSpeed,
): void {
  const scaled = w.fxScale < 1 ? Math.round(n * w.fxScale + w.rng.next() * 0.99) : n;
  for (let i = 0; i < scaled; i++) {
    const f = w.fx.acquire();
    if (!f) return;
    const a = w.rng.next() * 6.2832;
    const s = 40 + w.rng.next() * speed;
    f.kind = 0;
    f.x = x;
    f.y = y;
    f.vx = Math.cos(a) * s;
    f.vy = Math.sin(a) * s;
    f.max = f.t = 0.45;
    f.color = color;
    f.size = 1;
  }
}

export function spawnSmoke(w: World, x: number, y: number, color: number, n: number, life = 0.5): void {
  const scaled = w.fxScale < 1 ? Math.round(n * w.fxScale + w.rng.next() * 0.99) : n;
  for (let i = 0; i < scaled; i++) {
    const f = w.fx.acquire();
    if (!f) return;
    const a = w.rng.next() * 6.2832;
    const s = 8 + w.rng.next() * 24;
    f.kind = 1;
    f.x = x + Math.cos(a) * 6;
    f.y = y + Math.sin(a) * 4;
    f.vx = Math.cos(a) * s;
    f.vy = Math.sin(a) * s - 26;
    f.max = f.t = life * (0.7 + w.rng.next() * 0.5);
    f.color = color;
    f.size = 0.7 + w.rng.next() * 0.6;
  }
}

/** Tek kareli efekt: 3 yıldırım (x,y = düştüğü yer), 4 uçan ruh, 5 patlama (size = ölçek). */
export function spawnSprite(
  w: World,
  kind: 3 | 4 | 5,
  x: number,
  y: number,
  life: number,
  size: number,
  vy = 0,
): void {
  const f = w.fx.acquire();
  if (!f) return;
  f.kind = kind;
  f.x = x;
  f.y = y;
  f.vx = 0;
  f.vy = vy;
  f.max = f.t = life;
  f.color = 0xffffff;
  f.size = size;
}

/** Genişleyen halka (nova, patlama). */
export function spawnRing(w: World, x: number, y: number, R: number, color: number, life = 0.4): void {
  const f = w.fx.acquire();
  if (!f) return;
  f.kind = 2;
  f.x = x;
  f.y = y;
  f.vx = f.vy = 0;
  f.max = f.t = life;
  f.color = color;
  f.size = 0;
  f.R = R;
}

export function addText(w: World, x: number, y: number, v: number, color: number): void {
  if (w.texts.count >= LIMITS.texts) return;
  const d = w.texts.acquire();
  if (!d) return;
  d.x = x + (w.rng.next() * 10 - 5);
  d.y = y;
  d.v = v;
  d.t = FX.textLife;
  d.color = color;
  d.dirty = true;
}

export function updateFx(w: World, dt: number): void {
  const fx = w.fx;
  const dampSpark = Math.pow(0.92, dt * 60);
  const dampSmoke = Math.pow(0.95, dt * 60);
  for (let i = fx.count - 1; i >= 0; i--) {
    const f = fx.items[i];
    f.t -= dt;
    if (f.t <= 0) {
      fx.release(f);
      continue;
    }
    if (f.kind !== 2) {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      const damp = f.kind === 0 ? dampSpark : dampSmoke;
      if (f.kind < 2) {
        f.vx *= damp;
        f.vy *= damp;
      }
    }
  }
  const tx = w.texts;
  for (let i = tx.count - 1; i >= 0; i--) {
    const d = tx.items[i];
    d.t -= dt;
    d.y -= 30 * dt;
    if (d.t <= 0) tx.release(d);
  }
}
