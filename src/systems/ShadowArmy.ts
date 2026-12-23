import { ARMY, ENEMY_DEFS, LIMITS, PALETTE, SHADOW_DEFS, type ShadowKind } from '../config';
import type { Enemy, Shadow } from './entities';
import { EV } from './Events';
import { spawnRing, spawnSmoke, spawnSparks, spawnSprite } from './FxSpawn';
import { aoeDamageEnemies, damageEnemy, MAX_ENEMY_R, nearestEnemy } from './Combat';
import type { World } from './World';

export const SHADOW_KINDS: ShadowKind[] = ['soldier', 'archer', 'brute', 'general'];
const KIND_INDEX: Record<ShadowKind, number> = { soldier: 0, archer: 1, brute: 2, general: 3 };
export const GENERAL_KIND = KIND_INDEX.general;
const KIND_DEFS = SHADOW_KINDS.map((k) => SHADOW_DEFS[k]);

// Formasyon: Vogel sarmalı (gevşek, doğal görünümlü disk)
const GOLDEN = 2.39996323;
const FORM_X = new Float32Array(LIMITS.shadows);
const FORM_Y = new Float32Array(LIMITS.shadows);
for (let i = 0; i < LIMITS.shadows; i++) {
  const r = ARMY.ringBase + ARMY.ringStep * Math.sqrt(i);
  FORM_X[i] = Math.cos(i * GOLDEN) * r;
  FORM_Y[i] = Math.sin(i * GOLDEN) * r;
}

function takeFormSlot(w: World): number {
  const ft = w.formTaken;
  for (let i = 0; i < ft.length; i++) {
    if (!ft[i]) {
      ft[i] = 1;
      return i;
    }
  }
  return ft.length - 1;
}

/** Düşman öldüğünde çağrılır: ihtimale göre gölgeye dönüştürür ya da en zayıfı güçlendirir. */
export function tryResurrect(w: World, e: Enemy): void {
  const def = ENEMY_DEFS[e.type];
  let chance = 0;
  if (def.resurrect === 'elite') chance = ARMY.resChanceElite;
  else if (def.resurrect === 'normal') chance = w.st.resChance;
  if (chance <= 0 || w.rng.next() >= chance) return;

  let kind = KIND_INDEX[def.shadow];
  if (kind === 0 && w.st.archerChance > 0 && w.rng.next() < w.st.archerChance) kind = 1;

  if (w.shadows.count < w.st.armyLimit && !w.shadows.full) {
    spawnShadow(w, kind, e.x, e.y, e.type);
  } else {
    empowerWeakest(w, e.x, e.y);
  }
}

export function spawnShadow(w: World, kind: number, x: number, y: number, src = 0): Shadow | null {
  const s = w.shadows.acquire();
  if (!s) return null;
  const def = KIND_DEFS[kind];
  s.kind = kind;
  s.src = src;
  s.x = x;
  s.y = y;
  s.vx = s.vy = 0;
  s.r = def.r;
  s.maxHp = s.hp = def.hp * w.st.shadowHpMul;
  s.dmg = def.dmg;
  s.spd = def.spd;
  s.atkCd = def.atkCd;
  s.atkT = 0.2;
  s.smoke = ARMY.smokeSec;
  s.tier = 0;
  s.fid = takeFormSlot(w);
  s.face = 1;
  s.hurt = 0;
  spawnSmoke(w, x, y, PALETTE.shadow, 7, ARMY.smokeSec + 0.15);
  w.ev.push(EV.RESURRECT, x, y, kind);
  w.raised++;
  const n = w.shadows.count;
  if (n > w.peakArmy) w.peakArmy = n;
  for (let i = 0; i < ARMY.milestones.length; i++) {
    const m = ARMY.milestones[i];
    if (n >= m && !(w.legionMask & (1 << i))) {
      w.legionMask |= 1 << i;
      w.ev.push(EV.LEGION, x, y, m);
    }
  }
  return s;
}

