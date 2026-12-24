import {
  AI,
  ARENA,
  BOSS,
  BOSSES,
  BOSS_LOOP,
  E,
  ENEMIES,
  GATES,
  PHASES,
  PLAYER,
  SPAWN,
  type Attack,
  type EnemyId,
} from '../config';
import { DUEL, FURY } from '../modes';
import { fireball, hurt, MAX_R } from './combat';
import type { Enemy, Zone } from './entities';
import { EV } from './events';
import { ring, smoke, sparks } from './fx';
import type { World } from './World';

const TAU = Math.PI * 2;

// Aşama tabloları bir kez derlenir: döngüde nesne yaratılmaz
const TABLE = PHASES.map((ph) => {
  const ids: number[] = [];
  const cum: number[] = [];
  let total = 0;
  for (const [id, wgt] of Object.entries(ph.mix) as [EnemyId, number][]) {
    total += wgt;
    ids.push(E[id]);
    cum.push(total);
  }
  return { from: ph.from, rate: ph.rate, ids, cum, total };
});

function phase(t: number): (typeof TABLE)[number] {
  let i = 0;
  while (i + 1 < TABLE.length && t >= TABLE[i + 1].from) i++;
  return TABLE[i];
}

export const hpMul = (t: number): number => 1 + t * SPAWN.hpPerSec + t * t * SPAWN.hpLate;

export function spawnAt(w: World, type: number, x: number, y: number, elite = false, mul = 1): Enemy | null {
  const e = w.enemies.acquire();
  if (!e) return null;
  const def = ENEMIES[type];
  const boss = def.ai === 'boss';
  e.type = type;
  e.x = x;
  e.y = y;
  e.scale = elite ? SPAWN.eliteScale : 1;
  e.r = def.r * e.scale;
  e.maxHp = e.hp = def.hp * (boss ? 1 : hpMul(w.age)) * (elite ? SPAWN.eliteHp : 1) * mul;
  e.spd = def.spd * (boss ? 1 : 0.92 + w.rng.next() * 0.16);
  e.dmg = def.dmg * (elite ? 1.3 : 1);
  e.elite = elite;
  e.hit = e.kb = e.kx = e.ky = 0;
  e.waveCd = e.orbitCd = e.dashCd = 0;
  e.ph = w.rng.next();
  e.face = 1;
  e.enter = e.gx = e.gy = 0;
  e.act = e.actT = e.vx = e.vy = 0;
  e.cd = boss ? 2.2 : 0.6 + w.rng.next() * 1.4;
  e.atk = e.chain = e.acc = e.ang = 0;
  return e;
}

/** Oyuncuya çok yakın olmayan rastgele kapı. */
function pickGate(w: World): number {
  let g = w.rng.int(GATES.length);
  for (let k = 0; k < GATES.length; k++) {
    const q = GATES[g];
    const dx = q.x - w.p.x;
    const dy = q.y - w.p.y;
    if (dx * dx + dy * dy > SPAWN.gateMin * SPAWN.gateMin) return g;
    g = (g + 1) % GATES.length;
  }
  return g;
}

export function spawnFromGate(w: World, type: number, gate: number, elite = false, mul = 1): Enemy | null {
  const g = GATES[gate];
  const side = (w.rng.next() - 0.5) * 64;
  const depth = 26 + w.rng.next() * 20;
  const e = spawnAt(w, type, g.x - g.dx * depth + g.dy * side, g.y - g.dy * depth + g.dx * side, elite, mul);
  if (!e) return null;
  e.enter = 0.5 + e.r / 60;
  e.gx = g.dx;
  e.gy = g.dy;
  return e;
}

function spawnBoss(w: World, id: EnemyId, mul: number): boolean {
  const top = Math.hypot(w.p.x, w.p.y + ARENA.hh) > 300 ? 1 : w.p.x > 0 ? 0 : 2;
  const e = spawnFromGate(w, E[id], top, false, mul);
  if (!e) return false;
  e.x = GATES[top].x;
  e.enter = 1.1;
  w.boss = e;
  w.bossAt = w.t;
  w.ev.push(EV.BOSS, e.x, e.y, e.type);
  return true;
}

function updateBossTimer(w: World): void {
  if (w.boss || w.t < w.nextBoss) return;
  const i = w.bossIdx;
  const loop = Math.floor(i / BOSSES.length);
  const b = BOSSES[i % BOSSES.length];
  if (!spawnBoss(w, b.id, loop === 0 ? 1 : 2.2 + (i - BOSSES.length) * BOSS_LOOP.hp)) return;
  w.bossIdx++;
  w.nextBoss = i + 1 < BOSSES.length ? BOSSES[i + 1].at : w.t + BOSS_LOOP.every;
}

