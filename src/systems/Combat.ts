import { ENEMY_DEFS, ENEMY_INDEX, FX, GEMS, LIMITS, PLAYER, SPAWN } from '../config';
import type { Enemy, Shadow } from './entities';
import { EV } from './Events';
import { addText, spawnRing, spawnSparks, spawnSprite } from './FxSpawn';
import { tryResurrect, hurtShadow } from './ShadowArmy';
import { dropGems, dropHeal } from './XP';
import { hostileShot, spawnEnemy } from './EnemySpawner';
import { spawnFire } from './Zones';
import type { World } from './World';

const TAU = Math.PI * 2;
/** En büyük düşman yarıçapı + pay (uzamsal sorgu için). */
export const MAX_ENEMY_R = 44;

/** `src`: hasarı veren düşman tipi (istatistik için). */
export function hurtPlayer(w: World, dmg: number, src: number): void {
  const p = w.p;
  if (p.inv > 0 || w.over || w.won) return;
  p.hp -= dmg;
  w.killer = src;
  if (w.boss?.final) w.bossHits++;
  p.inv = PLAYER.invSec;
  w.ev.push(EV.PLAYER_HIT, p.x, p.y, dmg);
}

/**
 * Düşmana hasar. `showText` yalnızca kahraman vuruşları için true.
 * (kx,ky) geri tepme yönü (birim vektör).
 */
export function damageEnemy(
  w: World,
  e: Enemy,
  dmg: number,
  kx: number,
  ky: number,
  showText: boolean,
): void {
  if (!e.active || e.mist) return;
  e.hp -= dmg;
  e.hit = 0.1;
  const def = ENEMY_DEFS[e.type];
  if (!e.boss && (kx !== 0 || ky !== 0)) {
    e.kb = SPAWN.knockbackSec;
    e.kx = kx;
    e.ky = ky;
  }
  if (showText) addText(w, e.x, e.y - e.r, Math.round(dmg), def.hitstop ? 0xffd966 : 0xffffff);
  w.ev.push(def.hitstop ? EV.HIT_ELITE : EV.HIT, e.x, e.y, dmg);
  if (e.hp <= 0) killEnemy(w, e);
}

export function killEnemy(w: World, e: Enemy): void {
  if (!e.active) return;
  const def = ENEMY_DEFS[e.type];
  w.kills++;
  w.floorKills++;
  w.ev.push(def.hitstop ? EV.KILL_ELITE : EV.KILL, e.x, e.y, e.r);
  if (e.boss) {
    w.boss = null;
    if (e.final) {
      w.finalKilled = true;
      w.finalX = e.x;
      w.finalY = e.y;
      w.finalType = e.type;
      w.bossSec = w.t - w.bossFrom;
    } else w.minibossKilled = true;
    dropGems(w, e, 12, PLAYER.gemBigValue, true);
    dropHeal(w, e.x, e.y);
  } else {
    dropGems(w, e, 1, e.xp, e.xp >= GEMS.bigThreshold);
    const hc = e.elite ? GEMS.healChanceElite : GEMS.healChance;
    if (w.rng.next() < hc) dropHeal(w, e.x + 6, e.y);
  }
  spawnSparks(w, e.x, e.y, deathColor(def.id), e.boss ? 30 : FX.killSparks);
  if (def.split && !w.won) {
    const ci = ENEMY_INDEX[def.split.child];
    for (let k = 0; k < def.split.n; k++) {
      const a = w.rng.next() * TAU;
      const c = spawnEnemy(w, ci, e.x + Math.cos(a) * 10, e.y + Math.sin(a) * 10);
      if (c) {
        // yavrular anne canının bir kısmını taşır
        c.maxHp = c.hp = Math.max(c.hp, e.maxHp * 0.25);
        c.kb = 0.15;
        c.kx = Math.cos(a);
        c.ky = Math.sin(a);
      }
    }
  }
  if (!w.won) {
    if (def.fire) spawnFire(w, e.x, e.y, def.fire.r, def.fire.sec, def.fire.dmg * w.ch.dmg, e.type);
    // Havuzda kahramanın hançerlerine yer kalsın
    if (def.burst && w.shots.count < LIMITS.shots * 0.6) {
      const off = w.rng.next() * TAU;
      for (let k = 0; k < def.burst; k++) {
        const a = off + (k * TAU) / def.burst;
        hostileShot(w, e.x, e.y, a, def.projSpd ?? 120, (def.projDmg ?? def.dmg) * w.ch.dmg, 1.5, e.type);
      }
    }
    tryResurrect(w, e);
  }
  w.enemies.release(e);
}

