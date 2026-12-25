import { AI, BOSS, ENEMIES, type Attack, type EnemyId } from '../config';
import { attackOf, isRush, rageOf } from '../sim/bosses';
import type { Enemy } from '../sim/entities';
import type { World } from '../sim/World';
import { cel, viewOf, type Anim, type Cel } from './mobs';

/** Koşu döngüsü/sn: ayak kaymasın diye hıza göre (birim/döngü); yavaşlar en az `min` */
export const PACE: Record<EnemyId, readonly [stride: number, min: number]> = {
  imp: [66, 1],
  bat: [60, 2.6],
  claw: [88, 0.8],
  horned: [62, 0.85],
  brute: [74, 0.62],
  hound: [132, 0.9],
  wisp: [90, 0.8],
  split: [58, 0.8],
  egg: [1, 0.8],
  totem: [1, 0.5],
  wraith: [110, 0.55],
  guard: [66, 0.7],
  gold: [92, 0.9],
  chainbreaker: [70, 0.8],
  terror: [60, 1.25],
  golem: [84, 0.55],
  brood: [92, 0.8],
  witch: [100, 0.6],
  cerberus: [140, 0.7],
  twin: [90, 1],
  king: [74, 0.8],
};

/** Boss'un saldırısı hangi hareketle oynanır */
const PLAYS: Record<Attack, Anim> = {
  slam: 'hit',
  whirl: 'hit',
  pillars: 'hit',
  charge: 'dash',
  slashes: 'dash',
  leap: 'dash',
  boulder: 'cast',
  ring: 'cast',
  fan: 'cast',
  bats: 'cast',
  fire: 'cast',
  spiral: 'cast',
  web: 'cast',
  eggs: 'cast',
  orbs: 'cast',
  beam: 'cast',
  blink: 'cast',
  breath: 'cast',
  howl: 'cast',
  waves: 'hit',
  clones: 'cast',
};

export interface Look {
  c: Cel;
  /** Baktığı yön (sola aynalama için) */
  left: boolean;
  /** Yerden yükseklik */
  up: number;
}
const look: Look = { c: { key: '', name: '' }, left: false, up: 0 };