/** Boss Yarışı: mola biter, sıradaki boss girer; dövüşürken az sayıda küçük iblis gelir. */
function updateDuel(w: World, dt: number): void {
  const p = w.p;
  const r = w.round;
  if (!w.boss) {
    if (r > 0) p.hp = Math.min(p.maxHp, p.hp + ((p.maxHp * DUEL.heal) / DUEL.rest) * dt);
    w.restT -= dt;
    if (w.restT > 0) return;
    const b = BOSSES[r % BOSSES.length];
    if (!spawnBoss(w, b.id, DUEL.even[b.id] * (DUEL.hp + r * DUEL.hpStep + r * r * DUEL.hpGrow))) return;
    for (let n = r >= DUEL.guards ? 1 + Math.floor((r - DUEL.guards) / 2) : 0; n > 0; n--)
      spawnFromGate(w, [E.claw, E.horned, E.brute][w.rng.int(3)], pickGate(w), true);
    return;
  }
  w.spawnAcc += DUEL.mobs * (1 + r * 0.12) * dt;
  if (w.spawnAcc < 1) return;
  w.spawnAcc = 0;
  if (w.enemies.count <= DUEL.mobsMax + r * DUEL.mobsStep) crowd(w, phase(w.age));
}

/** Aşamanın karışımından bir düşman (ya da öbek) çıkarır. */
function crowd(w: World, ph: (typeof TABLE)[number]): void {
  const r = w.rng.next() * ph.total;
  let k = 0;
  while (k < ph.cum.length - 1 && r >= ph.cum[k]) k++;
  const type = ph.ids[k];
  const g = pickGate(w);
  for (let n = ENEMIES[type].group ?? 1; n > 0; n--) spawnFromGate(w, type, g);
}

export function updateSpawner(w: World, dt: number): void {
  if (w.mode === 'boss') {
    updateDuel(w, dt);
    return;
  }
  const fury = w.mode === 'fury';
  const age = w.age;
  if (!fury) updateBossTimer(w);
  const ph = phase(age);
  let rate = ph.rate * (1 + age * SPAWN.ratePerSec);
  if (fury) rate *= FURY.rate * (w.t > FURY.sec - FURY.last ? FURY.lastRate : 1);
  if (w.boss) {
    // Boss uzun yaşarsa sürü yeniden kabarır
    const late = Math.max(0, w.t - w.bossAt - 35) / 40;
    rate *= Math.min(1.4, BOSS_LOOP.wave + late);
  } else if (w.enemies.count < 14) rate *= 1.7;
  w.spawnAcc += rate * dt;
  while (w.spawnAcc >= 1) {
    w.spawnAcc--;
    if (w.enemies.count >= w.cap) {
      w.spawnAcc = 0;
      break;
    }
    crowd(w, ph);
  }
  if (w.t >= w.nextElite) {
    w.nextElite += fury ? FURY.eliteEvery : SPAWN.eliteEvery;
    if (!w.boss) {
      const pool = age < 80 ? 1 : age < 150 ? 3 : 4;
      const type = [E.imp, E.claw, E.horned, E.brute][w.rng.int(pool)];
      if (spawnFromGate(w, type, pickGate(w), true)) w.ev.push(EV.ELITE, 0, 0, type);
    }
  }
  if (w.t >= w.nextRush) {
    w.nextRush += fury ? FURY.rushEvery : SPAWN.rushEvery;
    if (!w.boss) {
      const n = SPAWN.rushN + Math.floor(age / 12);
      for (let i = 0; i < n && w.enemies.count < w.cap; i++)
        spawnFromGate(w, age > 200 && i % 5 === 0 ? E.claw : E.imp, i % GATES.length);
      w.ev.push(EV.RUSH, 0, 0, n);
    }
  }
}

// ---------- Yerdeki tehlikeler ----------
export function warnCircle(
  w: World,
  x: number,
  y: number,
  r: number,
  sec: number,
  dmg: number,
  src: number,
): Zone | null {
  const z = w.zones.acquire();
  if (!z) return null;
  z.kind = 0;
  z.x = x;
  z.y = y;
  z.r = r;
  z.t = z.max = sec;
  z.dmg = dmg;
  z.hit = false;
  z.src = src;
  return z;
}