/** Kamikaze: temasta patlar, oyuncu ve gölgelere alan hasarı verir. */
export function killSelfDestruct(w: World, e: Enemy): void {
  const def = ENEMY_DEFS[e.type];
  const R = def.explodeR ?? 50;
  const p = w.p;
  const dx = p.x - e.x;
  const dy = p.y - e.y;
  if (dx * dx + dy * dy < (R + p.r) * (R + p.r)) hurtPlayer(w, e.dmg, e.type);
  const n = w.hashS.query(e.x, e.y, R + 20, w.qb);
  for (let i = 0; i < n; i++) {
    const s = w.shadows.all[w.qb[i]];
    if (!s.active) continue;
    const sx = s.x - e.x;
    const sy = s.y - e.y;
    if (sx * sx + sy * sy < (R + s.r) * (R + s.r)) hurtShadow(w, s, e.dmg * 1.5);
  }
  spawnRing(w, e.x, e.y, R, 0xff6a3d, 0.3);
  spawnSparks(w, e.x, e.y, 0xff8a3d, 8);
  w.ev.push(EV.EXPLODE, e.x, e.y, R);
  w.enemies.release(e);
}

/** Dairesel alan hasarı (düşmanlara). */
export function aoeDamageEnemies(
  w: World,
  x: number,
  y: number,
  R: number,
  dmg: number,
  showText: boolean,
): void {
  const n = w.hashE.query(x, y, R + MAX_ENEMY_R, w.qa);
  // Hasar sırasında ölümler hash'i bozmaz (yalnızca active kontrolü gerekir); tamponu yerel tutmak için kopyala.
  for (let i = 0; i < n; i++) {
    const e = w.enemies.all[w.qa[i]];
    if (!e.active) continue;
    const dx = e.x - x;
    const dy = e.y - y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < R + e.r) damageEnemy(w, e, dmg, d > 0 ? dx / d : 0, d > 0 ? dy / d : 0, showText);
  }
}

function deathColor(id: string): number {
  switch (id) {
    case 'runner':
      return 0xb0303f;
    case 'splitter':
    case 'ghoulet':
      return 0x6f8a54;
    case 'kamikaze':
      return 0xb06a4a;
    case 'tank':
      return 0x8a5a2f;
    case 'ranged':
      return 0x38908a;
    case 'wraith':
      return 0x9fd6cf;
    case 'ember':
      return 0xff8a2a;
    case 'star':
      return 0x8a74ff;
    default:
      return 0x8a1a3a;
  }
}

/** Ekrandaki rastgele bir düşman (yoksa null). Rastgele başlangıçtan tarar, allocation yok. */
function randomVisibleEnemy(w: World): Enemy | null {
  const en = w.enemies;
  if (en.count === 0) return null;
  const start = w.rng.int(en.count);
  for (let k = 0; k < en.count; k++) {
    const e = en.items[(start + k) % en.count];
    if (e.mist) continue;
    if (Math.abs(e.x - w.p.x) < w.viewHW - 20 && Math.abs(e.y - w.p.y) < w.viewHH - 60) return e;
  }
  return null;
}