/** Ordu dolu: en zayıf gölgeyi güçlendir. */
export function empowerWeakest(w: World, x: number, y: number): void {
  const sh = w.shadows;
  let weakest: Shadow | null = null;
  let score = Infinity;
  for (let i = 0; i < sh.count; i++) {
    const s = sh.items[i];
    if (s.smoke > 0 || s.tier >= ARMY.empowerMaxTier) continue;
    const sc = s.tier * 10000 + s.maxHp;
    if (sc < score) {
      score = sc;
      weakest = s;
    }
  }
  if (!weakest) return;
  weakest.tier++;
  weakest.maxHp *= ARMY.empowerMul;
  weakest.dmg *= ARMY.empowerMul;
  weakest.hp = weakest.maxHp;
  spawnSmoke(w, x, y, PALETTE.shadowLight, 3, 0.35);
  spawnSparks(w, weakest.x, weakest.y, PALETTE.shadowLight, 4, 70);
  w.ev.push(EV.EMPOWER, weakest.x, weakest.y, weakest.tier);
}

export function hurtShadow(w: World, s: Shadow, dmg: number): void {
  if (!s.active || s.smoke > 0) return;
  s.hp -= dmg;
  s.hurt = 0.1;
  if (s.hp <= 0) killShadow(w, s);
}

export function killShadow(w: World, s: Shadow): void {
  if (!s.active) return;
  const x = s.x;
  const y = s.y;
  w.formTaken[s.fid] = 0;
  w.lost++;
  // Dirilişten ayrılsın diye mor duman değil: beyaz ruh göğe yükselir
  spawnSprite(w, 4, x, y - 8, 0.9, 2, -55);
  spawnSparks(w, x, y, 0xffffff, 6, 110);
  w.ev.push(EV.SHADOW_DEATH, x, y, s.kind);
  w.shadows.release(s);
  const lv = w.st.explodeLv;
  if (lv > 0) {
    const R = ARMY.explodeBaseR + ARMY.explodePerLvR * lv;
    spawnSprite(w, 5, x, y, 0.35, R / 24);
    spawnRing(w, x, y, R, 0xff9a3d, 0.4);
    w.ev.push(EV.EXPLODE, x, y, R);
    aoeDamageEnemies(
      w,
      x,
      y,
      R,
      (ARMY.explodeBaseDmg + ARMY.explodePerLvDmg * lv) * w.st.shadowDmgMul,
      false,
    );
  }
}