function shockwave(w: World, x: number, y: number, dmg: number, src: number): void {
  const z = w.zones.acquire();
  if (!z) return;
  z.kind = 1;
  z.x = x;
  z.y = y;
  z.r = 40;
  z.t = z.max = (BOSS.waveR - 40) / BOSS.waveSpd;
  z.dmg = dmg;
  z.hit = false;
  z.src = src;
}

export function updateZones(w: World, dt: number): void {
  const p = w.p;
  const zs = w.zones;
  for (let i = zs.count - 1; i >= 0; i--) {
    const z = zs.items[i];
    z.t -= dt;
    const dx = p.x - z.x;
    const dy = p.y - z.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (z.kind === 1) {
      z.r += BOSS.waveSpd * dt;
      if (!z.hit && Math.abs(d - z.r) < 15) {
        z.hit = true;
        hurt(w, z.dmg, z.src);
      }
    } else if (z.t <= 0) {
      if (d < z.r + PLAYER.r * 0.4) hurt(w, z.dmg, z.src);
      ring(w, z.x, z.y, z.r * 1.1, 0xff8a3a, 0.32);
      sparks(w, z.x, z.y, 0xffa24a, 10, 260, 1.3);
      smoke(w, z.x, z.y, 0x3a2026, 4, 1.5);
      w.ev.push(EV.BOOM, z.x, z.y, z.r);
    }
    if (z.t <= 0) zs.release(z);
  }
}

// ---------- Davranışlar ----------
function clawAi(w: World, e: Enemy, dx: number, dy: number, d: number, dt: number): void {
  if (e.act === 1) {
    e.actT -= dt;
    if (e.actT > 0) return;
    e.act = 2;
    e.actT = AI.clawLeap;
    e.vx = dx * AI.clawSpd;
    e.vy = dy * AI.clawSpd;
    w.ev.push(EV.LEAP, e.x, e.y);
    return;
  }
  if (e.act === 2) {
    e.actT -= dt;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if (e.actT <= 0) {
      e.act = 0;
      e.cd = AI.clawCd;
    }
    return;
  }
  e.cd -= dt;
  if (d < AI.clawRange && e.cd <= 0) {
    e.act = 1;
    e.actT = AI.clawWind;
    return;
  }
  e.x += dx * e.spd * dt;
  e.y += dy * e.spd * dt;
}

function hornedAi(w: World, e: Enemy, dx: number, dy: number, d: number, dt: number): void {
  const R = AI.hornRange;
  if (d > R * 0.85) {
    e.x += dx * e.spd * dt;
    e.y += dy * e.spd * dt;
  } else if (d < R * 0.5) {
    e.x -= dx * e.spd * 0.7 * dt;
    e.y -= dy * e.spd * 0.7 * dt;
  } else {
    const s = e.ph > 0.5 ? 1 : -1;
    e.x -= dy * s * e.spd * 0.45 * dt;
    e.y += dx * s * e.spd * 0.45 * dt;
  }
  e.cd -= dt;
  if (e.cd > 0 || d > R * 1.25) return;
  e.cd = AI.hornCd;
  const a = Math.atan2(w.p.y - 16 - (e.y - 34), w.p.x - e.x);
  const n = e.elite ? 3 : 1;
  for (let i = 0; i < n; i++)
    fireball(
      w,
      e.x + dx * 18,
      e.y - 34 + dy * 10,
      a + (i - (n - 1) / 2) * 0.26,
      AI.hornShot,
      AI.hornDmg,
      e.type,
    );
  w.ev.push(EV.SHOOT, e.x, e.y);
}

function bruteAi(w: World, e: Enemy, dx: number, dy: number, d: number, dt: number): void {
  if (e.act === 1) {
    e.actT -= dt;
    if (e.actT <= 0) {
      e.act = 0;
      e.cd = AI.bruteCd;
    }
    return;
  }
  e.cd -= dt;
  if (e.cd > AI.bruteCd - AI.bruteRest) return;
  if (d < AI.bruteRange * e.scale && e.cd <= 0) {
    e.act = 1;
    e.actT = AI.bruteWind;
    warnCircle(w, e.x + dx * 26, e.y + dy * 26, AI.bruteR * e.scale, AI.bruteWind, AI.bruteDmg, e.type);
    w.ev.push(EV.WIND, e.x, e.y);
    return;
  }
  e.x += dx * e.spd * dt;
  e.y += dy * e.spd * dt;
}

/** Boss'un o anki saldırısı (çizim uyarı şeridini buna göre gösterir). */
export const attackOf = (e: Enemy): Attack => {
  const a = ENEMIES[e.type].attacks!;
  return a[e.atk % a.length];
};

