import { ALLIES, ALLY, ENEMIES, isAlly, WAVE, type AllyDef, type AllyId } from '../config';
import { MATE, MAX_R, strike } from './combat';
import type { Enemy } from './entities';
import { EV } from './events';
import { cut, embers, lightning, ring, smoke, sparks } from './fx';
import type { World } from './World';

const DARK = 0x141a52;
const BLUE = 0x5ad0ff;

/** Yükseliyor, yürüyor, kuruluyor, vuruyor, batıyor */
export const RISING = 0;
export const WALK = 1;
export const WIND = 2;
export const HIT = 3;
export const SINK = 4;
/** Saldırı türleri: EV.ALLY'nin `v - 2`'si */
export const ALLY_HITS: readonly AllyDef['kind'][] = ['slam', 'dash', 'bolts', 'web', 'waves', 'breath'];

/** Devrilmiş bir boss'un gölgesi: yara almaz, şövalyenin peşinden gelir, kendi bildiği gibi dövüşür. */
export class Ally {
  /** ENEMIES indeksi; -1 ise gölge yok */
  type = -1;
  lv = 0;
  x = 0;
  y = 0;
  /** Baktığı yön (radyan) */
  a = 0;
  act = RISING;
  /** Hareketin geçen süresi; yükselmeden önce eksi */
  t = 0;
  cd = 0;
  tx = 0;
  ty = 0;
  /** Atılmanın başladığı yer */
  sx = 0;
  sy = 0;
  moving = false;
  /** Şövalyenin hangi yanında (-1..1, yavaşça değişir) */
  side = -1;
  /** Sırada kalan vuruş (yıldırım, nefes) */
  left = 0;
  /** Bu koşuda boss'un cesedinden kalktı */
  fresh = false;
  dealt = 0;
  kills = 0;

  get id(): AllyId | null {
    return this.type < 0 ? null : (ENEMIES[this.type].id as AllyId);
  }
}

/** Gölge (x, y)'de `wait` sonra yükselmeye başlar. */
export function raise(w: World, type: number, lv: number, x: number, y: number, wait: number): void {
  if (!isAlly(ENEMIES[type].id)) return;
  const a = w.ally;
  a.type = type;
  a.lv = Math.max(1, Math.min(3, lv));
  a.x = x;
  a.y = y;
  a.act = RISING;
  a.t = -wait;
  a.cd = 0.2;
  a.moving = false;
  a.left = 0;
}
/** Şövalyenin yanına gelir (koşu başı, diyar değişimi). */
export function callAlly(w: World, wait: number = ALLY.first): void {
  const { ally: a, p } = w;
  if (a.type < 0) return;
  a.side = -p.face;
  const c = w.clamp(p.x + a.side * ALLY.back, p.y + ALLY.side, 24);
  raise(w, a.type, a.lv, c.x, c.y, wait);
}

function hit(w: World, e: Enemy, dmg: number, kx: number, ky: number, knock: number): void {
  const a = w.ally;
  a.dealt += Math.min(dmg, Math.max(0, e.hp));
  const { hp } = e;
  strike(w, e, dmg, kx, ky, knock);
  if (hp > 0 && hp <= dmg) a.kills++;
}
/** Dairedeki herkese; `pull` ise dışarı değil içeri savurur, sersemletme yönsüzdür. */
function burst(w: World, x: number, y: number, R: number, dmg: number, knock: number, way = 1): void {
  const n = w.hash.query(x, y, R + MAX_R, w.qa);
  for (let i = 0; i < n; i++) {
    const e = w.enemies.all[w.qa[i]];
    if (!e.active || e.enter > 0) continue;
    const dx = e.x - x;
    const dy = e.y - y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < R + e.r) hit(w, e, dmg, (dx / d) * way, (dy / d) * way, knock);
  }
}

/** En uygun hedef: gölgeye yakın, şövalyeden de uzak değil; iriler öne geçer. */
function pick(w: World): Enemy | null {
  const { ally: a, p } = w;
  const n = w.hash.query(p.x, p.y, ALLY.near, w.qb);
  let best: Enemy | null = null;
  let bd = Infinity;
  for (let i = 0; i < n; i++) {
    const e = w.enemies.all[w.qb[i]];
    if (!e.active || !e.awake || e.enter > 0 || e.z > 40) continue;
    const dp = Math.hypot(e.x - p.x, e.y - p.y);
    if (dp > ALLY.near) continue;
    const big = e.elite || ENEMIES[e.type].ai === 'boss' ? 90 : 0;
    const s = Math.hypot(e.x - a.x, e.y - a.y) + dp * 0.4 - big;
    if (s < bd) [bd, best] = [s, e];
  }
  return best;
}
/** Çevredeki uyanık düşmanlardan rastgele biri */
function any(w: World, R: number): Enemy | null {
  const a = w.ally;
  const n = w.hash.query(a.x, a.y, R, w.qb);
  if (!n) return null;
  const s = w.rng.int(n);
  for (let k = 0; k < n; k++) {
    const e = w.enemies.all[w.qb[(s + k) % n]];
    if (e.active && e.awake && e.enter <= 0 && e.z <= 40) return e;
  }
  return null;
}

