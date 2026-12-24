import type { Rng } from '../../../src/systems/Rng';
import { BOSS_IDS, BOSS_POOL, ROLES, type BossId, type EnemyId, type Role } from '../config';

/** Bir koşunun kadrosu: her göreve gelen canavar; `late` ikinci dalgada katılanlar. */
export interface Cast {
  first: Record<Role, EnemyId>;
  late: Record<Role, EnemyId>;
}

/** İlk koşunun kadrosu: okuması en kolay canavarlar */
export const FIRST_CAST: Cast = {
  first: { swarm: 'imp', fast: 'bat', lunge: 'claw', shoot: 'wisp', heavy: 'brute', odd: 'split' },
  late: { swarm: 'imp', fast: 'hound', lunge: 'wraith', shoot: 'horned', heavy: 'guard', odd: 'egg' },
};

const ROLE_IDS = Object.keys(ROLES) as Role[];

/**
 * Kadro kurası. `known` verilmezse bütün canavarlar çıkabilir; verilirse yalnız onlar (resmi inmemiş olan
 * koşuya girmez). `fresh`: daha önce hiç görülmemişler öne alınır.
 */
export function pickCast(rng: Rng, known?: ReadonlySet<string>, fresh?: ReadonlySet<string>): Cast {
  const first = {} as Record<Role, EnemyId>;
  const late = {} as Record<Role, EnemyId>;
  for (const role of ROLE_IDS) {
    const pool = ROLES[role].filter((id) => !known || known.has(id));
    const all = pool.length ? pool : [ROLES[role][0]];
    const unseen = fresh ? all.filter((id) => fresh.has(id)) : [];
    const from = unseen.length && rng.next() < 0.7 ? unseen : all;
    const a = from[rng.int(from.length)];
    const rest = all.filter((id) => id !== a);
    first[role] = a;
    late[role] = rest.length ? rest[rng.int(rest.length)] : a;
  }
  return { first, late };
}

/** Kadrodaki bütün canavarlar (tekrarsız). */
export const castIds = (c: Cast): EnemyId[] => [
  ...new Set([...Object.values(c.first), ...Object.values(c.late)]),
];

/**
 * Boss sırası: ilk ikisi kendi havuzlarından, üçüncüsü Kral, sonrası karışık. `kills` ile henüz devrilmemiş
 * boss'lar öne geçer: her koşuda yeni bir ruh kovalanır.
 */
export function pickBosses(
  rng: Rng,
  kills: Partial<Record<BossId, number>> = {},
  known?: ReadonlySet<string>,
): BossId[] {
  const ok = (id: BossId): boolean => !known || known.has(id);
  const draw = (pool: readonly BossId[]): BossId => {
    const all = pool.filter(ok);
    if (!all.length) return pool[0];
    const least = Math.min(...all.map((id) => kills[id] ?? 0));
    const few = all.filter((id) => (kills[id] ?? 0) === least);
    const from = rng.next() < 0.65 ? few : all;
    return from[rng.int(from.length)];
  };
  const list: BossId[] = [draw(BOSS_POOL[0]), draw(BOSS_POOL[1]), 'king'];
  // Sonsuz sürü ve Boss Yarışı: her boss bir kez, sonra yeniden
  const bag = BOSS_IDS.filter((id) => ok(id) && !list.includes(id));
  while (bag.length) list.push(bag.splice(rng.int(bag.length), 1)[0]);
  return list;
}

/** Boss Yarışı: hepsi birer kez, Kral en sonda. */
export function duelOrder(rng: Rng, known?: ReadonlySet<string>): BossId[] {
  const ok = (id: BossId): boolean => !known || known.has(id);
  const list: BossId[] = [];
  for (const pool of BOSS_POOL) {
    const bag = pool.filter(ok);
    while (bag.length) list.push(bag.splice(rng.int(bag.length), 1)[0]);
  }
  return [...list, 'king'];
}
