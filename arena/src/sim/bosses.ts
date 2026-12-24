import { ARENA, BOSS, DASH, E, ENEMIES, MOON, PLAYER, SOUL, type Attack } from '../config';
import { fireball, hurt, MAX_R, orb, slashWave, strike } from './combat';
import type { Enemy, Zone } from './entities';
import { EV } from './events';
import { flash, ring, smoke, sparks } from './fx';
import { spawnAt } from './enemies';
import type { World } from './World';

const TAU = Math.PI * 2;

// ---------- Yerdeki tehlikeler ----------
/** kind: 0 patlayan daire, 1 genişleyen halka, 2 ağ, 3 dönen ışın, 4 yanan toprak, 5 çizgi kesik, 6 oyuncunun ateşi */
function zone(
  w: World,
  kind: number,
  x: number,
  y: number,
  r: number,
  sec: number,
  dmg: number,
  src: number,
): Zone | null {
  const z = w.zones.acquire();
  if (!z) return null;
  z.kind = kind;
  z.x = x;
  z.y = y;
  z.r = r;
  z.t = z.max = sec;
  z.dmg = dmg;
  z.hit = false;
  z.src = src;
  z.a = 0;
  z.va = 0;
  z.wait = 0;
  z.len = 0;
  return z;
}
export const warnCircle = (
  w: World,
  x: number,
  y: number,
  r: number,
  sec: number,
  dmg: number,
  src: number,
): Zone | null => zone(w, 0, x, y, r, sec, dmg, src);

export function shockwave(w: World, x: number, y: number, dmg: number, src: number): void {
  zone(w, 1, x, y, 40, (BOSS.waveR - 40) / BOSS.waveSpd, dmg, src);
}
export function burn(w: World, x: number, y: number, sec: number = BOSS.burnSec, src = E.cerberus): void {
  zone(w, 4, x, y, BOSS.burnR, sec, BOSS.burnDmg, src);
}
/** Üç Başlı'nın ruhu: koşanın ardında yanan iz. */
export function trail(w: World): void {
  zone(w, 6, w.p.x, w.p.y, SOUL.trailR, SOUL.trailSec, w.st.trail * 0.3, 0);
}
/** Uçları (x, y)'den iki yana `len` uzanan kesik; `wait` sonra vurur. */
function line(
  w: World,
  x: number,
  y: number,
  a: number,
  len: number,
  wait: number,
  src: number,
): Zone | null {
  const z = zone(w, 5, x, y, BOSS.lineW, wait + 0.16, BOSS.lineDmg, src);
  if (z) {
    z.a = a;
    z.len = len;
    z.wait = wait;
  }
  return z;
}

export function updateZones(w: World, dt: number): void {
  const p = w.p;
  const zs = w.zones;
  w.sticky = 1;
  for (let i = zs.count - 1; i >= 0; i--) {
    const z = zs.items[i];
    z.t -= dt;
    const dx = p.x - z.x;
    const dy = p.y - z.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    switch (z.kind) {
      case 0:
        if (z.t > 0) break;
        if (d < z.r + PLAYER.r * 0.4) hurt(w, z.dmg, z.src);
        ring(w, z.x, z.y, z.r * 1.1, 0xff8a3a, 0.32);
        sparks(w, z.x, z.y, 0xffa24a, 10, 260, 1.3);
        smoke(w, z.x, z.y, 0x3a2026, 4, 1.5);
        w.ev.push(EV.BOOM, z.x, z.y, z.r);
        break;
      case 1:
        z.r += BOSS.waveSpd * dt;
        if (!z.hit && Math.abs(d - z.r) < 15) {
          z.hit = true;
          hurt(w, z.dmg, z.src);
        }
        break;
      case 2:
        // Ağ açıldıktan sonra tutar; atılan kurtulur
        if (z.max - z.t > 0.4 && d < z.r && p.dashT <= 0) w.sticky = BOSS.webSlow;
        break;
      case 3: {
        // Işın sahibine bağlı döner
        const b = w.boss;
        if (!b || b.type !== z.src) {
          z.t = 0;
          break;
        }
        z.x = b.x;
        z.y = b.y;
        if (z.wait > 0) {
          z.wait -= dt;
          break;
        }
        z.a += z.va * dt;
        const ux = Math.cos(z.a);
        const uy = Math.sin(z.a);
        const rx = p.x - b.x;
        const ry = p.y - b.y;
        const al = rx * ux + ry * uy;
        if (al > 10 && al < z.len && Math.abs(rx * uy - ry * ux) < z.r + PLAYER.r * 0.5)
          hurt(w, z.dmg, z.src);
        break;
      }
      case 4:
        if (d < z.r + 4) hurt(w, z.dmg, z.src);
        break;
      case 5: {
        if (z.wait > 0) {
          z.wait -= dt;
          if (z.wait <= 0) w.ev.push(EV.CLEAVE, z.x, z.y);
          break;
        }
        const ux = Math.cos(z.a);
        const uy = Math.sin(z.a);
        if (!z.hit && Math.abs(dx * ux + dy * uy) < z.len && Math.abs(dx * uy - dy * ux) < z.r) {
          z.hit = true;
          hurt(w, z.dmg, z.src);
        }
        break;
      }
      case 6: {
        const n = w.hash.query(z.x, z.y, z.r + MAX_R, w.qb);
        for (let k = 0; k < n; k++) {
          const e = w.enemies.all[w.qb[k]];
          if (!e.active || e.burnCd > 0) continue;
          if (Math.hypot(e.x - z.x, e.y - z.y) > z.r + e.r) continue;
          e.burnCd = 0.3;
          strike(w, e, z.dmg, 0, 0, 0);
        }
        break;
      }
      default:
        break;
    }
    if (z.t <= 0) zs.release(z);
  }
}

