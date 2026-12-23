import { ENEMY_DEFS, ENEMY_INDEX, RUN, SPAWN, WAVES, type BossDef } from '../config';
import { CHAPTERS } from '../meta/data';
import { EV } from './Events';
import type { Enemy } from './entities';
import { hurtPlayer, killSelfDestruct } from './Combat';
import { spawnRing } from './FxSpawn';
import type { World } from './World';

const TAU = Math.PI * 2;
const MAX_NEIGHBOR_R = 44;
const DESPAWN2 = SPAWN.despawn * SPAWN.despawn;

// Dalga tabloları modül yüklenirken derlenir (oyun döngüsünde allocation yok).
interface CompiledWave {
  from: number;
  rate: number;
  ids: Int32Array;
  cum: Float32Array;
  total: number;
}
const COMPILED: CompiledWave[][] = CHAPTERS.map((ch) =>
  WAVES.map((wv) => {
    const keys = Object.keys(wv.mix);
    const ids = new Int32Array(keys.length);
    const cum = new Float32Array(keys.length);
    let total = 0;
    keys.forEach((k, i) => {
      const idx = ENEMY_INDEX[k];
      if (idx === undefined) throw new Error(`Bilinmeyen düşman tipi: ${k}`);
      ids[i] = idx;
      total += wv.mix[k] * (ch.mix[k] ?? 1);
      cum[i] = total;
    });
    return { from: wv.from, rate: wv.rate * ch.rate, ids, cum, total };
  }),
);

function currentWave(chapter: number, t: number): CompiledWave {
  const c = COMPILED[chapter];
  let i = 0;
  while (i + 1 < c.length && t >= c[i + 1].from) i++;
  return c[i];
}

export function spawnEnemy(w: World, typeIdx: number, x: number, y: number, hpMul = 1): Enemy | null {
  const e = w.enemies.acquire();
  if (!e) return null;
  const def = ENEMY_DEFS[typeIdx];
  const scale = def.noScale ? 1 : 1 + w.t * SPAWN.hpPerSec;
  e.type = typeIdx;
  e.x = x;
  e.y = y;
  e.r = def.r;
  e.maxHp = e.hp = def.hp * scale * hpMul * w.ch.hp;
  e.spd = def.spd;
  e.dmg = def.dmg * w.ch.dmg;
  e.xp = def.xp;
  e.hit = 0;
  e.swordCd = 0;
  e.kb = 0;
  e.ph = w.rng.next() * 6.28;
  e.shootT = 0.8 + w.rng.next() * (def.shootCd ?? 1);
  e.face = 1;
  e.elite = def.resurrect === 'elite';
  e.boss = def.boss !== undefined;
  e.final = def.boss?.final ?? false;
  e.volleyT = 2.5;
  e.chargeT = def.boss?.chargeCd ?? 0;
  e.windup = 0;
  e.charge = 0;
  return e;
}

function pickType(w: World, wave: CompiledWave): number {
  const r = w.rng.next() * wave.total;
  for (let i = 0; i < wave.cum.length; i++) if (r < wave.cum[i]) return wave.ids[i];
  return wave.ids[wave.ids.length - 1];
}

function spawnAtRing(w: World, typeIdx: number, hpMul = 1): void {
  const a = w.rng.next() * TAU;
  // Telefonda çember; geniş ekranda görüş dikdörtgeninin hemen dışı
  const wide = w.viewHW > w.viewHH;
  const edge = Math.min(
    (w.viewHW + 50) / Math.max(1e-6, Math.abs(Math.cos(a))),
    (w.viewHH + 50) / Math.max(1e-6, Math.abs(Math.sin(a))),
  );
  const d = (wide ? edge : SPAWN.ring) + w.rng.next() * 40;
  const def = ENEMY_DEFS[typeIdx];
  const n = def.group ?? 1;
  const cx = w.p.x + Math.cos(a) * d;
  const cy = w.p.y + Math.sin(a) * d;
  for (let k = 0; k < n; k++) {
    if (w.enemies.count >= w.enemyCap) return;
    spawnEnemy(w, typeIdx, cx + (w.rng.next() - 0.5) * 36, cy + (w.rng.next() - 0.5) * 36, hpMul);
  }
}

function spawnBoss(w: World, id: string): void {
  // Ekranın hemen üstünden iner: oyuncu gelişini görsün
  const e = spawnEnemy(w, ENEMY_INDEX[id], w.p.x, w.p.y - w.viewHH + 20);
  if (!e) return;
  w.boss = e;
  w.ev.push(EV.BOSS_SPAWN, e.x, e.y, e.final ? 1 : 0);
}

export function updateSpawner(w: World, dt: number): void {
  if (!w.minibossDone && w.t >= RUN.minibossAt) {
    w.minibossDone = true;
    spawnBoss(w, 'miniboss');
  }
  // Mini-boss hâlâ hayattaysa final boss onu bekler
  if (!w.bossDone && w.t >= RUN.bossAt && !w.boss) {
    w.bossDone = true;
    spawnBoss(w, 'boss');
  }
  const wave = currentWave(w.chapter, w.t);
  w.spawnAcc += wave.rate * dt * (w.boss ? RUN.bossWaveMul : 1);
  while (w.spawnAcc >= 1) {
    w.spawnAcc -= 1;
    if (w.enemies.count >= w.enemyCap - 4) {
      w.spawnAcc = Math.min(w.spawnAcc, 2);
      break;
    }
    spawnAtRing(w, pickType(w, wave));
  }
  if (w.t >= w.nextElite) {
    w.nextElite += SPAWN.eliteEvery;
    if (!w.boss) spawnAtRing(w, ENEMY_INDEX.elite);
  }
}