function beginAttack(w: World, e: Enemy, rage: number): void {
  const p = w.p;
  const k = attackOf(e);
  e.act = 1;
  e.actT = BOSS.windup / rage;
  e.ang = Math.atan2(p.y - e.y, p.x - e.x);
  if (k === 'slam') warnCircle(w, e.x, e.y, BOSS.slamR, e.actT, BOSS.slamDmg, e.type);
  else if (k === 'charge') e.chain = e.type === E.king ? 1 : 0;
  else if (k === 'ring' || k === 'fan') e.actT *= 0.6;
  else if (k === 'fire') {
    for (let i = 0; i < BOSS.fireN; i++) {
      const a = w.rng.next() * TAU;
      const r = i === 0 ? 0 : 90 + w.rng.next() * 170;
      // İlki oyuncunun gittiği yere düşer
      const c = w.clamp(
        p.x + (i ? Math.cos(a) * r : p.vx * 0.6),
        p.y + (i ? Math.sin(a) * r : p.vy * 0.6),
        20,
      );
      warnCircle(w, c.x, c.y, BOSS.fireR, BOSS.fireWarn + i * 0.1, BOSS.fireDmg, e.type);
    }
    e.actT *= 0.5;
  }
  w.ev.push(EV.WIND, e.x, e.y, 1);
}

function release(w: World, e: Enemy, k: Attack): void {
  e.act = 2;
  e.acc = 0;
  switch (k) {
    case 'slam':
      shockwave(w, e.x, e.y, BOSS.waveDmg, e.type);
      w.ev.push(EV.SLAM, e.x, e.y);
      e.actT = 0.35;
      break;
    case 'charge':
      e.vx = Math.cos(e.ang) * BOSS.chargeSpd;
      e.vy = Math.sin(e.ang) * BOSS.chargeSpd;
      e.actT = BOSS.chargeSec;
      w.ev.push(EV.LEAP, e.x, e.y, 1);
      break;
    case 'ring': {
      const off = w.rng.next() * TAU;
      for (let i = 0; i < BOSS.ringN; i++)
        fireball(w, e.x, e.y - 50, off + (i * TAU) / BOSS.ringN, BOSS.ringSpd, BOSS.shotDmg, e.type);
      w.ev.push(EV.SHOOT, e.x, e.y, 1);
      e.actT = 0.3;
      break;
    }
    case 'fan':
      e.actT = 0.9;
      break;
    case 'bats':
      for (let i = 0; i < BOSS.batsN; i++) {
        const a = (i * TAU) / BOSS.batsN;
        const b = spawnAt(w, E.bat, e.x + Math.cos(a) * 60, e.y + Math.sin(a) * 60);
        if (!b) break;
        b.kb = 0.25;
        b.kx = Math.cos(a);
        b.ky = Math.sin(a);
      }
      smoke(w, e.x, e.y - 40, 0x5b2350, 10, 2);
      w.ev.push(EV.SHOOT, e.x, e.y, 1);
      e.actT = 0.4;
      break;
    case 'fire':
      e.actT = 0.5;
      break;
    case 'spiral':
      e.actT = BOSS.spiralSec;
      e.ang = w.rng.next() * TAU;
      break;
  }
}