// ---------- Boss'lar ----------
/** Boss'un o anki saldırısı (çizim uyarı şeridini ve hareketi buna göre seçer). */
export const attackOf = (e: Enemy): Attack => {
  const a = ENEMIES[e.type].attacks!;
  return a[e.atk % a.length];
};
/** Uyarı şeridi gösterilen, düz çizgide giden saldırılar */
export const isRush = (k: Attack): boolean => k === 'charge' || k === 'slashes';

export const rageOf = (w: World, e: Enemy): number =>
  e.hp < e.maxHp * (w.moon >= MOON.rage ? 0.62 : BOSS.rage) || w.t - w.bossAt > BOSS.rageAt
    ? BOSS.rageMul
    : 1;

/** Oyuncunun `sec` saniye sonra olacağı yer */
function ahead(w: World, sec: number): { x: number; y: number } {
  return w.clamp(w.p.x + w.p.vx * sec, w.p.y + w.p.vy * sec, 24);
}

function beginAttack(w: World, e: Enemy, rage: number): void {
  const p = w.p;
  const k = attackOf(e);
  e.act = 1;
  e.actT = BOSS.windup / rage;
  e.ang = Math.atan2(p.y - e.y, p.x - e.x);
  switch (k) {
    case 'slam':
      warnCircle(w, e.x, e.y, BOSS.slamR, e.actT, BOSS.slamDmg, e.type);
      break;
    case 'whirl':
      warnCircle(w, e.x, e.y, BOSS.slamR * 0.95, (e.actT *= 0.75), BOSS.slamDmg * 0.8, e.type);
      break;
    case 'charge':
    case 'slashes':
      e.chain = (ENEMIES[e.type].chain ?? 0) + (rage > 1 && k === 'slashes' ? 1 : 0);
      if (k === 'slashes') e.actT *= 0.62;
      break;
    case 'ring':
    case 'fan':
    case 'bats':
    case 'orbs':
    case 'eggs':
    case 'howl':
    case 'waves':
    case 'breath':
      e.actT *= 0.6;
      break;
    case 'blink':
      e.actT *= 0.45;
      break;
    case 'fire':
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
      break;
    case 'pillars': {
      // Halkalar dışa doğru sırayla patlar; aralarında geçilecek boşluk kalır
      const off = w.rng.next() * TAU;
      for (let q = 0; q < BOSS.pillarN; q++) {
        const R = 105 + q * 92;
        const n = 6 + q * 5;
        for (let i = 0; i < n; i++) {
          const a = off + q * 0.35 + (i * TAU) / n;
          const x = e.x + Math.cos(a) * R;
          const y = e.y + Math.sin(a) * R;
          if (!w.inside(x, y, 10)) continue;
          warnCircle(w, x, y, BOSS.pillarR, e.actT + q * BOSS.pillarGap, BOSS.pillarDmg, e.type);
        }
      }
      break;
    }
    case 'leap': {
      const c = ahead(w, 0.45);
      e.vx = c.x;
      e.vy = c.y;
      e.actT *= 0.55;
      warnCircle(w, c.x, c.y, BOSS.leapR, e.actT + BOSS.leapSec, BOSS.leapDmg, e.type);
      break;
    }
    case 'beam': {
      const z = zone(w, 3, e.x, e.y, BOSS.beamW, BOSS.beamWarn + BOSS.beamSec, BOSS.beamDmg, e.type);
      if (z) {
        const side = w.rng.next() < 0.5 ? -1 : 1;
        z.a = e.ang - side * 0.75;
        z.va = side * BOSS.beamTurn * rage;
        z.len = BOSS.beamLen;
        z.wait = BOSS.beamWarn;
      }
      e.actT = BOSS.beamWarn;
      break;
    }
    case 'clones': {
      // Oyuncunun üstünden geçen çizgiler, biri biri ardına
      const off = w.rng.next() * Math.PI;
      for (let i = 0; i < BOSS.cloneN; i++) {
        const c = i ? w.clamp(p.x + (w.rng.next() - 0.5) * 230, p.y + (w.rng.next() - 0.5) * 230, 10) : p;
        line(w, c.x, c.y, off + (i * Math.PI) / BOSS.cloneN, 520, 0.7 + i * 0.16, e.type);
      }
      break;
    }
    default:
      break;
  }
  w.ev.push(EV.WIND, e.x, e.y, 1);
}