/** Boss davranışı: yürü → mermi halkası → uyar ve hücum et. */
function updateBoss(w: World, e: Enemy, b: BossDef, dx: number, dy: number, dt: number): void {
  if (e.charge > 0) {
    e.charge -= dt;
    e.x += e.cvx * dt;
    e.y += e.cvy * dt;
    return;
  }
  if (e.windup > 0) {
    e.windup -= dt;
    if (e.windup <= 0) {
      e.charge = b.chargeSec;
      e.cvx = dx * b.chargeSpd;
      e.cvy = dy * b.chargeSpd;
    }
    return;
  }
  e.x += dx * e.spd * dt;
  e.y += dy * e.spd * dt;
  e.chargeT -= dt;
  if (e.chargeT <= 0) {
    e.chargeT = b.chargeCd;
    e.windup = b.windup;
    spawnRing(w, e.x, e.y, e.r * 2.2, 0xff4d5e, b.windup);
    w.ev.push(EV.BOSS_CHARGE, e.x, e.y);
    return;
  }
  e.volleyT -= dt;
  if (e.volleyT <= 0) {
    e.volleyT = b.volleyCd;
    const off = w.rng.next() * TAU;
    const vn = b.volleyN + w.ch.volleyAdd;
    for (let i = 0; i < vn; i++) {
      const s = w.shots.acquire();
      if (!s) break;
      const a = off + (i * TAU) / vn;
      s.kind = 2;
      s.hostile = true;
      s.x = e.x;
      s.y = e.y;
      s.vx = Math.cos(a) * b.volleySpd;
      s.vy = Math.sin(a) * b.volleySpd;
      s.a = a;
      s.t = 4;
      s.dmg = b.volleyDmg * w.ch.dmg;
      s.src = e.type;
      s.pierce = 0;
      s.last0 = s.last1 = -1;
    }
  }
}

/** Düşman hareketi, ayrışma, temas ve menzilli saldırı. */
export function updateEnemies(w: World, dt: number): void {
  const p = w.p;
  const en = w.enemies;
  for (let i = en.count - 1; i >= 0; i--) {
    const e = en.items[i];
    const def = ENEMY_DEFS[e.type];
    let dx = p.x - e.x;
    let dy = p.y - e.y;
    const d2 = dx * dx + dy * dy;
    if (d2 > DESPAWN2 && e.boss) {
      // Boss kaybolmaz: oyuncunun önüne taşınır
      e.x = p.x;
      e.y = p.y - 520;
      continue;
    }
    if (d2 > DESPAWN2) {
      en.release(e);
      continue;
    }
    const d = Math.sqrt(d2) || 0.0001;
    dx /= d;
    dy /= d;
    if (e.hit > 0) e.hit -= dt;
    if (e.swordCd > 0) e.swordCd -= dt;
    if (dx !== 0) e.face = dx > 0 ? 1 : -1;

    if (e.kb > 0) {
      e.kb -= dt;
      e.x += e.kx * SPAWN.knockbackSpeed * dt;
      e.y += e.ky * SPAWN.knockbackSpeed * dt;
    } else if (def.boss) {
      updateBoss(w, e, def.boss, dx, dy, dt);
    } else if (def.ai === 'chase') {
      e.x += dx * e.spd * dt;
      e.y += dy * e.spd * dt;
    } else if (def.ai === 'kamikaze') {
      const wob = Math.sin(w.t * 8 + e.ph) * 0.6;
      e.x += (dx - dy * wob) * e.spd * dt;
      e.y += (dy + dx * wob) * e.spd * dt;
    } else {
      // menzilli: menzile girince durur, hafifçe yan yürür
      const range = def.range ?? 200;
      if (d > range * 0.85) {
        e.x += dx * e.spd * dt;
        e.y += dy * e.spd * dt;
      } else if (d < range * 0.5) {
        e.x -= dx * e.spd * 0.6 * dt;
        e.y -= dy * e.spd * 0.6 * dt;
      } else {
        e.x += -dy * e.spd * 0.4 * dt;
        e.y += dx * e.spd * 0.4 * dt;
      }
      e.shootT -= dt;
      if (e.shootT <= 0 && d < range * 1.2) {
        e.shootT = def.shootCd ?? 2;
        const s = w.shots.acquire();
        if (s) {
          s.kind = 2;
          s.hostile = true;
          s.x = e.x;
          s.y = e.y;
          const sp = def.projSpd ?? 170;
          s.vx = dx * sp;
          s.vy = dy * sp;
          s.a = Math.atan2(dy, dx);
          s.t = 3;
          s.dmg = (def.projDmg ?? def.dmg) * w.ch.dmg;
          s.src = e.type;
          s.pierce = 0;
          s.last0 = s.last1 = -1;
          w.ev.push(EV.SHOOT, e.x, e.y, 2);
        }
      }
    }

    // Ayrışma (komşu sayısı sınırlı)
    const nn = w.hashE.query(e.x, e.y, e.r + MAX_NEIGHBOR_R, w.qb);
    let used = 0;
    if (!e.boss)
      for (let k = 0; k < nn && used < SPAWN.separationMaxNeighbors; k++) {
        const o = en.all[w.qb[k]];
        if (o === e || !o.active) continue;
        const ox = o.x - e.x;
        const oy = o.y - e.y;
        const od = Math.sqrt(ox * ox + oy * oy);
        const m = e.r + o.r;
        if (od > 0 && od < m) {
          const push = ((m - od) * 0.5) / od;
          e.x -= ox * push * 0.5;
          e.y -= oy * push * 0.5;
          used++;
        }
      }

    // Temas
    if (d < e.r + p.r) {
      if (def.ai === 'kamikaze') {
        killSelfDestruct(w, e);
        continue;
      }
      if (p.inv <= 0) hurtPlayer(w, e.dmg, e.type);
    }
  }
}