function bossAi(w: World, e: Enemy, dx: number, dy: number, d: number, dt: number): void {
  const def = ENEMIES[e.type];
  const rage = e.hp < e.maxHp * BOSS.rage ? BOSS.rageMul : 1;
  const k = attackOf(e);
  if (e.act === 1) {
    e.actT -= dt;
    // Hücum yönü vuruştan hemen önce kilitlenir: yana kaçan kurtulur
    if (k === 'charge' && e.actT > 0.26) e.ang = Math.atan2(w.p.y - e.y, w.p.x - e.x);
    if (e.actT <= 0) release(w, e, k);
    return;
  }
  if (e.act === 2) {
    e.actT -= dt;
    if (k === 'charge') {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (!w.inside(e.x, e.y, -e.r)) {
        w.ev.push(EV.WALL, e.x, e.y);
        sparks(w, e.x, e.y - 30, 0xb0bde0, 14, 280, 1.4);
        e.actT = Math.min(e.actT, 0);
        e.chain = 0;
        // Duvara çarpınca sersemler
        e.cd = 1.4;
      }
    } else if (k === 'fan') {
      e.acc -= dt;
      if (e.acc <= 0) {
        e.acc += 0.3;
        const a = Math.atan2(w.p.y - 16 - (e.y - 60), w.p.x - e.x);
        for (let i = 0; i < BOSS.fanN; i++)
          fireball(
            w,
            e.x,
            e.y - 60,
            a + (i - (BOSS.fanN - 1) / 2) * 0.2,
            BOSS.fanSpd,
            BOSS.shotDmg,
            e.type,
            3.4,
          );
        w.ev.push(EV.SHOOT, e.x, e.y, 1);
      }
    } else if (k === 'spiral') {
      e.ang += BOSS.spiralTurn * dt;
      e.acc -= dt;
      if (e.acc <= 0) {
        e.acc += BOSS.spiralGap;
        for (let i = 0; i < BOSS.spiralArms; i++)
          fireball(
            w,
            e.x,
            e.y - 60,
            e.ang + (i * TAU) / BOSS.spiralArms,
            BOSS.spiralSpd,
            BOSS.shotDmg,
            e.type,
          );
        w.ev.push(EV.SHOOT, e.x, e.y);
      }
    }
    if (e.actT > 0) return;
    if (k === 'charge' && e.chain > 0) {
      e.chain--;
      e.act = 1;
      e.actT = (BOSS.windup * 0.6) / rage;
      e.ang = Math.atan2(w.p.y - e.y, w.p.x - e.x);
      w.ev.push(EV.WIND, e.x, e.y, 1);
      return;
    }
    e.act = 0;
    e.atk++;
    e.cd = Math.max(e.cd, (def.every ?? 2) / rage);
    return;
  }
  if (d > 70) {
    e.x += dx * e.spd * rage * dt;
    e.y += dy * e.spd * rage * dt;
  }
  e.cd -= dt;
  if (e.cd <= 0) beginAttack(w, e, rage);
}

export function updateEnemies(w: World, dt: number): void {
  const p = w.p;
  const en = w.enemies;
  for (let i = en.count - 1; i >= 0; i--) {
    const e = en.items[i];
    const def = ENEMIES[e.type];
    let dx = p.x - e.x;
    let dy = p.y - e.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 0.001;
    dx /= d;
    dy /= d;
    if (e.hit > 0) e.hit -= dt;
    if (e.waveCd > 0) e.waveCd -= dt;
    if (e.orbitCd > 0) e.orbitCd -= dt;
    if (e.dashCd > 0) e.dashCd -= dt;
    if (e.act !== 2 && Math.abs(dx) > 0.12) e.face = dx > 0 ? 1 : -1;

    if (e.enter > 0) {
      // Kapıdan içeri yürür
      e.enter -= dt;
      const s = Math.max(e.spd, 130) + (def.ai === 'boss' ? 20 : 0);
      e.x += e.gx * s * dt;
      e.y += e.gy * s * dt;
    } else if (e.kb > 0) {
      e.kb -= dt;
      e.x += e.kx * SPAWN.knockSpd * dt;
      e.y += e.ky * SPAWN.knockSpd * dt;
    } else if (def.ai === 'chase') {
      e.x += dx * e.spd * dt;
      e.y += dy * e.spd * dt;
    } else if (def.ai === 'bat') {
      const wob = Math.sin(w.t * 7 + e.ph * TAU) * 0.75;
      e.x += (dx - dy * wob) * e.spd * dt;
      e.y += (dy + dx * wob) * e.spd * dt;
    } else if (def.ai === 'claw') clawAi(w, e, dx, dy, d, dt);
    else if (def.ai === 'horned') hornedAi(w, e, dx, dy, d, dt);
    else if (def.ai === 'brute') bruteAi(w, e, dx, dy, d, dt);
    else bossAi(w, e, dx, dy, d, dt);

    // Birbirine binmesinler
    if (def.ai !== 'boss' && e.act !== 2) {
      const n = w.hash.query(e.x, e.y, e.r + MAX_R * 0.6, w.qb);
      let used = 0;
      for (let k = 0; k < n && used < SPAWN.neighbors; k++) {
        const o = en.all[w.qb[k]];
        if (o === e || !o.active) continue;
        const ox = o.x - e.x;
        const oy = o.y - e.y;
        const od = Math.sqrt(ox * ox + oy * oy);
        const m = (e.r + o.r) * 0.92;
        if (od > 0 && od < m) {
          const push = ((m - od) * 0.28) / od;
          e.x -= ox * push;
          e.y -= oy * push;
          used++;
        }
      }
    }
    if (e.enter <= 0) {
      const c = w.clamp(e.x, e.y, e.r * 0.8);
      e.x = c.x;
      e.y = c.y;
    }
    if (d < e.r + PLAYER.r - 3) hurt(w, e.dmg, e.type);
  }
}
