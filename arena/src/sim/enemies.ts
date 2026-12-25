import {
  AI,
  ARENA,
  BOSS_AT,
  BOSS_HP,
  BOSS_LOOP,
  E,
  ENEMIES,
  GATES,
  PHASES,
  PLAYER,
  SECOND_WIND,
  SHARE,
  SPAWN,
  WOLF_AT,
  type BossId,
  type Role,
} from '../config';
import { foeHp } from '../lands';
import { DUEL, FURY } from '../modes';
import { bossAi, warnCircle } from './bosses';
import { boom, fireball, hurt, MAX_R } from './combat';
import type { Enemy } from './entities';
import { EV } from './events';
import { embers, flash, ring, smoke, sparks } from './fx';
import type { World } from './World';

const TAU = Math.PI * 2;

function phase(t: number): (typeof PHASES)[number] {
  let i = 0;
  while (i + 1 < PHASES.length && t >= PHASES[i + 1].from) i++;
  return PHASES[i];
}

export const hpMul = (t: number): number => 1 + t * SPAWN.hpPerSec + t * t * SPAWN.hpLate;

export function spawnAt(
  w: World,
  type: number,
  x: number,
  y: number,
  elite = false,
  mul = 1,
  /** Açık Dünya: canavarın seviyesi (verilmezse bulunulan yerinki) */
  lv = w.land?.level ?? 1,
): Enemy | null {
  const e = w.enemies.acquire();
  if (!e) return null;
  const def = ENEMIES[type];
  const boss = def.ai === 'boss';
  e.type = type;
  e.x = x;
  e.y = y;
  e.scale = elite ? SPAWN.eliteScale : 1;
  e.r = def.r * e.scale;
  const tough = boss ? 1 : w.land ? foeHp(lv) : hpMul(w.age);
  e.maxHp = e.hp = def.hp * tough * (elite ? SPAWN.eliteHp : 1) * mul * w.mods.foeHp;
  e.spd = def.spd * (boss ? 1 : 0.92 + w.rng.next() * 0.16);
  e.dmg = def.dmg * (elite ? 1.3 : 1);
  e.elite = elite;
  e.hit = e.kb = e.kx = e.ky = e.daze = 0;
  e.waveCd = e.orbitCd = e.dashCd = e.burnCd = 0;
  e.ph = w.rng.next();
  e.face = 1;
  e.enter = e.gx = e.gy = 0;
  e.act = e.actT = e.vx = e.vy = 0;
  e.cd = boss ? 2.2 : 0.6 + w.rng.next() * 1.4;
  e.atk = e.chain = e.acc = e.ang = e.z = e.fury = e.age = 0;
  e.fade = 1;
  e.lv = lv;
  e.pack = null;
  e.awake = true;
  e.hook = e.eaten = false;
  e.hx = x;
  e.hy = y;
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

/** Yerden biten: ekranın içinde, oyuncunun hemen dibinde değil. */
function sprout(w: World, type: number, elite = false): Enemy | null {
  const a = w.rng.next() * TAU;
  const d = 150 + w.rng.next() * 130;
  const c = w.clamp(w.p.x + Math.cos(a) * d, w.p.y + Math.sin(a) * d, 40);
  const e = spawnAt(w, type, c.x, c.y, elite);
  if (!e) return null;
  e.enter = 0.7;
  smoke(w, c.x, c.y, 0x4a1a2a, 5, 1.3);
  return e;
}

/** Koşu açılır açılmaz çevreden bir halka iblis yükselir: ilk saniyeler boş geçmez. */
function wake(w: World): void {
  const { p } = w;
  const off = w.rng.next() * TAU;
  const [near, far] = SPAWN.wakeR;
  for (let i = 0; i < SPAWN.wakeN && w.enemies.count < w.cap; i++) {
    const a = off + (i / SPAWN.wakeN) * TAU;
    const d = near + (far - near) * w.rng.next();
    const c = w.clamp(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d * 0.9, 30);
    const e = spawnAt(w, E.imp, c.x, c.y);
    if (!e) return;
    e.enter = 0.55 + 0.3 * w.rng.next();
    smoke(w, c.x, c.y, 0x4a1a2a, 3, 1.1);
    embers(w, c.x, c.y - 8, 3, 18, 0xff7a3a);
  }
  w.ev.push(EV.LEAP, p.x, p.y);
}

function spawnBoss(w: World, id: BossId, hp: number): boolean {
  const top = Math.hypot(w.p.x, w.p.y + ARENA.hh) > 300 ? 1 : w.p.x > 0 ? 0 : 2;
  const e = spawnFromGate(w, E[id], top, false, hp);
  if (!e) return false;
  e.x = GATES[top].x;
  e.enter = 1.1;
  w.boss = e;
  w.bossAt = w.t;
  w.ev.push(EV.BOSS, e.x, e.y, e.type);
  return true;
}

/** Sıradaki boss (sırası bitince baştan döner). */
export const nextBossId = (w: World): BossId =>
  w.order[(w.mode === 'boss' ? w.round : w.bossIdx) % w.order.length];

function updateBossTimer(w: World): void {
  if (w.boss || w.t < w.nextBoss) return;
  const i = w.bossIdx;
  // Kral'dan sonra her gelen biraz daha güçlü
  const late = i - BOSS_AT.length;
  const hp = late < 0 ? BOSS_HP[i] : BOSS_HP[1] * (1.6 + late * BOSS_LOOP.hp);
  if (!spawnBoss(w, nextBossId(w), hp)) return;
  w.bossIdx++;
  w.nextBoss = i + 1 < BOSS_AT.length ? BOSS_AT[i + 1] : w.t + BOSS_LOOP.every;
}

/** Boss Yarışı: mola biter, sıradaki boss girer; dövüşürken az sayıda küçük iblis gelir. */
function updateDuel(w: World, dt: number): void {
  const p = w.p;
  const r = w.round;
  if (!w.boss) {
    if (r > 0) p.hp = Math.min(p.maxHp, p.hp + ((p.maxHp * DUEL.heal) / DUEL.rest) * dt);
    w.restT -= dt;
    // Boss'un resmi inene kadar mola uzar
    if (w.restT > 0 || !w.ready(E[nextBossId(w)])) return;
    if (!spawnBoss(w, nextBossId(w), DUEL.hp * (1 + r * DUEL.hpStep + r * r * DUEL.hpGrow))) return;
    for (let n = r >= DUEL.guards ? 1 + Math.floor((r - DUEL.guards) / 2) : 0; n > 0; n--)
      spawnFromGate(w, [E.claw, E.horned, E.brute][w.rng.int(3)], pickGate(w), true);
    return;
  }
  w.spawnAcc += DUEL.mobs * (1 + r * 0.12) * dt;
  if (w.spawnAcc < 1) return;
  w.spawnAcc = 0;
  if (w.enemies.count <= DUEL.mobsMax + r * DUEL.mobsStep) crowd(w, phase(w.age));
}

const pickId = (w: World, role: Role, age: number): number => {
  const { first, late } = w.cast;
  if (role === 'fast' && age < WOLF_AT) return E.bat;
  const id = age > SECOND_WIND && w.rng.next() < 0.45 ? late[role] : first[role];
  return w.ready(E[id]) ? E[id] : E.imp;
};

/** Aşamanın karışımından bir düşman (ya da öbek) çıkarır. */
function crowd(w: World, ph: (typeof PHASES)[number]): void {
  let total = 0;
  for (const k in ph.mix) total += ph.mix[k as Role]!;
  let r = w.rng.next() * total;
  let role: Role = 'swarm';
  for (const k in ph.mix) {
    role = k as Role;
    r -= ph.mix[role]!;
    if (r < 0) break;
  }
  const type = pickId(w, role, w.age);
  const def = ENEMIES[type];
  // Ağır gelen seyrek, hafif gelen sık çıkar
  const share = SHARE[def.id as keyof typeof SHARE] ?? 1;
  if (share < 1 && w.rng.next() > share) return;
  const n = (def.group ?? 1) * (share > 1 && w.rng.next() < share - 1 ? 2 : 1);
  if (def.ground) {
    // Aynı anda az sayıda koza ve sunak
    let have = 0;
    for (let i = 0; i < w.enemies.count; i++) if (w.enemies.items[i].type === type) have++;
    for (let i = Math.min(n, (type === E.totem ? 2 : 6) - have); i > 0; i--) sprout(w, type);
    return;
  }
  const g = pickGate(w);
  for (let i = n; i > 0; i--) spawnFromGate(w, type, g);
}

/** Hazine iblisi: ara sıra belirir, kaçar; yakalanırsa sandık bırakır. */
export function treasure(w: World): void {
  if (w.t < w.nextGold || w.boss) return;
  w.nextGold = w.t + AI.goldEvery * w.mods.goblin * (0.8 + w.rng.next() * 0.5);
  if (!w.ready(E.gold)) return;
  const e = sprout(w, E.gold);
  if (e) w.ev.push(EV.GOLD_IN, e.x, e.y);
}

export function updateSpawner(w: World, dt: number): void {
  if (w.mode === 'boss') {
    updateDuel(w, dt);
    return;
  }
  if (!w.woken && w.t > SPAWN.wakeAt) {
    w.woken = true;
    wake(w);
  }
  const fury = w.mode === 'fury';
  const age = w.age;
  if (!fury) updateBossTimer(w);
  treasure(w);
  const ph = phase(age);
  let rate = ph.rate * (1 + age * SPAWN.ratePerSec) * w.mods.rate;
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
    w.nextElite += (fury ? FURY.eliteEvery : SPAWN.eliteEvery) * w.mods.elite;
    if (!w.boss) {
      // Şampiyon: koşunun kadrosundan
      const pool: Role[] =
        age < 80
          ? ['swarm', 'swarm', 'fast']
          : age < 150
            ? ['swarm', 'lunge', 'fast']
            : ['lunge', 'shoot', 'heavy', 'fast'];
      const type = pickId(w, pool[w.rng.int(pool.length)], age);
      if (spawnFromGate(w, type === E.wisp ? E.claw : type, pickGate(w), true))
        w.ev.push(EV.ELITE, 0, 0, type);
    }
  }
  if (w.t >= w.nextRush) {
    w.nextRush += fury ? FURY.rushEvery : SPAWN.rushEvery;
    if (!w.boss) {
      const n = SPAWN.rushN + Math.floor(age / 12);
      const mix = pickId(w, 'lunge', age);
      for (let i = 0; i < n && w.enemies.count < w.cap; i++)
        spawnFromGate(w, age > 200 && i % 5 === 0 ? mix : E.imp, i % GATES.length);
      w.ev.push(EV.RUSH, 0, 0, n);
    }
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

/** Kurt: çevrende döner; sırası gelince büzülür ve üstünden atlar. */
function houndAi(w: World, e: Enemy, dx: number, dy: number, d: number, dt: number): void {
  if (e.act === 1) {
    e.actT -= dt;
    if (e.actT > 0) return;
    e.act = 2;
    e.actT = AI.houndLeap;
    e.vx = dx * AI.houndSpd;
    e.vy = dy * AI.houndSpd;
    w.ev.push(EV.LEAP, e.x, e.y);
    return;
  }
  if (e.act === 2) {
    e.actT -= dt;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if (e.actT <= 0) {
      e.act = 0;
      e.cd = AI.houndCd * (0.8 + w.rng.next() * 0.5);
    }
    return;
  }
  e.cd -= dt;
  const R = AI.houndR;
  if (d < R * 1.15 && e.cd <= 0) {
    e.act = 1;
    e.actT = AI.houndWind;
    return;
  }
  const s = e.ph > 0.5 ? 1 : -1;
  // Uzaktaysa yaklaşır, çembere girince döner
  const k = Math.max(-1, Math.min(1, (d - R) / 60));
  const t = Math.sqrt(1 - k * k * 0.8);
  e.x += (dx * k - dy * s * t) * e.spd * dt;
  e.y += (dy * k + dx * s * t) * e.spd * dt;
}

/** Kor Kafa: dibine gelince fitili yanar, sonra patlar. */
function wispAi(w: World, e: Enemy, dx: number, dy: number, d: number, dt: number): void {
  if (e.act === 1) {
    e.actT -= dt;
    // Fitili yanarken de sürüklenir
    e.x += dx * e.spd * 0.35 * dt;
    e.y += dy * e.spd * 0.35 * dt;
    if (e.actT <= 0) {
      boom(w, e, true);
    }
    return;
  }
  if (d < AI.wispRange) {
    e.act = 1;
    e.actT = AI.wispFuse;
    w.ev.push(EV.WIND, e.x, e.y);
    return;
  }
  const wob = Math.sin(w.t * 4 + e.ph * TAU) * 0.45;
  e.x += (dx - dy * wob) * e.spd * dt;
  e.y += (dy + dx * wob) * e.spd * dt;
}

/** Ağıtçı: silinir, yanında belirir, tırpanını geniş bir yayla indirir. */
function wraithAi(w: World, e: Enemy, dx: number, dy: number, d: number, dt: number): void {
  if (e.act === 1) {
    e.actT -= dt;
    e.fade = Math.min(1, e.fade + dt * 5);
    if (e.actT > 0) return;
    e.act = 2;
    e.actT = 0.36;
    w.ev.push(EV.CLEAVE, e.x, e.y);
    return;
  }
  if (e.act === 2) {
    e.actT -= dt;
    if (e.actT <= 0) {
      e.act = 0;
      e.cd = AI.wraithCd * (0.8 + w.rng.next() * 0.4);
    }
    return;
  }
  if (e.act === 3) {
    // Silinmiş: oyuncunun yanına geçer
    e.actT -= dt;
    e.fade = Math.max(0, e.actT / AI.wraithFade);
    if (e.actT > 0) return;
    const a = w.rng.next() * TAU;
    const c = w.clamp(w.p.x + Math.cos(a) * AI.wraithNear, w.p.y + Math.sin(a) * AI.wraithNear, 20);
    e.x = c.x;
    e.y = c.y;
    e.act = 1;
    e.actT = AI.wraithWind;
    warnCircle(w, e.x, e.y, AI.wraithR * e.scale, AI.wraithWind, AI.wraithDmg, e.type);
    smoke(w, e.x, e.y - 30, 0x2a6a5a, 5, 1.3);
    w.ev.push(EV.WIND, e.x, e.y);
    return;
  }
  e.fade = Math.min(1, e.fade + dt * 4);
  e.cd -= dt;
  if (d < AI.wraithRange && e.cd <= 0) {
    e.act = 3;
    e.actT = AI.wraithFade;
    smoke(w, e.x, e.y - 30, 0x2a6a5a, 4, 1.2);
    return;
  }
  // Uzakta süzülerek yaklaşır
  const s = e.ph > 0.5 ? 1 : -1;
  const k = d > 130 ? 1 : 0;
  e.x += (dx * k - dy * s * 0.45) * e.spd * dt;
  e.y += (dy * k + dx * s * 0.45) * e.spd * dt;
}

/** Muhafız: kalkanını sana döner, yaklaşınca omuz atar. */
function guardAi(w: World, e: Enemy, dx: number, dy: number, d: number, dt: number): void {
  if (e.act === 1) {
    e.actT -= dt;
    if (e.actT > 0) return;
    e.act = 2;
    e.actT = AI.guardBash;
    e.vx = dx * AI.guardSpd;
    e.vy = dy * AI.guardSpd;
    w.ev.push(EV.LEAP, e.x, e.y);
    return;
  }
  if (e.act === 2) {
    e.actT -= dt;
    const k = Math.max(0, e.actT / AI.guardBash);
    e.x += e.vx * k * dt;
    e.y += e.vy * k * dt;
    if (e.actT <= 0) {
      e.act = 0;
      e.cd = AI.guardCd;
    }
    return;
  }
  // Yönü yavaş döner: arkasına dolanılabilir
  const want = Math.atan2(dy, dx);
  const t = Math.atan2(Math.sin(want - e.ang), Math.cos(want - e.ang));
  e.ang += Math.max(-1.9 * dt, Math.min(1.9 * dt, t));
  e.cd -= dt;
  if (d < AI.guardRange && e.cd <= 0) {
    e.act = 1;
    e.actT = AI.guardWind;
    w.ev.push(EV.WIND, e.x, e.y);
    return;
  }
  e.x += dx * e.spd * dt;
  e.y += dy * e.spd * dt;
}

/** Koza: süresi dolunca çatlar, içinden pençeliler çıkar. */
function eggAi(w: World, e: Enemy): void {
  if (e.age < AI.eggSec) {
    e.act = e.age > AI.eggSec - 1.2 ? 1 : 0;
    return;
  }
  sparks(w, e.x, e.y - 24, 0xff6a7a, 14, 230, 1.2);
  smoke(w, e.x, e.y - 14, 0x5a1a2a, 5, 1.4);
  ring(w, e.x, e.y, 60, 0xff5a6a, 0.3);
  w.ev.push(EV.HATCH, e.x, e.y);
  const kid = w.ready(E.hound) && w.cast.first.fast === 'hound' ? E.hound : E.claw;
  for (const s of [-1, 1]) {
    const b = spawnAt(w, kid, e.x + s * 14, e.y);
    if (!b) break;
    b.kb = 0.18;
    b.kx = s;
    b.ky = 0.2;
  }
  w.enemies.release(e);
}

/** Kan Sunağı: her atışta çevresindekiler coşar ve biraz iyileşir. */
function totemAi(w: World, e: Enemy, dt: number): void {
  e.cd -= dt;
  e.act = e.cd < 0.55 ? 1 : 0;
  if (e.cd > 0) return;
  e.cd = AI.totemEvery;
  ring(w, e.x, e.y - 10, AI.totemR, 0xff3a4a, 0.55);
  flash(w, e.x, e.y - 96, 1.6, 0xff8a9a, 0.25);
  w.ev.push(EV.PULSE, e.x, e.y);
  for (let i = 0; i < w.enemies.count; i++) {
    const o = w.enemies.items[i];
    if (o === e || o.type === E.gold || ENEMIES[o.type].ai === 'boss') continue;
    const x = o.x - e.x;
    const y = o.y - e.y;
    if (x * x + y * y > AI.totemR * AI.totemR) continue;
    o.fury = AI.totemSec;
    o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.12);
  }
}

/** Hazine iblisi: oyuncudan kaçar, duvara sıkışınca yana kırar; süresi dolunca kaybolur. */
function goldAi(w: World, e: Enemy, dx: number, dy: number, d: number, dt: number): void {
  if (e.age > AI.goldSec) {
    flash(w, e.x, e.y - 26, 3, 0xffd24a, 0.3);
    smoke(w, e.x, e.y - 20, 0x8a6a1a, 9, 1.6);
    w.ev.push(EV.GOLD_OUT, e.x, e.y);
    w.enemies.release(e);
    return;
  }
  let ux = -dx;
  let uy = -dy;
  const m = w.land ? -1e9 : 130;
  // Duvardan içeri iten kuvvet (açık dünyada duvar yok)
  if (e.x < -ARENA.hw + m) ux += (1 - (e.x + ARENA.hw) / m) * 2.4;
  if (e.x > ARENA.hw - m) ux -= (1 - (ARENA.hw - e.x) / m) * 2.4;
  if (e.y < -ARENA.hh + m) uy += (1 - (e.y + ARENA.hh) / m) * 2.4;
  if (e.y > ARENA.hh - m) uy -= (1 - (ARENA.hh - e.y) / m) * 2.4;
  const s = e.ph > 0.5 ? 1 : -1;
  const wob = 0.5 * Math.sin(w.t * 2.6 + e.ph * TAU) + s * 0.35;
  ux += -dy * wob;
  uy += dx * wob;
  const l = Math.hypot(ux, uy) || 1;
  // Uzaktayken soluklanır: yakalanabilir olsun
  const spd = e.spd * (d > 250 ? 0.55 : d < 90 ? 1.12 : 1);
  e.vx += ((ux / l) * spd - e.vx) * Math.min(1, dt * 7);
  e.vy += ((uy / l) * spd - e.vy) * Math.min(1, dt * 7);
  e.x += e.vx * dt;
  e.y += e.vy * dt;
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
    if (e.burnCd > 0) e.burnCd -= dt;
    if (e.fury > 0) e.fury -= dt;
    e.age += dt;
    // Zincire takılı: yerini zincir belirler
    if (e.hook) continue;
    // Sersem iblis kımıldamaz; savruluyor, kapıdan giriyor ya da hamlesinin ortasındaysa önce o biter
    if (e.daze > 0 && e.z <= 0 && e.act !== 2 && e.kb <= 0 && e.enter <= 0) {
      e.daze -= dt;
      continue;
    }
    if (e.act !== 2 && Math.abs(dx) > 0.12) e.face = dx > 0 ? 1 : -1;
    // Coşan hızlanır, ağ ruhunun yanındaki ağırlaşır: ikisi de hareketin saatini değiştirir
    let k = e.fury > 0 ? AI.totemHaste : 1;
    if (w.webSlow > 0 && d < w.webR) k *= def.ai === 'boss' ? 1 - w.webSlow * 0.35 : 1 - w.webSlow;
    const mt = dt * k * w.mods.foeSpd;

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
    } else if (!e.awake) w.land!.idle(w, e, d, mt);
    else if (def.ai === 'chase') {
      e.x += dx * e.spd * mt;
      e.y += dy * e.spd * mt;
    } else if (def.ai === 'bat') {
      const wob = Math.sin(w.t * 7 + e.ph * TAU) * 0.75;
      e.x += (dx - dy * wob) * e.spd * mt;
      e.y += (dy + dx * wob) * e.spd * mt;
    } else if (def.ai === 'claw') clawAi(w, e, dx, dy, d, mt);
    else if (def.ai === 'horned') hornedAi(w, e, dx, dy, d, mt);
    else if (def.ai === 'brute') bruteAi(w, e, dx, dy, d, mt);
    else if (def.ai === 'hound') houndAi(w, e, dx, dy, d, mt);
    else if (def.ai === 'wisp') wispAi(w, e, dx, dy, d, mt);
    else if (def.ai === 'wraith') wraithAi(w, e, dx, dy, d, mt);
    else if (def.ai === 'guard') guardAi(w, e, dx, dy, d, mt);
    else if (def.ai === 'egg') eggAi(w, e);
    else if (def.ai === 'totem') totemAi(w, e, dt);
    else if (def.ai === 'gold') goldAi(w, e, dx, dy, d, mt);
    else bossAi(w, e, dx, dy, d, mt);
    // Davranış sırasında yok olmuş olabilir (patlayan, çatlayan, kaçan)
    if (!e.active) continue;

    // Birbirine binmesinler
    if (def.ai !== 'boss' && !def.ground && e.act !== 2) {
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
    if (w.land) {
      if (e.awake) w.land.tether(w, e, d);
      // Uçan ve sıçrayan eşyaların üstünden geçer
      if (def.ai !== 'boss' && def.ai !== 'bat' && def.ai !== 'wraith' && e.act !== 2)
        w.land.push(e, e.r * 0.6);
    }
    if (e.enter <= 0) {
      const c = w.clamp(e.x, e.y, e.r * 0.8);
      e.x = c.x;
      e.y = c.y;
    }
    if (e.dmg > 0 && e.z < 20 && e.fade > 0.5 && d < e.r + PLAYER.r - 3) hurt(w, e.dmg, e.type);
  }
}
