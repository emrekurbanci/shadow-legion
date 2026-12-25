import { FALL, FORM_IDS, FORMS, GEARED } from '../gear';
import { DUEL } from '../modes';
import {
  AI,
  BOLT,
  BOSS,
  COMBO,
  DASH,
  DROP,
  E,
  ENEMIES,
  EVO,
  ORBIT,
  PLAYER,
  SLASH,
  SOUL,
  SPAWN,
  ULT_ARM,
  WAVE,
} from '../config';
import { dropAt, dropGem } from './drops';
import { spawnAt } from './enemies';
import type { Enemy } from './entities';
import { EV } from './events';
import { body, cut, embers, swallowed, flash, lightning, number, ring, smoke, sparks } from './fx';
import type { World } from './World';

const TAU = Math.PI * 2;
export const MAX_R = 62;
/** Gölge yoldaşın saldığı hilalin kaynağı */
export const MATE = -1;

/** Oyuncuya hasar. Atılırken ve darbeden hemen sonra dokunulmaz. */
export function hurt(w: World, dmg: number, src: number): boolean {
  const p = w.p;
  if (p.inv > 0 || p.safe > 0 || w.over || w.land?.haven) return false;
  const { g } = w.st;
  // Gölge Botu: darbe boşa gider
  if (g.shade > 0 && w.rng.next() < g.shade) {
    p.inv = GEARED.slip;
    smoke(w, p.x, p.y - 18, 0x6a3cff, 3, 1.1);
    w.ev.push(EV.SLIP, p.x, p.y);
    return false;
  }
  // Kale Zırhı: dolu kalkan darbeyi bütünüyle keser
  if (g.bastion > 0 && w.guardT <= 0) {
    w.guardT = g.bastion;
    p.inv = PLAYER.invSec;
    ring(w, p.x, p.y - 20, 92, 0x7de0ff, 0.4);
    sparks(w, p.x, p.y - 26, 0xbfe9ff, 18, 260, 1.2);
    w.ev.push(EV.GUARD, p.x, p.y);
    return false;
  }
  p.hp -= dmg * w.dmgMul * (1 - w.st.armor);
  p.inv = PLAYER.invSec;
  w.killer = src;
  w.tally.hurts++;
  // Darbe yiyen kombonun yarısını kaybeder
  w.comboN = Math.floor(w.comboN / 2);
  w.comboNext = COMBO.first + Math.floor(w.comboN / COMBO.step) * COMBO.step;
  w.ev.push(EV.HURT, p.x, p.y, dmg);
  sparks(w, p.x, p.y - 26, 0xff5a4e, 7);
  // Taş Muhafız'ın ruhu: darbe alınca yer sarsılır
  if (w.st.quake > 0) w.quake = true;
  if (g.thorn > 0) w.spike = true;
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
  // Havadaki boss'a yalnız ulti yetişir
  if (!e.active || (e.z > 40 && w.ultT < 0)) return;
  const crit = canCrit && w.rng.next() < w.st.crit;
  if (!e.awake) w.land?.wake(w, e);
  let d = dmg * (crit ? w.st.critMul : 1);
  const def = ENEMIES[e.type];
  const { g } = w.st;
  if (g.eye > 0 && (e.elite || def.ai === 'boss')) d *= 1 + g.eye;
  // Fırtına Palası: yıldırım bir sonraki adımda iner (alan taraması iç içe girmesin)
  if (crit && g.storm > 0 && w.stormT <= 0 && w.rng.next() < g.storm) {
    w.stormT = GEARED.stormGap;
    w.storms.push(e.x, e.y);
  }
  // Muhafızın önünden gelen darbe kalkanda kalır; tam tur, atılma ve ulti kalkanı aşar
  if (e.type === E.guard && canCrit && e.act !== 2 && !w.p.slashFin && w.p.dashT <= 0) {
    const a = Math.atan2(-ky, -kx) - e.ang;
    if (Math.cos(a) > 0.3) {
      d *= AI.guardBlock;
      knock *= 0.3;
      sparks(w, e.x + Math.cos(e.ang) * 20, e.y - 40 + Math.sin(e.ang) * 12, 0xbfe6ff, 3, 170, 0.8);
      w.ev.push(EV.BLOCK, e.x, e.y);
    }
  }
  e.hp -= d;
  e.hit = 0.1;
  // Ruh Tırpanı: az canı kalanı biçer
  if (
    g.reap > 0 &&
    canCrit &&
    e.hp > 0 &&
    def.ai !== 'boss' &&
    e.hp < e.maxHp * g.reap * (e.elite ? 0.5 : 1)
  ) {
    e.hp = 0;
    smoke(w, e.x, e.y - def.tall * 0.4, 0x3fe08c, 2, 1.1);
    sparks(w, e.x, e.y - def.tall * 0.45, 0x8dffc0, 5, 190, 1);
    w.ev.push(EV.REAP, e.x, e.y);
  }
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
  w.byType[e.type]++;
  if (w.p.dashT > 0) w.tally.dash++;
  if (w.ultT >= 0) w.tally.ult++;
  if (e.eaten) swallowed(w, e);
  else body(w, e, kx, ky);
  sparks(w, e.x, e.y - def.tall * 0.4, def.color, boss ? 40 : big ? 14 : 7, big ? 260 : 190, big ? 1.5 : 1);
  smoke(w, e.x, e.y - def.tall * 0.25, 0x2a1030, big ? 6 : 1, big ? 1.8 : 1);
  embers(w, e.x, e.y - def.tall * 0.45, boss ? 40 : big ? 12 : 4, def.tall * e.scale * 0.6);
  w.charge(1);
  w.ev.push(big ? EV.KILL_BIG : EV.KILL, e.x, e.y, e.r);
  if (boss) {
    w.boss = null;
    w.bossKills++;
    w.bossDown = w.t;
    w.absorb(e.type, e.x, e.y);
    if (w.land) w.land.spoils(w, e);
    else {
      for (let i = 0; i < 14; i++) dropAt(w, 1, e.x, e.y, Math.ceil(def.xp / 14), 190);
      for (let i = 0; i < 8; i++) dropAt(w, 3, e.x, e.y, Math.round((def.gold ?? 40) / 8), 170);
      // Boss Yarışı'nda her boss'tan zaten bir sandık daha düşer
      dropAt(w, 4, e.x + 10, e.y, w.chest(w.mode === 'boss' ? 1 : 3), 40);
      w.loose(e.x, e.y + 14, 'boss', w.mode === 'boss' ? FALL.duel : 1);
    }
    dropAt(w, 2, e.x - 20, e.y, 0, 60);
    ring(w, e.x, e.y - 30, 330, def.color, 0.6);
    flash(w, e.x, e.y - 50, 5, 0xffffff, 0.3);
    w.ev.push(EV.BOSS_DEAD, e.x, e.y, e.type);
    if (e.type === E.king && !w.champion && w.mode === 'war') {
      w.champion = true;
      w.ev.push(EV.CHAMPION, e.x, e.y);
    }
    w.sweep(e);
    if (w.land) w.advance();
    if (w.mode === 'boss') {
      w.round++;
      w.restT = DUEL.rest;
      dropAt(w, 4, e.x - 14, e.y + 8, 1, 60);
      w.ev.push(EV.REST, e.x, e.y, w.round);
    }
  } else if (w.land) {
    w.hunt!.kills++;
    w.land.lost(w, e);
    w.land.spoils(w, e);
  } else if (e.type === E.gold) {
    // Hazine iblisi: çuvalı patlar
    for (let i = 0; i < 10; i++) dropAt(w, 3, e.x, e.y, Math.ceil((def.gold ?? 40) / 10), 150);
    dropAt(w, 4, e.x, e.y, w.rng.next() < 0.2 ? 5 : 3, 40);
    w.loose(e.x, e.y + 10, 'foe', FALL.gold);
    ring(w, e.x, e.y - 20, 210, 0xffd24a, 0.5);
    flash(w, e.x, e.y - 26, 4, 0xfff0b0, 0.3);
    w.tally.gold++;
  } else if (e.elite) {
    w.tally.elites++;
    for (let i = 0; i < 5; i++) dropAt(w, 1, e.x, e.y, 5, 120);
    dropAt(w, 4, e.x, e.y, w.chest(), 30);
    w.loose(e.x, e.y + 10, 'foe', FALL.elite);
    for (let i = 0; i < 3; i++) dropAt(w, 3, e.x, e.y, Math.ceil(SPAWN.eliteGold / 3), 110);
  } else {
    dropGem(w, e.x, e.y, def.xp);
    const r = w.rng.next();
    if (r < DROP.heal) dropAt(w, 2, e.x, e.y, 0, 40);
    else if (r < DROP.heal + DROP.coin) dropAt(w, 3, e.x, e.y, 1 + Math.floor(w.age / 150), 40);
  }
  const { x, y, type, elite, scale, eaten } = e;
  w.enemies.release(e);
  combo(w);
  w.feast();
  w.bite();
  if (w.sweeping) return;
  // Yutulan geride bir şey bırakmaz
  if (eaten) return;
  if (type === E.split) burst(w, x, y, elite, scale);
  // Kor Kafa kesilince de patlar: bu kez yalnız iblisleri yakar
  else if (type === E.wisp) w.fuses.push(x, y, 0.14);
}