/** Canavarın o anki karesi: koşu, hazırlık, vuruş, hücum, büyü. Dönen nesne her çağrıda aynıdır. */
export function act(w: World, e: Enemy, t: number): Look {
  const def = ENEMIES[e.type];
  const p = w.p;
  const id = def.id as EnemyId;
  const T = e.type;
  let dx = p.x - e.x;
  let dy = p.y - e.y;
  const d2 = dx * dx + dy * dy;
  const wind = e.act === 1;
  const go = e.act === 2;
  const atk = def.ai === 'boss' ? attackOf(e) : null;
  if (atk && e.act > 0 && (isRush(atk) || atk === 'breath')) {
    dx = Math.cos(e.ang) * 99;
    dy = Math.sin(e.ang) * 99;
  } else if (atk === 'leap' && go) {
    dx = e.vx - e.ang;
    dy = e.vy - e.acc;
  } else if (def.ai === 'guard' && !go) {
    dx = Math.cos(e.ang) * 99;
    dy = Math.sin(e.ang) * 99;
  } else if (def.ai === 'gold') {
    dx = e.vx;
    dy = e.vy;
  } else if (def.ai === 'hound' && e.act === 0 && d2 < (AI.houndR * 1.5) ** 2) {
    // Çemberde koşarken gittiği yöne bakar
    const s = e.ph > 0.5 ? 1 : -1;
    [dx, dy] = [-dy * s + dx * 0.3, dx * s + dy * 0.3];
  }
  const v = (e.view = viewOf(dx, dy, e.view));
  const [stride, min] = PACE[id];
  const pace = Math.max(min, e.spd / stride / e.scale) * (e.fury > 0 ? AI.totemHaste : 1);
  const loop = e.daze > 0 ? e.ph : (t * pace + e.ph) % 1;
  look.left = dx < 0;
  look.up = e.z;
  let c: Cel;
  if (atk) {
    if (wind) {
      const full = BOSS.windup / rageOf(w, e);
      c = cel(T, 'wind', v, Math.min(0.999, (1 - e.actT / full) * 1.3));
    } else if (go) {
      const a = PLAYS[atk];
      const u =
        atk === 'leap'
          ? 1 - e.actT / BOSS.leapSec
          : a === 'dash'
            ? (t * 2.6) % 1
            : a === 'hit'
              ? Math.min(0.999, 1 - e.actT / 0.45)
              : (t * 1.3) % 1;
      c = cel(T, a, v, Math.max(0, u));
    } else c = cel(T, 'run', v, loop);
  } else
    switch (def.ai) {
      case 'claw':
        c = wind
          ? cel(T, 'wind', v, (1 - e.actT / AI.clawWind) * 1.2)
          : go
            ? cel(T, 'hit', v, 1 - e.actT / AI.clawLeap)
            : cel(T, 'run', v, loop);
        break;
      case 'hound': {
        const u = 1 - e.actT / AI.houndLeap;
        if (go) look.up = Math.sin(Math.PI * Math.min(1, u)) * 26;
        c = wind
          ? cel(T, 'wind', v, (1 - e.actT / AI.houndWind) * 1.2)
          : go
            ? cel(T, 'hit', v, u)
            : cel(T, 'run', v, loop);
        break;
      }
      case 'wisp':
        c = wind ? cel(T, 'wind', v, 1 - e.actT / AI.wispFuse) : cel(T, 'run', v, loop);
        look.up = 3 * Math.sin(t * 5 + e.ph * 6.3);
        break;
      case 'wraith':
        c = wind
          ? cel(T, 'wind', v, (1 - e.actT / AI.wraithWind) * 1.15)
          : go
            ? cel(T, 'hit', v, 1 - e.actT / 0.36)
            : cel(T, 'run', v, loop);
        look.up = 2.5 * Math.sin(t * 3 + e.ph * 6.3);
        break;
      case 'guard':
        c = wind
          ? cel(T, 'wind', v, (1 - e.actT / AI.guardWind) * 1.2)
          : go
            ? cel(T, 'hit', v, 1 - e.actT / AI.guardBash)
            : cel(T, 'run', v, loop);
        break;
      case 'egg':
        c = wind ? cel(T, 'wind', 0, (t * 3) % 1) : cel(T, 'run', 0, loop);
        look.left = e.ph > 0.5;
        break;
      case 'totem':
        c = wind ? cel(T, 'cast', 0, 1 - e.cd / 0.55) : cel(T, 'run', 0, loop);
        look.left = false;
        break;
      case 'horned':
        c =
          e.cd > AI.hornCd - 0.44
            ? cel(T, 'hit', v, (AI.hornCd - e.cd) / 0.44)
            : e.cd < 0.5 && d2 < (AI.hornRange * 1.25) ** 2
              ? cel(T, 'wind', v, (0.5 - e.cd) / 0.42)
              : cel(T, 'run', v, loop);
        break;
      case 'brute':
        c = wind
          ? cel(T, 'wind', v, (1 - e.actT / AI.bruteWind) * 1.15)
          : e.cd > AI.bruteCd - AI.bruteRest
            ? cel(T, 'hit', v, (AI.bruteCd - e.cd) / AI.bruteRest)
            : cel(T, 'run', v, loop);
        break;
      default:
        // Dibindeki küçük iblis sağlı sollu pençe atar
        c =
          id === 'imp' && e.enter <= 0 && d2 < (e.r + 44) ** 2
            ? cel(T, 'hit', v, (t * 2.1 + e.ph) % 1)
            : cel(T, 'run', v, loop);
    }
  look.c = c;
  return look;
}