/** Vuruşun başı */
function blow(w: World, d: AllyDef, dmg: number): void {
  const a = w.ally;
  const [cx, cy] = [Math.cos(a.a), Math.sin(a.a)];
  a.act = HIT;
  a.t = 0;
  a.sx = a.x;
  a.sy = a.y;
  w.ev.push(EV.ALLY, a.x, a.y, 2 + ALLY_HITS.indexOf(d.kind));
  switch (d.kind) {
    case 'slam': {
      const [x, y] = [a.x + cx * d.r * 0.34, a.y + cy * d.r * 0.3];
      const chain = a.id === 'chainbreaker';
      ring(w, x, y, d.r * 1.12, BLUE, 0.42);
      ring(w, x, y, d.r * 0.7, 0xe6fbff, 0.28);
      smoke(w, x, y, DARK, 6, 1.7);
      sparks(w, x, y - 10, BLUE, 16, 300, 1.3);
      // Zincir düşmanları toplar, kaya savurur
      burst(w, x, y, d.r, dmg, chain ? 0.16 : 0.42, chain ? -1 : 1);
      break;
    }
    case 'dash': {
      const len = Math.min(d.reach + 90, Math.hypot(a.tx - a.x, a.ty - a.y) + 110);
      const c = w.clamp(a.x + cx * len, a.y + cy * len, 24);
      a.tx = c.x;
      a.ty = c.y;
      for (let k = 0; k <= 4; k++)
        cut(
          w,
          a.x + (c.x - a.x) * (k / 4),
          a.y + (c.y - a.y) * (k / 4) - 24,
          a.a + (k % 2 ? 0.4 : -0.4),
          2.4,
        );
      lane(w, a.x, a.y, c.x, c.y, d.r, dmg);
      break;
    }
    case 'web':
      ring(w, a.tx, a.ty, d.r * 1.1, 0xcfe9ff, 0.5);
      ring(w, a.tx, a.ty, d.r * 0.55, BLUE, 0.36);
      smoke(w, a.tx, a.ty, DARK, 5, 1.6);
      sparks(w, a.tx, a.ty - 8, 0xcfe9ff, 14, 240, 1);
      burst(w, a.tx, a.ty, d.r, dmg, ALLY.stun, 0);
      break;
    case 'waves': {
      const n = a.lv > 2 ? 5 : 3;
      for (let i = 0; i < n; i++) {
        const s = w.shots.acquire();
        if (!s) break;
        const q = a.a + (i - (n - 1) / 2) * 0.27;
        s.kind = 0;
        s.x = a.x + Math.cos(q) * 26;
        s.y = a.y - 8 + Math.sin(q) * 26;
        s.vx = Math.cos(q) * WAVE.spd;
        s.vy = Math.sin(q) * WAVE.spd;
        s.a = q;
        s.t = s.max = WAVE.life;
        s.r = d.r;
        s.src = MATE;
        s.dmg = dmg;
      }
      break;
    }
    case 'bolts':
      a.left = 2 + a.lv;
      break;
    case 'breath':
      a.left = 5;
  }
}
/** Atılmanın geçtiği hat */
function lane(w: World, x0: number, y0: number, x1: number, y1: number, R: number, dmg: number): void {
  const [dx, dy] = [x1 - x0, y1 - y0];
  const l2 = dx * dx + dy * dy || 1;
  const n = w.hash.query((x0 + x1) / 2, (y0 + y1) / 2, Math.sqrt(l2) / 2 + R + MAX_R, w.qa);
  for (let i = 0; i < n; i++) {
    const e = w.enemies.all[w.qa[i]];
    if (!e.active || e.enter > 0) continue;
    const t = Math.max(0, Math.min(1, ((e.x - x0) * dx + (e.y - y0) * dy) / l2));
    const [ox, oy] = [e.x - x0 - dx * t, e.y - y0 - dy * t];
    const d = Math.hypot(ox, oy);
    if (d < R + e.r) hit(w, e, dmg, ox / (d || 1), oy / (d || 1), 0.2);
  }
}
/** Süren vuruşun sıradaki parçası */
function tick(w: World, d: AllyDef, dmg: number): void {
  const a = w.ally;
  if (d.kind === 'bolts') {
    const e = any(w, d.reach + 60);
    if (!e) return;
    const { x, y } = e;
    lightning(w, x, y);
    ring(w, x, y, d.r, 0x8fb4ff, 0.3);
    sparks(w, x, y, 0xd9e6ff, 6, 220);
    burst(w, x, y, d.r, dmg, 0.08);
    return;
  }
  // Nefes: alev öne doğru yürür, genişler
  const k = 4 - a.left;
  const r = d.r + k * 9;
  const x = a.x + Math.cos(a.a) * (58 + k * 40);
  const y = a.y + Math.sin(a.a) * (52 + k * 36);
  embers(w, x, y - 12, 9, r * 1.3, BLUE);
  smoke(w, x, y - 10, 0x2a4ad8, 4, 1.5);
  sparks(w, x, y - 14, 0xbfe9ff, 6, 200, 1.1);
  burst(w, x, y, r, dmg, 0.12);
}