/** Oburcuk: karnından üç iblis saçılır. */
function burst(w: World, x: number, y: number, elite: boolean, scale: number): void {
  const n = elite ? 6 : 3;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + w.rng.next();
    const b = spawnAt(w, E.imp, x + Math.cos(a) * 16 * scale, y + Math.sin(a) * 12 * scale, false, 0.8);
    if (!b) return;
    b.kb = 0.24;
    b.kx = Math.cos(a);
    b.ky = Math.sin(a);
  }
  sparks(w, x, y - 30, 0xd6ea6a, 14, 230, 1.2);
}

/** Kor Kafa'nın patlaması. `foe` ise oyuncuyu da yakar. */
export function boom(w: World, e: Enemy, foe: boolean): void {
  const { x, y } = e;
  w.enemies.release(e);
  blast(w, x, y, foe);
}
export function blast(w: World, x: number, y: number, foe: boolean): void {
  const p = w.p;
  const R = AI.wispR;
  ring(w, x, y, R * 1.15, 0xffa03a, 0.34);
  flash(w, x, y - 20, 3.2, 0xffe0a0, 0.22);
  sparks(w, x, y - 16, 0xffb04a, 14, 290, 1.4);
  smoke(w, x, y - 10, 0x4a2418, 5, 1.6);
  w.ev.push(EV.BOOM, x, y, R);
  if (foe) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < R + PLAYER.r * 0.5) hurt(w, AI.wispDmg, E.wisp);
  }
  area(w, x, y, R, AI.wispBurn * w.st.dmg * (foe ? 0.5 : 1), 0.12);
}