/** Elektrik alanı ve yıldırım fırtınası. */
function updateElectric(w: World, dt: number): void {
  const p = w.p;
  const st = w.st;
  if (st.auraLv > 0) {
    p.auraT -= dt;
    if (p.auraT <= 0) {
      p.auraT = PLAYER.auraTick;
      const dmg = (PLAYER.auraBaseDmg + st.auraLv * PLAYER.auraPerLvDmg) * w.heroDmgMul;
      const n = w.hashE.query(p.x, p.y, st.auraR + MAX_ENEMY_R, w.qa);
      for (let i = 0; i < n; i++) {
        const e = w.enemies.all[w.qa[i]];
        if (!e.active) continue;
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const m = st.auraR + e.r;
        if (dx * dx + dy * dy > m * m) continue;
        spawnSparks(w, e.x, e.y, 0x8fe9ff, 1, 60);
        // Geri tepme yok: alan içeri gireni yakar, itmez
        damageEnemy(w, e, dmg, 0, 0, false);
      }
    }
  }
  if (st.stormLv > 0) {
    p.stormT -= dt;
    if (p.stormT <= 0) {
      p.stormT = PLAYER.stormCdBase - st.stormLv * PLAYER.stormCdPerLv;
      const dmg = (PLAYER.stormBaseDmg + st.stormLv * PLAYER.stormPerLvDmg) * w.heroDmgMul;
      for (let i = 0; i < st.stormLv; i++) {
        const e = randomVisibleEnemy(w);
        if (!e) break;
        const x = e.x;
        const y = e.y;
        spawnSprite(w, 3, x, y + 8, 0.28, 2);
        spawnRing(w, x, y, PLAYER.stormR, 0x8fe9ff, 0.3);
        spawnSparks(w, x, y, 0xe8fbff, 6);
        w.ev.push(EV.LIGHTNING, x, y);
        aoeDamageEnemies(w, x, y, PLAYER.stormR, dmg, true);
      }
    }
  }
}

/** Kahraman silahları: dönen kılıçlar, hançerler, nova, elektrik. */
export function updateHero(w: World, dt: number): void {
  const p = w.p;
  const st = w.st;
  // --- Kılıçlar ---
  p.swordAng += st.swordSpd * dt;
  const n = st.swordCount;
  p.swordN = n;
  const dmg = st.swordDmg * w.heroDmgMul;
  for (let i = 0; i < n; i++) {
    const a = p.swordAng + (i * TAU) / n;
    const sx = p.x + Math.cos(a) * st.swordR;
    const sy = p.y + Math.sin(a) * st.swordR;
    p.sx[i] = sx;
    p.sy[i] = sy;
    p.sa[i] = a;
    const cnt = w.hashE.query(sx, sy, PLAYER.swordHitR + MAX_ENEMY_R, w.qa);
    for (let k = 0; k < cnt; k++) {
      const e = w.enemies.all[w.qa[k]];
      if (!e.active || e.mist || e.swordCd > 0) continue;
      const dx = e.x - sx;
      const dy = e.y - sy;
      if (dx * dx + dy * dy < (e.r + PLAYER.swordHitR) * (e.r + PLAYER.swordHitR)) {
        const ex = e.x - p.x;
        const ey = e.y - p.y;
        const ed = Math.sqrt(ex * ex + ey * ey) || 1;
        e.swordCd = PLAYER.swordHitCd;
        damageEnemy(w, e, dmg, ex / ed, ey / ed, true);
      }
    }
  }

  // --- Hançerler ---
  p.daggerT -= dt;
  if (p.daggerT <= 0) {
    const tg = nearestEnemy(w, p.x, p.y, PLAYER.daggerRange);
    if (tg) {
      p.daggerT = st.daggerCd;
      const base = Math.atan2(tg.y - p.y, tg.x - p.x);
      const dn = st.daggerN;
      for (let i = 0; i < dn; i++) {
        const s = w.shots.acquire();
        if (!s) break;
        const a = base + (i - (dn - 1) / 2) * PLAYER.daggerSpread;
        s.kind = 0;
        s.hostile = false;
        s.x = p.x;
        s.y = p.y;
        s.vx = Math.cos(a) * PLAYER.daggerSpd;
        s.vy = Math.sin(a) * PLAYER.daggerSpd;
        s.a = a;
        s.t = PLAYER.daggerLife;
        s.dmg = PLAYER.daggerDmg * w.heroDmgMul;
        s.pierce = PLAYER.daggerPierce;
        s.last0 = s.last1 = -1;
      }
      w.ev.push(EV.SHOOT, p.x, p.y, 0);
    } else {
      p.daggerT = 0.1;
    }
  }

  updateElectric(w, dt);

  // --- Nova ---
  if (st.novaLv > 0) {
    p.novaT -= dt;
    if (p.novaT <= 0) {
      p.novaT = Math.max(PLAYER.novaCdMin, PLAYER.novaCdBase - st.novaLv * PLAYER.novaCdPerLv);
      const R = PLAYER.novaBaseR + st.novaLv * PLAYER.novaPerLvR;
      spawnRing(w, p.x, p.y, R, 0xffe696, 0.5);
      w.ev.push(EV.NOVA, p.x, p.y, R);
      aoeDamageEnemies(
        w,
        p.x,
        p.y,
        R,
        (PLAYER.novaBaseDmg + st.novaLv * PLAYER.novaPerLvDmg) * w.heroDmgMul,
        true,
      );
    }
  }
}

