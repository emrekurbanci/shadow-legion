import { DUEL } from '../modes';
import { BOLT, COMBO, DASH, DROP, E, ENEMIES, ORBIT, PLAYER, SLASH, SPAWN, WAVE } from '../config';
import { dropAt, dropGem } from './drops';
import type { Enemy } from './entities';
import { EV } from './events';
import { body, cut, embers, flash, lightning, number, ring, smoke, sparks } from './fx';
import type { World } from './World';

const TAU = Math.PI * 2;
export const MAX_R = 62;

/** Oyuncuya hasar. Atılırken ve darbeden hemen sonra dokunulmaz. */
export function hurt(w: World, dmg: number, src: number): boolean {
  const p = w.p;
  if (p.inv > 0 || p.safe > 0 || w.over) return false;
  p.hp -= dmg * w.dmgMul * (1 - w.st.armor);
  p.inv = PLAYER.invSec;
  w.killer = src;
  // Darbe yiyen kombonun yarısını kaybeder
  w.comboN = Math.floor(w.comboN / 2);
  w.comboNext = COMBO.first + Math.floor(w.comboN / COMBO.step) * COMBO.step;
  w.ev.push(EV.HURT, p.x, p.y, dmg);
  sparks(w, p.x, p.y - 26, 0xff5a4e, 7);
  return true;
}

/** Düşmana hasar; (kx,ky) geri tepme yönü (birim), `knock` süresi. */
export function strike(
  w: World,
  e: Enemy,
  dmg: number,
  kx: number,
  ky: number,
  knock: number,
  canCrit = false,
): void {
  if (!e.active) return;
  const crit = canCrit && w.rng.next() < w.st.crit;
  const d = dmg * (crit ? SLASH.critMul : 1);
  const def = ENEMIES[e.type];
  e.hp -= d;
  e.hit = 0.1;
  const mass = Math.min(1, def.mass + (e.elite ? 0.45 : 0));
  if (knock > 0 && mass < 1 && e.act !== 2) {
    e.kb = knock * (1 - mass);
    e.kx = kx;
    e.ky = ky;
  }
  number(w, e.x, e.y - def.tall * e.scale * 0.72, d, crit);
  w.ev.push(crit ? EV.CRIT : EV.HIT, e.x, e.y, d);
  if (e.hp <= 0) kill(w, e, kx, ky);
}

/** Süre bitince dağılan iblis: ikiye ayrılır, sayıya ve komboya girmez, ganimet bırakmaz. */
export function scatter(w: World, e: Enemy, kx: number, ky: number): void {
  if (!e.active) return;
  body(w, e, kx, ky);
  if (w.rng.next() < 0.5) sparks(w, e.x, e.y - ENEMIES[e.type].tall * 0.4, ENEMIES[e.type].color, 5, 210);
  w.enemies.release(e);
}

export function kill(w: World, e: Enemy, kx = 0, ky = 0): void {
  if (!e.active) return;
  const def = ENEMIES[e.type];
  const boss = def.ai === 'boss';
  const big = boss || e.elite || e.type === E.brute;
  w.kills++;
  body(w, e, kx, ky);
  sparks(w, e.x, e.y - def.tall * 0.4, def.color, boss ? 40 : big ? 14 : 7, big ? 260 : 190, big ? 1.5 : 1);
  smoke(w, e.x, e.y - def.tall * 0.25, 0x2a1030, big ? 6 : 1, big ? 1.8 : 1);
  embers(w, e.x, e.y - def.tall * 0.45, boss ? 40 : big ? 12 : 4, def.tall * e.scale * 0.6);
  w.charge(1);
  w.ev.push(big ? EV.KILL_BIG : EV.KILL, e.x, e.y, e.r);
  if (boss) {
    w.boss = null;
    w.bossKills++;
    w.bossDown = w.t;
    for (let i = 0; i < 14; i++) dropAt(w, 1, e.x, e.y, Math.ceil(def.xp / 14), 190);
    for (let i = 0; i < 8; i++) dropAt(w, 3, e.x, e.y, Math.round((def.gold ?? 40) / 8), 170);
    dropAt(w, 2, e.x - 20, e.y, 0, 60);
    dropAt(w, 4, e.x + 10, e.y, 0, 40);
    ring(w, e.x, e.y - 30, 330, def.color, 0.6);
    flash(w, e.x, e.y - 50, 5, 0xffffff, 0.3);
    w.ev.push(EV.BOSS_DEAD, e.x, e.y, e.type);
    if (e.type === E.king && !w.champion && w.mode === 'war') {
      w.champion = true;
      w.ev.push(EV.CHAMPION, e.x, e.y);
    }
    w.sweep(e);
    if (w.mode === 'boss') {
      w.round++;
      w.restT = DUEL.rest;
      dropAt(w, 4, e.x - 14, e.y + 8, 0, 60);
      w.ev.push(EV.REST, e.x, e.y, w.round);
    }
  } else if (e.elite) {
    for (let i = 0; i < 5; i++) dropAt(w, 1, e.x, e.y, 5, 120);
    dropAt(w, 4, e.x, e.y, 0, 30);
    for (let i = 0; i < 3; i++) dropAt(w, 3, e.x, e.y, Math.ceil(SPAWN.eliteGold / 3), 110);
  } else {
    dropGem(w, e.x, e.y, def.xp);
    const r = w.rng.next();
    if (r < DROP.heal) dropAt(w, 2, e.x, e.y, 0, 40);
    else if (r < DROP.heal + DROP.coin) dropAt(w, 3, e.x, e.y, 1 + Math.floor(w.age / 150), 40);
  }
  w.enemies.release(e);
  combo(w);
}