/** Bekleyen küçük patlamalar: [x, y, kalan süre] üçlüleri. Zincir kendi içinde iç içe girmesin. */
export function updateFuses(w: World, dt: number): void {
  const f = w.fuses;
  for (let i = f.length - 3; i >= 0; i -= 3) {
    f[i + 2] -= dt;
    if (f[i + 2] > 0) continue;
    const [x, y] = [f[i], f[i + 1]];
    f.splice(i, 3);
    blast(w, x, y, false);
  }
}

/** Öldürme kombosu: eşiğe gelince çevreye rün patlaması. */
function combo(w: World): void {
  w.comboN++;
  w.comboT = COMBO.window;
  if (w.comboN > w.comboBest) w.comboBest = w.comboN;
  if (w.comboN < w.comboNext) return;
  const n = w.comboNext;
  w.comboNext += COMBO.step;
  w.tally.combos++;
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
  area(w, p.x, p.y, COMBO.r, (COMBO.dmg + COMBO.perLv * w.lvl) * w.st.dmg, SLASH.knock * 1.5);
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
  const F = st.form;
  p.combo = (p.combo + 1) % F.combo;
  p.slashFin = p.combo === 0;
  p.slashDir = -p.slashDir;
  p.slashArc = p.slashFin ? TAU : SLASH.arc * F.arc;
  p.slashDur = Math.min((p.slashFin ? SLASH.finDur : SLASH.dur) * F.dur, st.slashCd * 0.7);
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
    if (st.pull > 0) pullIn(w, p.x, p.y, SOUL.pullR + st.pull * 0.6, 0.2);
    if (st.evo.cyclone) cyclone(w, aim);
    if (st.g.moon > 0) moon(w, aim);
  } else {
    w.ev.push(
      EV.SLASH,
      p.x,
      p.y,
      FORM_IDS.findIndex((id) => FORMS[id] === F),
    );
    // Kiraz Katanası: kesiğin ardından biri daha, yapraklar savrulur
    if (st.g.petal > 0 && w.rng.next() < st.g.petal) {
      p.slashCd = p.slashDur + GEARED.petalGap;
      sparks(w, p.x + Math.cos(aim) * 52, p.y - 26 + Math.sin(aim) * 40, 0xff9cc4, 9, 210, 1.25);
      w.ev.push(EV.PETAL, p.x, p.y, aim);
    }
  }
  if (st.evo.thousand) {
    w.flurry = EVO.flurryN;
    w.flurryT = EVO.flurryGap;
  }
  if (st.shade > 0) shade(w, target, aim);
}