export function stepAlly(w: World, dt: number): void {
  const a = w.ally;
  const { id } = a;
  if (!id) return;
  const { p } = w;
  const def = ALLIES[id];
  const dmg = (ALLY.dmg + ALLY.perLv * w.lvl) * w.st.dmg * def.dmg[a.lv - 1];
  const was = a.t;
  a.t += dt;
  if (a.cd > 0) a.cd -= dt;
  a.side += Math.max(-dt * 1.6, Math.min(dt * 1.6, -p.face - a.side));
  switch (a.act) {
    case RISING:
      // Resmi inmeden yükselmez
      if (was <= 0 && a.t > 0) {
        if (!w.allyReady(id)) {
          a.t = -0.1;
          return;
        }
        ring(w, a.x, a.y, 130, BLUE, 0.7);
        smoke(w, a.x, a.y, DARK, 10, 1.9);
        embers(w, a.x, a.y - 6, 14, 70, BLUE);
        w.ev.push(EV.ALLY, a.x, a.y, a.fresh ? 1 : 0);
        a.fresh = false;
      }
      if (a.t >= ALLY.rise) [a.act, a.t] = [WALK, 0];
      return;
    case SINK:
      if (a.t >= ALLY.sink) callAlly(w, 0.05);
      return;
    case WIND:
      if (a.t >= def.wind) blow(w, def, dmg);
      return;
    case HIT: {
      if (def.kind === 'dash') {
        const k = Math.min(1, a.t / (def.hit * 0.62));
        a.x = a.sx + (a.tx - a.sx) * k * (2 - k);
        a.y = a.sy + (a.ty - a.sy) * k * (2 - k);
        if (k < 1) smoke(w, a.x, a.y - 20, 0x2a4ad8, 1, 1.2);
      } else if (a.left > 0) {
        const n = def.kind === 'bolts' ? 2 + a.lv : 5;
        const at = ((n - a.left) / n) * def.hit;
        if (a.t >= at) {
          a.left--;
          tick(w, def, dmg);
        }
      }
      if (a.t < def.hit) return;
      a.cd = def.cd;
      [a.act, a.t] = [WALK, 0];
      return;
    }
  }
  const far = Math.hypot(p.x - a.x, p.y - a.y);
  if (far > ALLY.leash) {
    smoke(w, a.x, a.y, DARK, 6, 1.6);
    [a.act, a.t] = [SINK, 0];
    a.moving = false;
    return;
  }
  const foe = pick(w);
  let gx = p.x + a.side * ALLY.back;
  let gy = p.y + ALLY.side;
  let stop = a.moving ? 14 : 54;
  if (foe) {
    const d = Math.hypot(foe.x - a.x, foe.y - a.y) - foe.r;
    if (d <= def.reach) {
      a.a = Math.atan2(foe.y - a.y, foe.x - a.x);
      a.moving = false;
      if (a.cd > 0) return;
      a.tx = foe.x;
      a.ty = foe.y;
      [a.act, a.t] = [WIND, 0];
      return;
    }
    gx = foe.x;
    gy = foe.y;
    stop = 0;
  }
  const [dx, dy] = [gx - a.x, gy - a.y];
  const d = Math.hypot(dx, dy);
  a.moving = d > stop;
  if (!a.moving) {
    // Boşta şövalyenin baktığı yere bakar
    a.a = p.face > 0 ? 0.25 : Math.PI - 0.25;
    return;
  }
  const v = Math.max(200, w.st.spd * ALLY.spd) * (far > 260 ? 1.45 : 1) * dt;
  a.a = Math.atan2(dy, dx);
  const k = Math.min(1, v / (d || 1));
  const c = w.clamp(a.x + dx * k, a.y + dy * k, 20);
  a.x = c.x;
  a.y = c.y;
}
