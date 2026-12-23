import { BOSS_FX, ENEMY_DEFS, ENEMY_INDEX, RUN, SPAWN, WAVES, type BossDef } from '../config';
import { CHAPTERS } from '../meta/data';
import { floorTime, isBossFloor, TOWER, towerBossHp, towerHp } from '../meta/tower';
import { EV } from './Events';
import type { Enemy } from './entities';
import { hurtPlayer, killSelfDestruct } from './Combat';
import { spawnRing } from './FxSpawn';
import type { World } from './World';
import { spawnBomb } from './Zones';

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
    const mix: Record<string, number> = {};
    for (const k of Object.keys(wv.mix)) mix[k] = wv.mix[k] * (ch.mix[k] ?? 1);
    if (ch.extra && wv.from >= ch.extra.from) mix[ch.extra.id] = ch.extra.weight;
    const keys = Object.keys(mix);
    const ids = new Int32Array(keys.length);
    const cum = new Float32Array(keys.length);
    let total = 0;
    keys.forEach((k, i) => {
      const idx = ENEMY_INDEX[k];
      if (idx === undefined) throw new Error(`Bilinmeyen düşman tipi: ${k}`);
      ids[i] = idx;
      total += mix[k];
      cum[i] = total;
    });
    return { from: wv.from, rate: wv.rate, ids, cum, total };
  }),
);

function currentWave(theme: number, t: number): CompiledWave {
  const c = COMPILED[theme];
  let i = 0;
  while (i + 1 < c.length && t >= c[i + 1].from) i++;
  return c[i];
}

export function spawnEnemy(w: World, typeIdx: number, x: number, y: number, hpMul = 1): Enemy | null {
  const e = w.enemies.acquire();
  if (!e) return null;
  const def = ENEMY_DEFS[typeIdx];
  // Kulede zorluk zamana değil kata bağlıdır (w.ch.hp)
  const scale = def.noScale || w.tower ? 1 : 1 + w.t * SPAWN.hpPerSec;
  const chHp = w.tower ? w.ch.hp : 1 + (w.ch.hp - 1) * Math.min(1, SPAWN.rampFrom + w.t / SPAWN.rampSec);
  e.type = typeIdx;
  e.x = x;
  e.y = y;
  e.r = def.r;
  e.maxHp = e.hp = def.hp * scale * hpMul * chHp;
  e.spd = def.spd;
  e.dmg = def.dmg * (def.boss ? bossMul(w) : w.ch.dmg);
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
  e.chain = 0;
  e.specT = (def.boss?.specialCd ?? 0) * 0.6;
  e.specOn = 0;
  e.mist = false;
  e.phT = def.phase ? def.phase.solid * (0.4 + w.rng.next()) : 0;
  return e;
}