/** Ay Kılıcı: tam tur, hedefe doğru geniş bir hilal salar. */
function moon(w: World, a: number): void {
  const s = w.shots.acquire();
  if (!s) return;
  s.kind = 0;
  s.x = w.p.x + Math.cos(a) * 24;
  s.y = w.p.y + Math.sin(a) * 24;
  s.vx = Math.cos(a) * WAVE.spd * 1.1;
  s.vy = Math.sin(a) * WAVE.spd * 1.1;
  s.a = a;
  s.t = s.max = WAVE.life;
  s.r = WAVE.r * 1.25;
  s.src = 0;
  s.dmg = w.st.slashDmg * w.st.g.moon;
  w.ev.push(EV.WAVE, w.p.x, w.p.y);
}

/** Fırtına Palası'nın bekleyen yıldırımları */
export function updateStorms(w: World): void {
  if (!w.storms.length) return;
  const q = w.storms.splice(0);
  for (let i = 0; i < q.length; i += 2) zap(w, q[i], q[i + 1], BOLT.r, w.st.slashDmg * GEARED.stormDmg);
}

/** Çevredekileri merkeze çeker. */
function pullIn(w: World, x: number, y: number, R: number, sec: number): void {
  const n = w.hash.query(x, y, R + MAX_R, w.qb);
  for (let i = 0; i < n; i++) {
    const e = w.enemies.all[w.qb[i]];
    if (!e.active || ENEMIES[e.type].mass >= 1 || e.act === 2) continue;
    const dx = x - e.x;
    const dy = y - e.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    if (d > R || d < 46) continue;
    e.kb = sec;
    e.kx = dx / d;
    e.ky = dy / d;
  }
}

/** Kasırga evrimi: tam tur, ilerleyen bir girdap bırakır. */
function cyclone(w: World, a: number): void {
  const s = w.shots.acquire();
  if (!s) return;
  s.kind = 2;
  s.x = w.p.x + Math.cos(a) * 30;
  s.y = w.p.y + Math.sin(a) * 30;
  s.vx = Math.cos(a) * EVO.cycloneSpd;
  s.vy = Math.sin(a) * EVO.cycloneSpd;
  s.a = 0;
  s.t = s.max = EVO.cycloneSec;
  s.r = EVO.cycloneR;
  s.dmg = w.st.slashDmg * EVO.cycloneDmg;
  s.src = 0;
  w.ev.push(EV.RIFT, s.x, s.y);
}