/** Öldürme kombosu: eşiğe gelince çevreye rün patlaması. */
function combo(w: World): void {
  w.comboN++;
  w.comboT = COMBO.window;
  if (w.comboN > w.comboBest) w.comboBest = w.comboN;
  if (w.comboN < w.comboNext) return;
  const n = w.comboNext;
  w.comboNext += COMBO.step;
  w.burst = Math.max(w.burst, 1);
  w.ev.push(EV.COMBO, w.p.x, w.p.y, n);
}

/** Kombo patlaması ayrı adımda işlenir: ölüm zinciri kendi içinde iç içe girmesin. */
export function updateCombo(w: World, dt: number): void {
  if (w.comboT > 0) {
    w.comboT -= dt;
    if (w.comboT <= 0) {
      w.comboN = 0;
      w.comboNext = COMBO.first;
    }
  }
  if (w.burst <= 0) return;
  w.burst = 0;
  const p = w.p;
  ring(w, p.x, p.y, COMBO.r, 0x5ff0ff, 0.45);
  ring(w, p.x, p.y, COMBO.r * 0.7, 0xffffff, 0.3);
  flash(w, p.x, p.y - 20, 3, 0x9ff6ff, 0.22);
  area(w, p.x, p.y, COMBO.r, (COMBO.dmg + COMBO.perLv * p.lv) * w.st.dmg, SLASH.knock * 1.5);
}

/** Dairesel alan hasarı. */
export function area(
  w: World,
  x: number,
  y: number,
  R: number,
  dmg: number,
  knock: number,
  crit = false,
): void {
  const n = w.hash.query(x, y, R + MAX_R, w.qa);
  for (let i = 0; i < n; i++) {
    const e = w.enemies.all[w.qa[i]];
    if (!e.active) continue;
    const dx = e.x - x;
    const dy = e.y - y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    if (d < R + e.r) strike(w, e, dmg, dx / d, dy / d, knock, crit);
  }
}