export function hostileShot(
  w: World,
  x: number,
  y: number,
  a: number,
  spd: number,
  dmg: number,
  life: number,
  src: number,
): boolean {
  const s = w.shots.acquire();
  if (!s) return false;
  s.kind = 2;
  s.hostile = true;
  s.x = x;
  s.y = y;
  s.vx = Math.cos(a) * spd;
  s.vy = Math.sin(a) * spd;
  s.a = a;
  s.t = life;
  s.dmg = dmg;
  s.src = src;
  s.pierce = 0;
  s.last0 = s.last1 = -1;
  return true;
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

/** Boss gelebildiyse true. Havuz doluysa (300 düşman) sonraki adımda yeniden denenir. */
function spawnBoss(w: World, id: string, hpMul = 1): boolean {
  // Ekranın hemen üstünden iner: oyuncu gelişini görsün
  const e = spawnEnemy(w, ENEMY_INDEX[id], w.p.x, w.p.y - w.viewHH + 20, hpMul);
  if (!e) return false;
  w.boss = e;
  w.bossFrom = w.t;
  w.bossHits = 0;
  w.ev.push(EV.BOSS_SPAWN, e.x, e.y, e.final ? 1 : 0);
  return true;
}

export function updateSpawner(w: World, dt: number): void {
  let rate = w.ch.rate;
  if (w.tower) {
    if (w.gateT > 0) {
      w.gateT -= dt;
      return;
    }
    if (isBossFloor(w.floor) && !w.bossDone) {
      w.bossDone = spawnBoss(w, w.ch.boss, towerBossHp(w.floor) / towerHp(w.floor));
    }
    rate *= 1 + (TOWER.rushMax - 1) * Math.max(0, 1 - w.enemies.count / TOWER.rushBelow);
  } else {
    if (!w.minibossDone && w.t >= RUN.minibossAt) {
      w.minibossDone = spawnBoss(w, 'miniboss');
    }
    // Mini-boss hâlâ hayattaysa final boss onu bekler
    if (!w.bossDone && w.t >= RUN.bossAt && !w.boss) {
      w.bossDone = spawnBoss(w, w.ch.boss);
    }
  }
  const wave = currentWave(w.theme, w.tower ? floorTime(w.floor) : w.t);
  if (w.boss) {
    // Kulede lord uzun yaşarsa dalga yeniden yoğunlaşır: dövüş sonsuza dek sürmesin
    const late = w.tower ? Math.max(0, w.t - w.bossFrom - TOWER.enrageAt) / TOWER.enrageSec : 0;
    rate *= Math.min(1.5, RUN.bossWaveMul + late);
  }
  w.spawnAcc += wave.rate * rate * dt;
  while (w.spawnAcc >= 1) {
    w.spawnAcc -= 1;
    if (w.enemies.count >= w.enemyCap - 4) {
      w.spawnAcc = Math.min(w.spawnAcc, 2);
      break;
    }
    spawnAtRing(w, pickType(w, wave));
  }
  if (w.tower) {
    // Her katın başında kata göre boynuzlu şövalyeler
    if (w.floorElites > 0 && w.floorKills >= 6) {
      w.floorElites--;
      spawnAtRing(w, ENEMY_INDEX.elite);
    }
  } else if (w.t >= w.nextElite) {
    w.nextElite += SPAWN.eliteEvery;
    if (!w.boss) spawnAtRing(w, ENEMY_INDEX.elite);
  }
}

/** Boss saldırılarının hasar çarpanı. Kulede lordlar duvar olmasın diye daha yavaş artar. */
const bossMul = (w: World): number => w.ch.dmg * (w.tower ? TOWER.bossDmg : 1);

function warnCharge(w: World, e: Enemy, sec: number): void {
  e.windup = sec;
  spawnRing(w, e.x, e.y, e.r * 2.2, 0xff4d5e, sec);
  w.ev.push(EV.BOSS_CHARGE, e.x, e.y);
}

function startSpecial(w: World, e: Enemy, kind: NonNullable<BossDef['special']>): void {
  const p = w.p;
  if (kind === 'spiral') {
    e.specOn = BOSS_FX.spiralSec;
    e.specAcc = 0;
    e.specA = w.rng.next() * TAU;
    return;
  }
  if (kind === 'summon') {
    const off = w.rng.next() * TAU;
    for (let i = 0; i < BOSS_FX.summonN; i++) {
      const a = off + (i * TAU) / BOSS_FX.summonN;
      const m = spawnEnemy(
        w,
        ENEMY_INDEX.wraith,
        p.x + Math.cos(a) * BOSS_FX.summonDist,
        p.y + Math.sin(a) * BOSS_FX.summonDist,
      );
      if (!m) break;
      // Sisin içinden çıkarlar: oyuncu yerlerini görüp hazırlanabilsin
      m.mist = true;
      m.phT = 1 + i * 0.12;
    }
    w.ev.push(EV.BLINK, e.x, e.y);
    return;
  }
  for (let i = 0; i < BOSS_FX.bombN; i++) {
    const a = w.rng.next() * TAU;
    const d = i === 0 ? 0 : 70 + w.rng.next() * (BOSS_FX.bombSpread - 70);
    // İlki oyuncunun gittiği yere: durmayan kurtulur, düz kaçan değil
    const x = p.x + (i === 0 ? p.vx * 0.7 : Math.cos(a) * d);
    const y = p.y + (i === 0 ? p.vy * 0.7 : Math.sin(a) * d);
    spawnBomb(w, x, y, BOSS_FX.bombR, BOSS_FX.bombWarn + i * 0.12, BOSS_FX.bombDmg * bossMul(w), e.type);
  }
  w.ev.push(EV.BOMB, e.x, e.y);
}

function blink(w: World, e: Enemy): void {
  const a = w.rng.next() * TAU;
  spawnRing(w, e.x, e.y, e.r * 1.8, 0xa77bff, 0.35);
  e.x = w.p.x + Math.cos(a) * BOSS_FX.blinkDist;
  e.y = w.p.y + Math.sin(a) * BOSS_FX.blinkDist;
  spawnRing(w, e.x, e.y, e.r * 1.8, 0xc9adff, 0.45);
  e.chargeT = Math.max(e.chargeT, 1.2);
  w.ev.push(EV.BLINK, e.x, e.y);
}

/** Boss davranışı: yürü → mermi halkası → uyar ve hücum et; bazılarında özel saldırı. */
function updateBoss(w: World, e: Enemy, b: BossDef, dx: number, dy: number, dt: number): void {
  if (e.charge > 0) {
    e.charge -= dt;
    e.x += e.cvx * dt;
    e.y += e.cvy * dt;
    if (e.charge <= 0 && e.chain > 0) {
      e.chain--;
      warnCharge(w, e, b.windup * 0.55);
    }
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
  if (e.specOn > 0) {
    e.specOn -= dt;
    e.specA += BOSS_FX.spiralTurn * dt;
    e.specAcc -= dt;
    if (e.specAcc <= 0) {
      e.specAcc += BOSS_FX.spiralGap;
      for (let k = 0; k < BOSS_FX.spiralArms; k++) {
        const a = e.specA + (k * TAU) / BOSS_FX.spiralArms;
        hostileShot(w, e.x, e.y, a, BOSS_FX.spiralSpd, BOSS_FX.spiralDmg * bossMul(w), 4, e.type);
      }
    }
    if (e.specOn <= 0) blink(w, e);
    return;
  }
  e.x += dx * e.spd * dt;
  e.y += dy * e.spd * dt;
  if (b.special) {
    e.specT -= dt;
    if (e.specT <= 0) {
      e.specT = b.specialCd ?? 8;
      startSpecial(w, e, b.special);
      return;
    }
  }
  e.chargeT -= dt;
  if (e.chargeT <= 0) {
    e.chargeT = b.chargeCd;
    e.chain = b.chain ?? 0;
    warnCharge(w, e, b.windup);
    return;
  }
  e.volleyT -= dt;
  if (e.volleyT <= 0) {
    e.volleyT = b.volleyCd;
    const off = w.rng.next() * TAU;
    const vn = b.volleyN + w.ch.volleyAdd;
    for (let i = 0; i < vn; i++) {
      hostileShot(w, e.x, e.y, off + (i * TAU) / vn, b.volleySpd, b.volleyDmg * bossMul(w), 4, e.type);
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
    if (def.phase) {
      e.phT -= dt;
      if (e.phT <= 0) {
        e.mist = !e.mist;
        e.phT = e.mist ? def.phase.mist : def.phase.solid;
      }
    }

    if (e.kb > 0) {
      e.kb -= dt;
      e.x += e.kx * SPAWN.knockbackSpeed * dt;
      e.y += e.ky * SPAWN.knockbackSpeed * dt;
    } else if (def.boss) {
      updateBoss(w, e, def.boss, dx, dy, dt);
    } else if (def.ai === 'chase') {
      const sp = e.mist ? e.spd * 1.5 : e.spd;
      e.x += dx * sp * dt;
      e.y += dy * sp * dt;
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
        const dmg = (def.projDmg ?? def.dmg) * w.ch.dmg;
        if (hostileShot(w, e.x, e.y, Math.atan2(dy, dx), def.projSpd ?? 170, dmg, 3, e.type)) {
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
    if (d < e.r + p.r && !e.mist) {
      if (def.ai === 'kamikaze') {
        killSelfDestruct(w, e);
        continue;
      }
      if (p.inv <= 0) hurtPlayer(w, e.dmg, e.type);
    }
  }
}