/** Gölge askerlerin yapay zekası: gevşek formasyon + otomatik saldırı. */
export function updateShadows(w: World, dt: number): void {
  const sh = w.shadows;
  const p = w.p;
  const st = w.st;

  w.hashS.clear();
  for (let i = 0; i < sh.count; i++) {
    const s = sh.items[i];
    w.hashS.insert(s.slot, s.x, s.y);
  }

  const cx = p.x - p.vx * ARMY.trailSec;
  const cy = p.y - p.vy * ARMY.trailSec;
  const accel = Math.min(1, ARMY.accel * dt);

  for (let i = sh.count - 1; i >= 0; i--) {
    const s = sh.items[i];
    if (s.smoke > 0) {
      s.smoke -= dt;
      continue;
    }
    const def = KIND_DEFS[s.kind];
    if (s.atkT > 0) s.atkT -= dt;
    if (s.hurt > 0) s.hurt -= dt;

    const pdx = p.x - s.x;
    const pdy = p.y - s.y;
    const pd2 = pdx * pdx + pdy * pdy;
    const leash = s.kind === 1 ? ARMY.leashArcher : ARMY.leash;
    const spd = s.spd * st.shadowSpdMul;

    let dvx = 0;
    let dvy = 0;
    let target: Enemy | null = null;
    if (pd2 < leash * leash) target = nearestEnemy(w, s.x, s.y, def.aggro);

    if (target) {
      const tx = target.x - s.x;
      const ty = target.y - s.y;
      const td = Math.sqrt(tx * tx + ty * ty) || 0.0001;
      if (s.kind === 1) {
        // Okçu: mesafeyi korur ve ok atar
        const range = def.range ?? 200;
        if (td > range * 0.95) {
          dvx = (tx / td) * spd;
          dvy = (ty / td) * spd;
        } else if (td < range * 0.5) {
          dvx = (-tx / td) * spd * 0.8;
          dvy = (-ty / td) * spd * 0.8;
        }
        if (s.atkT <= 0 && td <= range * 1.05) {
          s.atkT = s.atkCd;
          const a = w.shots.acquire();
          if (a) {
            const sp = def.arrowSpd ?? 380;
            a.kind = 1;
            a.hostile = false;
            a.x = s.x;
            a.y = s.y;
            a.vx = (tx / td) * sp;
            a.vy = (ty / td) * sp;
            a.a = Math.atan2(ty, tx);
            a.t = ARMY.arrowLife;
            a.dmg = s.dmg * st.shadowDmgMul;
            a.pierce = ARMY.arrowPierce;
            a.last0 = a.last1 = -1;
          }
        }
      } else {
        dvx = (tx / td) * spd;
        dvy = (ty / td) * spd;
        if (s.atkT <= 0 && td < s.r + target.r + 6) {
          s.atkT = s.atkCd;
          damageEnemy(w, target, s.dmg * st.shadowDmgMul, tx / td, ty / td, false);
        }
      }
    } else {
      // Formasyonda kal: slot noktasına yumuşak yaklaş
      const ax = cx + FORM_X[s.fid] - s.x;
      const ay = cy + FORM_Y[s.fid] - s.y;
      const ad = Math.sqrt(ax * ax + ay * ay);
      if (ad > 4) {
        // Uzaklaştıkça hızlanır (oyuncuyu yakalayabilsin): en fazla ×1.8
        const boost = 1 + Math.min(ad / 150, 1) * 0.8;
        const sp = Math.min(spd * boost, ad * 4);
        dvx = (ax / ad) * sp;
        dvy = (ay / ad) * sp;
      }
    }

    // Ayrışma (komşu gölgelerden uzaklaş)
    const nn = w.hashS.query(s.x, s.y, ARMY.separationR, w.qb);
    for (let k = 0; k < nn; k++) {
      const o = sh.all[w.qb[k]];
      if (o === s || !o.active) continue;
      const ox = s.x - o.x;
      const oy = s.y - o.y;
      const od = Math.sqrt(ox * ox + oy * oy);
      if (od > 0 && od < ARMY.separationR) {
        const f = (1 - od / ARMY.separationR) * ARMY.separationForce;
        dvx += (ox / od) * f;
        dvy += (oy / od) * f;
      }
    }

    s.vx += (dvx - s.vx) * accel;
    s.vy += (dvy - s.vy) * accel;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.vx > 4) s.face = 1;
    else if (s.vx < -4) s.face = -1;

    // Düşman teması: sürekli hasar
    const cn = w.hashE.query(s.x, s.y, s.r + MAX_ENEMY_R, w.qa);
    let dmgTaken = 0;
    for (let k = 0; k < cn; k++) {
      const e = w.enemies.all[w.qa[k]];
      if (!e.active || e.mist) continue;
      const ex = e.x - s.x;
      const ey = e.y - s.y;
      const m = e.r + s.r;
      if (ex * ex + ey * ey < m * m) dmgTaken += e.dmg;
    }
    if (dmgTaken > 0) {
      s.hp -= dmgTaken * ARMY.contactDps * dt;
      s.hurt = 0.1;
      if (s.hp <= 0) killShadow(w, s);
    } else if (s.hp < s.maxHp) {
      s.hp = Math.min(s.maxHp, s.hp + ARMY.regen * dt);
    }
  }
}