/** Gölge ikiz: her savuruşu başka bir düşmanın yanında tekrarlar. */
function shade(w: World, target: Enemy, aim: number): void {
  const p = w.p;
  // Hedefin öteki yanındaki bir düşman; yoksa aynı hedef
  const o = nearest(w, p.x - Math.cos(aim) * 90, p.y - Math.sin(aim) * 90, 230) ?? target;
  const a = Math.atan2(o.y - p.y, o.x - p.x);
  w.shadeX = o.x - Math.cos(a) * 34;
  w.shadeY = o.y - Math.sin(a) * 34;
  w.shadeA = a;
  w.shadeT = 0;
  w.ev.push(EV.SHADE, w.shadeX, w.shadeY, a);
  area(w, o.x, o.y, 58, w.st.slashDmg * w.st.shade, SLASH.knock * 0.6, true);
}

/** Bin Kesik: her savuruşun ardından rastgele düşmanlara kesikler iner. */
function updateFlurry(w: World, dt: number): void {
  if (w.flurry <= 0) return;
  w.flurryT -= dt;
  if (w.flurryT > 0) return;
  w.flurryT = EVO.flurryGap;
  w.flurry--;
  const e = w.visibleEnemy();
  if (!e) return;
  const a = w.rng.next() * TAU;
  cut(w, e.x, e.y - ENEMIES[e.type].tall * 0.42, a, 1.5 + e.r / 20);
  strike(w, e, w.st.slashDmg * EVO.flurryDmg, Math.cos(a), Math.sin(a), 0.05, true);
}