function release(w: World, e: Enemy, k: Attack): void {
  e.act = 2;
  e.acc = 0;
  const shoot = (): void => w.ev.push(EV.SHOOT, e.x, e.y, 1);
  switch (k) {
    case 'slam':
      shockwave(w, e.x, e.y, BOSS.waveDmg, e.type);
      w.ev.push(EV.SLAM, e.x, e.y);
      e.actT = 0.35;
      break;
    case 'whirl':
      w.ev.push(EV.CLEAVE, e.x, e.y);
      ring(w, e.x, e.y, BOSS.slamR, 0xb05aff, 0.4);
      e.actT = 0.4;
      break;
    case 'charge':
      e.vx = Math.cos(e.ang) * BOSS.chargeSpd;
      e.vy = Math.sin(e.ang) * BOSS.chargeSpd;
      e.actT = BOSS.chargeSec;
      w.ev.push(EV.LEAP, e.x, e.y, 1);
      break;
    case 'slashes':
      e.vx = Math.cos(e.ang) * DASH.spd * 1.35;
      e.vy = Math.sin(e.ang) * DASH.spd * 1.35;
      e.actT = BOSS.lineLen / (DASH.spd * 1.35);
      e.cd = 0;
      w.ev.push(EV.CLEAVE, e.x, e.y);
      break;
    case 'ring': {
      const off = w.rng.next() * TAU;
      for (let i = 0; i < BOSS.ringN; i++)
        fireball(w, e.x, e.y - 50, off + (i * TAU) / BOSS.ringN, BOSS.ringSpd, BOSS.shotDmg, e.type);
      shoot();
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
      shoot();
      e.actT = 0.4;
      break;
    case 'howl':
      for (let i = 0; i < BOSS.howlN; i++) {
        const a = e.ang + ((i - 1) * TAU) / 5 + Math.PI;
        const c = w.clamp(e.x + Math.cos(a) * 95, e.y + Math.sin(a) * 95, 20);
        const b = spawnAt(w, w.ready(E.hound) ? E.hound : E.claw, c.x, c.y);
        if (!b) break;
        b.enter = 0.4;
        smoke(w, c.x, c.y - 20, 0xff7a2a, 4, 1.2);
      }
      ring(w, e.x, e.y - 30, 230, 0xff8a2a, 0.5);
      shoot();
      e.actT = 0.7;
      break;
    case 'eggs':
      for (let i = 0; i < BOSS.eggN; i++) {
        const a = w.rng.next() * TAU;
        const r = 85 + w.rng.next() * 95;
        const c = w.clamp(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, 26);
        const b = spawnAt(w, w.ready(E.egg) ? E.egg : E.claw, c.x, c.y);
        if (!b) break;
        b.enter = 0.5;
        sparks(w, c.x, c.y, 0xe0407a, 5, 130);
      }
      shoot();
      e.actT = 0.6;
      break;
    case 'web':
      for (let i = 0; i < BOSS.webN; i++) {
        const a = w.rng.next() * TAU;
        const r = i === 0 ? 0 : 80 + w.rng.next() * 130;
        const c = w.clamp(w.p.x + Math.cos(a) * r, w.p.y + Math.sin(a) * r, 20);
        zone(w, 2, c.x, c.y, BOSS.webR, BOSS.webSec, 0, e.type);
      }
      shoot();
      e.actT = 0.5;
      break;
    case 'leap':
      // vx, vy: ineceği yer; ang: kalktığı yer x, acc: y
      e.ang = e.x;
      e.acc = e.y;
      e.actT = BOSS.leapSec;
      w.ev.push(EV.LEAP, e.x, e.y, 1);
      smoke(w, e.x, e.y, 0x3a2026, 6, 1.6);
      break;
    case 'boulder':
      e.actT = BOSS.boulderN * BOSS.boulderGap;
      break;
    case 'orbs':
      for (let i = 0; i < BOSS.orbN; i++) {
        const a = e.ang + (i - (BOSS.orbN - 1) / 2) * 0.75;
        orb(w, e.x + Math.cos(a) * 36, e.y - 40 + Math.sin(a) * 24, a, e.type);
      }
      shoot();
      e.actT = 0.5;
      break;
    case 'beam':
      w.ev.push(EV.BEAM, e.x, e.y);
      e.actT = BOSS.beamSec;
      break;
    case 'blink': {
      flash(w, e.x, e.y - 50, 3, 0xff4a6a, 0.25);
      smoke(w, e.x, e.y - 40, 0xb01030, 9, 1.8);
      const a =
        Math.atan2(e.y - w.p.y, e.x - w.p.x) + (w.rng.next() < 0.5 ? 1 : -1) * (1.3 + w.rng.next() * 1.2);
      const c = w.clamp(w.p.x + Math.cos(a) * BOSS.blinkR, w.p.y + Math.sin(a) * BOSS.blinkR, 60);
      e.x = c.x;
      e.y = c.y;
      flash(w, e.x, e.y - 50, 3.4, 0xff4a6a, 0.3);
      smoke(w, e.x, e.y - 40, 0xb01030, 7, 1.6);
      const at = Math.atan2(w.p.y - 16 - (e.y - 60), w.p.x - e.x);
      for (let i = 0; i < 5; i++)
        fireball(w, e.x, e.y - 60, at + (i - 2) * 0.24, BOSS.fanSpd * 0.85, BOSS.shotDmg, e.type, 3.4);
      shoot();
      e.actT = 0.4;
      break;
    }
    case 'breath':
      e.actT = BOSS.breathSec;
      e.ang = Math.atan2(w.p.y - e.y, w.p.x - e.x);
      break;
    case 'waves':
      e.actT = BOSS.waveN * 0.3;
      break;
    case 'clones':
      e.actT = 0.9;
      break;
    case 'fire':
    case 'pillars':
      e.actT = 0.5;
      break;
    case 'spiral':
      e.actT = BOSS.spiralSec;
      e.ang = w.rng.next() * TAU;
      break;
  }
}

/** Süren saldırının her karesi. */
function sustain(w: World, e: Enemy, k: Attack, dt: number): void {
  const p = w.p;
  switch (k) {
    case 'charge':
    case 'slashes':
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (k === 'slashes') {
        const v = Math.hypot(e.vx, e.vy) || 1;
        const rx = p.x - e.x;
        const ry = p.y - e.y;
        // Kılıç yolun biraz yanını da biçer
        if (Math.abs(rx * e.vy - ry * e.vx) / v < BOSS.lineW && Math.abs(rx * e.vx + ry * e.vy) / v < 46)
          hurt(w, BOSS.lineDmg, e.type);
      }
      if (e.type === E.cerberus) {
        e.acc -= dt;
        if (e.acc <= 0) {
          e.acc += 0.075;
          burn(w, e.x, e.y);
        }
      }
      if (!w.inside(e.x, e.y, -e.r)) {
        e.actT = Math.min(e.actT, 0);
        if (k === 'slashes') break;
        w.ev.push(EV.WALL, e.x, e.y);
        sparks(w, e.x, e.y - 30, 0xb0bde0, 14, 280, 1.4);
        e.chain = 0;
        // Duvara çarpınca sersemler
        e.cd = 1.4;
      }
      break;
    case 'fan':
      e.acc -= dt;
      if (e.acc > 0) break;
      e.acc += 0.3;
      for (let i = 0; i < BOSS.fanN; i++)
        fireball(
          w,
          e.x,
          e.y - 60,
          Math.atan2(p.y - 16 - (e.y - 60), p.x - e.x) + (i - (BOSS.fanN - 1) / 2) * 0.2,
          BOSS.fanSpd,
          BOSS.shotDmg,
          e.type,
          3.4,
        );
      w.ev.push(EV.SHOOT, e.x, e.y, 1);
      break;
    case 'spiral':
      e.ang += BOSS.spiralTurn * dt;
      e.acc -= dt;
      if (e.acc > 0) break;
      e.acc += BOSS.spiralGap;
      for (let i = 0; i < BOSS.spiralArms; i++)
        fireball(w, e.x, e.y - 60, e.ang + (i * TAU) / BOSS.spiralArms, BOSS.spiralSpd, BOSS.shotDmg, e.type);
      w.ev.push(EV.SHOOT, e.x, e.y);
      break;
    case 'boulder':
      e.acc -= dt;
      if (e.acc <= 0) {
        e.acc += BOSS.boulderGap;
        const c = ahead(w, 0.55);
        const z = warnCircle(w, c.x, c.y, BOSS.boulderR, 0.92, BOSS.boulderDmg, e.type);
        // Çizim kayayı havada gösterir
        if (z) z.len = 1;
        w.ev.push(EV.LEAP, e.x, e.y, 1);
      }
      break;
    case 'breath': {
      const want = Math.atan2(p.y - e.y, p.x - e.x);
      const d = Math.atan2(Math.sin(want - e.ang), Math.cos(want - e.ang));
      e.ang += Math.max(-0.75 * dt, Math.min(0.75 * dt, d));
      e.acc -= dt;
      if (e.acc > 0) break;
      e.acc += BOSS.breathGap;
      fireball(
        w,
        e.x + Math.cos(e.ang) * 56,
        e.y - 44 + Math.sin(e.ang) * 34,
        e.ang + (w.rng.next() - 0.5) * BOSS.breathCone * 2,
        BOSS.breathSpd * (0.75 + w.rng.next() * 0.4),
        BOSS.shotDmg,
        e.type,
        BOSS.breathLife,
      );
      if (w.rng.next() < 0.35) w.ev.push(EV.SHOOT, e.x, e.y);
      break;
    }
    case 'leap': {
      const u = 1 - Math.max(0, e.actT) / BOSS.leapSec;
      e.x = e.ang + (e.vx - e.ang) * u;
      e.y = e.acc + (e.vy - e.acc) * u;
      e.z = Math.sin(Math.PI * u) * 150;
      if (e.actT > 0) break;
      e.z = 0;
      shockwave(w, e.x, e.y, BOSS.waveDmg, e.type);
      if (e.type === E.cerberus)
        for (let i = 0; i < 8; i++) burn(w, e.x + Math.cos(i * 0.785) * 74, e.y + Math.sin(i * 0.785) * 74);
      w.ev.push(EV.SLAM, e.x, e.y);
      break;
    }
    case 'waves':
      e.acc -= dt;
      if (e.acc <= 0) {
        e.acc += 0.3;
        slashWave(w, e.x, e.y - 20, Math.atan2(p.y - e.y, p.x - e.x), e.type);
        w.ev.push(EV.WAVE, e.x, e.y);
      }
      break;
    default:
      break;
  }
}

export function bossAi(w: World, e: Enemy, dx: number, dy: number, d: number, dt: number): void {
  const def = ENEMIES[e.type];
  const rage = rageOf(w, e);
  const k = attackOf(e);
  if (e.act === 1) {
    e.actT -= dt;
    // Hücum yönü vuruştan hemen önce kilitlenir: yana kaçan kurtulur
    if (isRush(k) && e.actT > (k === 'slashes' ? 0.17 : 0.26)) e.ang = Math.atan2(w.p.y - e.y, w.p.x - e.x);
    if (e.actT <= 0) release(w, e, k);
    return;
  }
  if (e.act === 2) {
    e.actT -= dt;
    sustain(w, e, k, dt);
    if (e.actT > 0) return;
    e.z = 0;
    if (isRush(k) && e.chain > 0) {
      e.chain--;
      e.act = 1;
      e.actT = (BOSS.windup * (k === 'slashes' ? 0.5 : 0.6)) / rage;
      e.ang = Math.atan2(w.p.y - e.y, w.p.x - e.x);
      w.ev.push(EV.WIND, e.x, e.y, 1);
      return;
    }
    e.act = 0;
    e.atk++;
    e.cd = Math.max(e.cd, (def.every ?? 2) / rage);
    return;
  }
  const keep = def.keep ?? 70;
  if (d > keep) {
    e.x += dx * e.spd * rage * dt;
    e.y += dy * e.spd * rage * dt;
  } else if (def.keep) {
    // Uzak durur, çevresinde süzülür
    const back = d < keep * 0.72 ? -1 : 0;
    const s = e.ph > 0.5 ? 1 : -1;
    e.x += (dx * back - dy * s * 0.6) * e.spd * dt;
    e.y += (dy * back + dx * s * 0.6) * e.spd * dt;
    if (Math.abs(e.x) > ARENA.hw - 70 || Math.abs(e.y) > ARENA.hh - 70) e.ph = (e.ph + 0.5) % 1;
  }
  e.cd -= dt;
  if (e.cd <= 0) beginAttack(w, e, rage);
}