export function nearest(w: World, x: number, y: number, R: number): Enemy | null {
  const n = w.hash.query(x, y, R + MAX_R, w.qa);
  let best: Enemy | null = null;
  let bd = R;
  for (let i = 0; i < n; i++) {
    const e = w.enemies.all[w.qa[i]];
    if (!e.active) continue;
    const dx = e.x - x;
    const dy = e.y - y;
    const d = Math.sqrt(dx * dx + dy * dy) - e.r;
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}

/** Savuruşun `t` anında yayın ne kadarı geçildi: hızlı başlar, yumuşak durur. */
export const sweep = (t: number, dur: number): number => {
  const k = Math.max(0, Math.min(1, t / dur));
  return k * (2 - k);
};

function startSlash(w: World, target: Enemy): void {
  const p = w.p;
  const st = w.st;
  p.combo = (p.combo + 1) % SLASH.combo;
  p.slashFin = p.combo === 0;
  p.slashDir = -p.slashDir;
  p.slashArc = p.slashFin ? TAU : SLASH.arc;
  p.slashDur = Math.min(p.slashFin ? SLASH.finDur : SLASH.dur, st.slashCd * 0.7);
  const aim = Math.atan2(target.y - p.y, target.x - p.x);
  p.slashA = aim - (p.slashDir * (p.slashFin ? Math.PI : p.slashArc)) / 2;
  p.slashReach = st.reach * (p.slashFin ? st.finReach : 1);
  p.slashDmg = st.slashDmg * (p.slashFin ? st.finDmg : 1);
  p.slashN = st.crescents;
  p.slashT = 0;
  p.slashCd = st.slashCd;
  if (Math.abs(Math.cos(aim)) > 0.2) p.face = Math.cos(aim) > 0 ? 1 : -1;
  if (p.slashFin) {
    ring(w, p.x, p.y, p.slashReach * 1.12, 0x5ff0ff, 0.38);
    w.ev.push(EV.FINISH, p.x, p.y);
  } else w.ev.push(EV.SLASH, p.x, p.y);
}

/** Ula: kılıç yayı geçerken değdiği düşmanı vurur. */
function updateSlash(w: World, dt: number): void {
  const p = w.p;
  p.slashCd -= dt;
  if (p.slashCd <= 0) {
    const tg = nearest(w, p.x, p.y, w.st.reach + SLASH.seek);
    if (tg) startSlash(w, tg);
    else p.slashCd = 0.05;
  }
  if (p.slashT >= p.slashDur) {
    p.slashT += dt;
    return;
  }
  const k0 = sweep(p.slashT, p.slashDur);
  p.slashT += dt;
  const k1 = sweep(p.slashT, p.slashDur);
  const pad = p.slashFin ? 0 : SLASH.pad;
  const span = p.slashArc + pad * 2;
  const R = p.slashReach;
  const n = w.hash.query(p.x, p.y, R + MAX_R, w.qa);
  for (let i = 0; i < n; i++) {
    const e = w.enemies.all[w.qa[i]];
    if (!e.active) continue;
    const dx = e.x - p.x;
    const dy = e.y - p.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    if (d > R + e.r) continue;
    const a = Math.atan2(dy, dx);
    for (let c = 0; c < p.slashN && e.active; c++) {
      let rel = p.slashDir * (a - p.slashA - (c * TAU) / p.slashN) + pad;
      rel -= Math.floor(rel / TAU) * TAU;
      if (rel < k0 * span || rel >= k1 * span) continue;
      cut(w, e.x, e.y - ENEMIES[e.type].tall * 0.42, a + (Math.PI / 2) * p.slashDir, 0.8 + e.r / 26);
      strike(w, e, p.slashDmg, dx / d, dy / d, SLASH.knock * (p.slashFin ? 1.5 : 1), true);
    }
  }
}

/** Atılma yolundaki düşmanları keser. */
export function dashCut(w: World): void {
  const p = w.p;
  const n = w.hash.query(p.x, p.y, DASH.width + MAX_R, w.qa);
  for (let i = 0; i < n; i++) {
    const e = w.enemies.all[w.qa[i]];
    if (!e.active || e.dashCd > 0) continue;
    const dx = e.x - p.x;
    const dy = e.y - p.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    if (d > DASH.width + e.r) continue;
    e.dashCd = 0.4;
    // Yana it: yol açılsın
    const side = dx * -p.dashY + dy * p.dashX >= 0 ? 1 : -1;
    cut(w, e.x, e.y - ENEMIES[e.type].tall * 0.42, Math.atan2(p.dashY, p.dashX), 1.1);
    strike(w, e, w.st.slashDmg * w.st.dashDmg, -p.dashY * side, p.dashX * side, SLASH.knock, true);
  }
}

export function updateWeapons(w: World, dt: number): void {
  const p = w.p;
  const st = w.st;
  if (p.dashT > 0) dashCut(w);
  updateSlash(w, dt);

  // Rün dalgası
  if (st.waveN > 0) {
    p.waveCd -= dt;
    if (p.waveCd <= 0) {
      const tg = nearest(w, p.x, p.y, 420);
      if (!tg) p.waveCd = 0.15;
      else {
        p.waveCd = WAVE.cd;
        const base = Math.atan2(tg.y - p.y, tg.x - p.x);
        // 1, 1, 2, 2, 3 dalga
        const n = 1 + Math.floor((st.waveN - 1) / 2);
        for (let i = 0; i < n; i++) {
          const s = w.shots.acquire();
          if (!s) break;
          const a = base + (i - (n - 1) / 2) * WAVE.spread;
          s.kind = 0;
          s.x = p.x + Math.cos(a) * 20;
          s.y = p.y + Math.sin(a) * 20;
          s.vx = Math.cos(a) * WAVE.spd;
          s.vy = Math.sin(a) * WAVE.spd;
          s.a = a;
          s.t = s.max = WAVE.life;
          s.r = WAVE.r;
          s.dmg = st.waveDmg;
        }
        w.ev.push(EV.WAVE, p.x, p.y);
      }
    }
  }

  // Yıldırım
  if (st.boltN > 0) {
    p.boltCd -= dt;
    if (p.boltCd <= 0) {
      p.boltCd = st.boltCd;
      for (let i = 0; i < st.boltN; i++) {
        const e = w.visibleEnemy();
        if (!e) break;
        const { x, y } = e;
        lightning(w, x, y);
        ring(w, x, y, BOLT.r, 0x9ff6ff, 0.26);
        sparks(w, x, y, 0xd9fdff, 5, 220);
        w.ev.push(EV.BOLT, x, y);
        area(w, x, y, BOLT.r, st.boltDmg, 0.05);
      }
    }
  }

  // Rün kalkanı
  if (st.orbitN > 0) {
    p.orbitA += ORBIT.spd * dt;
    for (let i = 0; i < st.orbitN; i++) {
      const a = p.orbitA + (i * TAU) / st.orbitN;
      const x = p.x + Math.cos(a) * ORBIT.r;
      const y = p.y - 18 + Math.sin(a) * ORBIT.r * 0.86;
      const n = w.hash.query(x, y + 14, ORBIT.hit + MAX_R, w.qa);
      for (let k = 0; k < n; k++) {
        const e = w.enemies.all[w.qa[k]];
        if (!e.active || e.orbitCd > 0) continue;
        const dx = e.x - x;
        const dy = e.y - y - 14;
        if (dx * dx + dy * dy > (ORBIT.hit + e.r) * (ORBIT.hit + e.r)) continue;
        e.orbitCd = ORBIT.cd;
        const ex = e.x - p.x;
        const ey = e.y - p.y;
        const d = Math.sqrt(ex * ex + ey * ey) || 1;
        strike(w, e, st.orbitDmg, ex / d, ey / d, 0.07);
      }
    }
  }
}

export function fireball(
  w: World,
  x: number,
  y: number,
  a: number,
  spd: number,
  dmg: number,
  src: number,
  life = 4.5,
): boolean {
  const s = w.shots.acquire();
  if (!s) return false;
  s.kind = 1;
  s.x = x;
  s.y = y;
  s.vx = Math.cos(a) * spd;
  s.vy = Math.sin(a) * spd;
  s.a = a;
  s.t = s.max = life;
  s.r = 8;
  s.dmg = dmg;
  s.src = src;
  return true;
}

export function updateShots(w: World, dt: number): void {
  const sh = w.shots;
  const p = w.p;
  for (let i = sh.count - 1; i >= 0; i--) {
    const s = sh.items[i];
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.t -= dt;
    if (s.t <= 0 || !w.inside(s.x, s.y, 10)) {
      if (s.kind === 1) smoke(w, s.x, s.y, 0xff7a2a, 1, 0.6);
      sh.release(s);
      continue;
    }
    if (s.kind === 0) {
      const n = w.hash.query(s.x, s.y, s.r + MAX_R, w.qa);
      const v = Math.sqrt(s.vx * s.vx + s.vy * s.vy) || 1;
      for (let k = 0; k < n; k++) {
        const e = w.enemies.all[w.qa[k]];
        if (!e.active || e.waveCd > 0) continue;
        const dx = e.x - s.x;
        const dy = e.y - s.y;
        if (dx * dx + dy * dy > (s.r + e.r) * (s.r + e.r)) continue;
        e.waveCd = 0.28;
        strike(w, e, s.dmg, s.vx / v, s.vy / v, 0.1, true);
      }
      // Dalga ateş toplarını da siler
      for (let k = sh.count - 1; k >= 0; k--) {
        const o = sh.items[k];
        if (o.kind !== 1) continue;
        const dx = o.x - s.x;
        const dy = o.y - s.y;
        if (dx * dx + dy * dy < s.r * s.r) {
          sparks(w, o.x, o.y, 0xffb45a, 3);
          o.t = 0;
        }
      }
      continue;
    }
    // Ateş topu: gövdenin ortasına bakar
    const dx = p.x - s.x;
    const dy = p.y - 16 - s.y;
    if (dx * dx + dy * dy < (PLAYER.r + s.r) * (PLAYER.r + s.r) && hurt(w, s.dmg, s.src)) {
      sparks(w, s.x, s.y, 0xffb45a, 5);
      sh.release(s);
    }
  }
}