/** Hayalet Adım: atılmanın geçtiği çizgi kısa süre sonra yarılır. */
export function rift(w: World): void {
  const r = w.riftAt;
  const dx = r[2] - r[0];
  const dy = r[3] - r[1];
  const l = Math.hypot(dx, dy) || 1;
  const a = Math.atan2(dy, dx);
  w.ev.push(EV.RIFT, (r[0] + r[2]) / 2, (r[1] + r[3]) / 2);
  for (let k = 0; k <= 4; k++)
    cut(w, r[0] + (dx * k) / 4, r[1] + (dy * k) / 4 - 20, a + (k % 2 ? 0.5 : -0.5), 2.6);
  const n = w.hash.query((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, l / 2 + EVO.riftW + MAX_R, w.qa);
  for (let i = 0; i < n; i++) {
    const e = w.enemies.all[w.qa[i]];
    if (!e.active) continue;
    const ex = e.x - r[0];
    const ey = e.y - r[1];
    const t = Math.max(0, Math.min(1, (ex * dx + ey * dy) / (l * l)));
    const ox = ex - dx * t;
    const oy = ey - dy * t;
    const d = Math.hypot(ox, oy);
    if (d > EVO.riftW + e.r) continue;
    strike(w, e, w.st.slashDmg * w.st.dashDmg * EVO.riftDmg, ox / (d || 1), oy / (d || 1), 0.12, true);
  }
}

/** Dağ Çekici: baş hedefin önünden geçerken yere iner; tam turda çevresi bütünüyle sarsılır. */
function pound(w: World): void {
  const p = w.p;
  const aim = p.slashA + (p.slashDir * p.slashArc) / 2;
  const fin = p.slashFin;
  const far = fin ? 0 : p.slashReach * GEARED.slamAt;
  const x = p.x + Math.cos(aim) * far;
  const y = p.y + Math.sin(aim) * far;
  const R = fin ? p.slashReach * 1.12 : GEARED.slamR * (w.st.reach / SLASH.reach);
  ring(w, x, y, R * 1.1, 0xffa640, 0.32);
  sparks(w, x, y - 6, 0xffc070, fin ? 18 : 10, 260, 1.3);
  smoke(w, x, y - 4, 0x6a5648, fin ? 7 : 4, 1.5);
  w.ev.push(EV.POUND, x, y, R);
  area(w, x, y, R, p.slashDmg * w.st.g.maul, GEARED.slamKnock);
}

/** Ula: kılıç yayı geçerken değdiği düşmanı vurur. */
function updateSlash(w: World, dt: number): void {
  const p = w.p;
  p.slashCd -= dt * (w.galeT > 0 ? 1 + w.st.g.gale : 1) * (w.rageT > 0 ? ULT_ARM.haste : 1);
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
      strike(w, e, p.slashDmg, dx / d, dy / d, SLASH.knock * w.st.form.knock * (p.slashFin ? 1.5 : 1), true);
    }
  }
  if (w.st.g.maul > 0 && k0 < 0.5 && k1 >= 0.5) pound(w);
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
  updateFlurry(w, dt);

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
        const storm = st.evo.storm;
        const n = storm ? EVO.stormN : 1 + Math.floor((st.waveN - 1) / 2);
        for (let i = 0; i < n; i++) {
          const s = w.shots.acquire();
          if (!s) break;
          const a = storm ? base + (i * TAU) / n : base + (i - (n - 1) / 2) * WAVE.spread;
          s.kind = 0;
          s.x = p.x + Math.cos(a) * 20;
          s.y = p.y + Math.sin(a) * 20;
          s.vx = Math.cos(a) * WAVE.spd;
          s.vy = Math.sin(a) * WAVE.spd;
          s.a = a;
          s.t = s.max = WAVE.life;
          s.r = WAVE.r * (storm ? EVO.stormR : 1);
          s.src = 0;
          s.dmg = st.waveDmg * (storm ? EVO.stormDmg : 1);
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
        zap(w, e.x, e.y, st.evo.judge ? BOLT.r * EVO.judgeR : BOLT.r, st.boltDmg);
        if (st.evo.judge) chain(w, e, st.boltDmg);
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
      for (let k = 0; k < n; k++) grind(w, w.enemies.all[w.qa[k]], x, y + 14);
    }
    if (st.evo.bastion) {
      // Dış halka ters döner; değdiği ateşi siler
      for (let i = 0; i < EVO.bastionN; i++) {
        const a = -p.orbitA * 0.8 + (i * TAU) / EVO.bastionN;
        const x = p.x + Math.cos(a) * EVO.bastionR;
        const y = p.y - 18 + Math.sin(a) * EVO.bastionR * 0.86;
        const n = w.hash.query(x, y + 14, ORBIT.hit + MAX_R, w.qa);
        for (let k = 0; k < n; k++) grind(w, w.enemies.all[w.qa[k]], x, y + 14);
        for (let k = w.shots.count - 1; k >= 0; k--) {
          const s = w.shots.items[k];
          if (s.kind !== 1 && s.kind !== 3 && s.kind !== 4) continue;
          if ((s.x - x) ** 2 + (s.y - y) ** 2 > 26 * 26) continue;
          sparks(w, s.x, s.y, 0x9ff6ff, 3);
          s.t = 0;
        }
      }
    }
  }
}

/** Dönen rün taşı değince biçer. */
function grind(w: World, e: Enemy, x: number, y: number): void {
  if (!e.active || e.orbitCd > 0) return;
  const dx = e.x - x;
  const dy = e.y - y;
  if (dx * dx + dy * dy > (ORBIT.hit + e.r) * (ORBIT.hit + e.r)) return;
  e.orbitCd = ORBIT.cd;
  const ex = e.x - w.p.x;
  const ey = e.y - w.p.y;
  const d = Math.sqrt(ex * ex + ey * ey) || 1;
  strike(w, e, w.st.orbitDmg, ex / d, ey / d, 0.07);
}