/** (x,y)'e en yakın aktif düşman; maxR dışındaysa null. hashE'yi kullanır. */
export function nearestEnemy(w: World, x: number, y: number, maxR: number): Enemy | null {
  const n = w.hashE.query(x, y, maxR, w.qa);
  let best: Enemy | null = null;
  let bd = Infinity;
  for (let i = 0; i < n; i++) {
    const e = w.enemies.all[w.qa[i]];
    if (!e.active || e.mist) continue;
    const dx = e.x - x;
    const dy = e.y - y;
    const d = dx * dx + dy * dy;
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}

/** Mermiler: kahraman hançerleri, gölge okları (dost) ve düşman ateş topları (hostile). */
export function updateShots(w: World, dt: number): void {
  const sh = w.shots;
  const p = w.p;
  for (let i = sh.count - 1; i >= 0; i--) {
    const s = sh.items[i];
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.t -= dt;
    if (s.t <= 0) {
      sh.release(s);
      continue;
    }
    if (!s.hostile) {
      const cnt = w.hashE.query(s.x, s.y, 6 + MAX_ENEMY_R, w.qa);
      let dead = false;
      for (let k = 0; k < cnt && !dead; k++) {
        const id = w.qa[k];
        if (id === s.last0 || id === s.last1) continue;
        const e = w.enemies.all[id];
        if (!e.active || e.mist) continue;
        const dx = e.x - s.x;
        const dy = e.y - s.y;
        if (dx * dx + dy * dy < (e.r + 6) * (e.r + 6)) {
          const sp = Math.sqrt(s.vx * s.vx + s.vy * s.vy) || 1;
          damageEnemy(w, e, s.dmg, s.vx / sp, s.vy / sp, s.kind === 0);
          s.last1 = s.last0;
          s.last0 = id;
          if (--s.pierce < 0) {
            sh.release(s);
            dead = true;
          }
        }
      }
    } else {
      const dx = p.x - s.x;
      const dy = p.y - s.y;
      if (dx * dx + dy * dy < (p.r + 5) * (p.r + 5) && p.inv <= 0) {
        hurtPlayer(w, s.dmg, s.src);
        sh.release(s);
        continue;
      }
      const cnt = w.hashS.query(s.x, s.y, 14, w.qb);
      for (let k = 0; k < cnt; k++) {
        const o: Shadow = w.shadows.all[w.qb[k]];
        if (!o.active || o.smoke > 0) continue;
        const ox = o.x - s.x;
        const oy = o.y - s.y;
        if (ox * ox + oy * oy < (o.r + 5) * (o.r + 5)) {
          hurtShadow(w, o, s.dmg);
          sh.release(s);
          break;
        }
      }
    }
  }
}