function zap(w: World, x: number, y: number, R: number, dmg: number): void {
  lightning(w, x, y);
  ring(w, x, y, R, 0x9ff6ff, 0.26);
  sparks(w, x, y, 0xd9fdff, 5, 220);
  w.ev.push(EV.BOLT, x, y);
  area(w, x, y, R, dmg, 0.05, w.st.evo.judge);
}
/** Yargı: yıldırım yakındaki düşmanlara sıçrar. */
function chain(w: World, from: Enemy, dmg: number): void {
  let { x, y } = from;
  const seen = [from.slot];
  for (let h = 0; h < EVO.judgeHops; h++) {
    const n = w.hash.query(x, y, EVO.judgeHop, w.qb);
    let best: Enemy | null = null;
    let bd: number = EVO.judgeHop;
    for (let i = 0; i < n; i++) {
      const e = w.enemies.all[w.qb[i]];
      if (!e.active || seen.includes(e.slot)) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < bd) [bd, best] = [d, e];
    }
    if (!best) return;
    seen.push(best.slot);
    [x, y] = [best.x, best.y];
    dmg *= EVO.judgeFall;
    zap(w, x, y, BOLT.r * 0.8, dmg);
  }
}

/** Cadının kan küresi: oyuncunun peşinden gelir, dalga ve rün taşları siler. */
export function orb(w: World, x: number, y: number, a: number, src: number): void {
  if (!fireball(w, x, y, a, BOSS.orbSpd, BOSS.orbDmg, src, BOSS.orbSec)) return;
  const s = w.shots.items[w.shots.count - 1];
  s.kind = 3;
  s.r = 12;
}
/** Ayna Şövalye'nin fırlattığı hilal. */
export function slashWave(w: World, x: number, y: number, a: number, src: number): void {
  if (!fireball(w, x, y, a, BOSS.waveSpdE, BOSS.lineDmg * 0.75, src, 1.5)) return;
  const s = w.shots.items[w.shots.count - 1];
  s.kind = 4;
  s.r = 26;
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
    if (s.kind === 3) {
      // Küre yavaşça oyuncuya kıvrılır
      const want = Math.atan2(p.y - 16 - s.y, p.x - s.x);
      const d = Math.atan2(Math.sin(want - s.a), Math.cos(want - s.a));
      s.a += Math.max(-BOSS.orbTurn * dt, Math.min(BOSS.orbTurn * dt, d));
      s.vx = Math.cos(s.a) * BOSS.orbSpd;
      s.vy = Math.sin(s.a) * BOSS.orbSpd;
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.t -= dt;
    if (s.t <= 0 || !w.inside(s.x, s.y, 10)) {
      if (s.kind === 1 || s.kind === 3) smoke(w, s.x, s.y, s.kind === 3 ? 0xd01838 : 0xff7a2a, 1, 0.6);
      sh.release(s);
      continue;
    }
    if (s.kind === 2) {
      // Kasırga: çeker ve öğütür
      s.a += dt * 11;
      const was = Math.floor((s.max - s.t - dt) / EVO.cycloneTick);
      if (Math.floor((s.max - s.t) / EVO.cycloneTick) !== was) {
        area(w, s.x, s.y, s.r, s.dmg, 0, true);
        pullIn(w, s.x, s.y, s.r * 1.9, 0.12);
      }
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
        if (s.src === MATE && e.hp > 0 && e.hp <= s.dmg) w.ally.kills++;
        strike(w, e, s.dmg, s.vx / v, s.vy / v, 0.1, s.src !== MATE);
      }
      // Dalga ateş toplarını da siler
      for (let k = sh.count - 1; k >= 0; k--) {
        const o = sh.items[k];
        if (o.kind !== 1 && o.kind !== 3) continue;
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
    const R = PLAYER.r + s.r * (s.kind === 4 ? 0.8 : 1);
    if (dx * dx + dy * dy < R * R && hurt(w, s.dmg, s.src)) {
      sparks(w, s.x, s.y, 0xffb45a, 5);
      sh.release(s);
    }
  }
}
