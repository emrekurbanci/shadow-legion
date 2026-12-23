import { describe, expect, it } from 'vitest';
import { BOSS_FX, ENEMY_DEFS, ENEMY_INDEX, LIMITS, SIM } from '../../src/config';
import { CHAPTERS, SEALS } from '../../src/meta/data';
import { applyRun, applyTower, metaBonus, sealsFor, takeGeneral } from '../../src/meta/progress';
import { migrate, newSave } from '../../src/meta/save';
import {
  floorNeed,
  isBossFloor,
  rankOf,
  RANKS,
  sectionOf,
  TOWER,
  towerDmg,
  towerHp,
} from '../../src/meta/tower';
import { Bot } from '../../src/systems/Bot';
import { damageEnemy } from '../../src/systems/Combat';
import { spawnEnemy } from '../../src/systems/EnemySpawner';
import { EV } from '../../src/systems/Events';
import { GENERAL_KIND, spawnShadow } from '../../src/systems/ShadowArmy';
import { World } from '../../src/systems/World';
import { spawnBomb, spawnFire } from '../../src/systems/Zones';

const tower = (seed = 1): World => new World(seed, false, 0, undefined, true);
/** `sec` saniye ilerletir; oyuncu ölmez. Görülen olay türlerini döndürür. */
function run(w: World, sec: number, immortal = true): number[] {
  const seen: number[] = [];
  for (let i = 0; i < sec / SIM.step; i++) {
    if (immortal) w.p.hp = w.p.maxHp;
    w.step(SIM.step, 0, 0);
    for (let k = 0; k < w.ev.count; k++) seen.push(w.ev.kind[k]);
    w.ev.clear();
  }
  return seen;
}
const passFloor = (w: World): void => {
  w.floorKills = w.floorNeed;
  run(w, SIM.step);
};
const boss = (w: World): NonNullable<World['boss']> => {
  expect(w.boss).not.toBeNull();
  return w.boss!;
};

describe('Sonsuz Kule', () => {
  it('kat, yeterince düşman ölünce geçilir ve her kat zorlaşır', () => {
    const w = tower();
    expect(w.floor).toBe(1);
    expect(w.floorNeed).toBe(floorNeed(1));
    w.floorKills = w.floorNeed - 1;
    run(w, SIM.step);
    expect(w.floor).toBe(1);
    w.floorKills = w.floorNeed;
    expect(run(w, SIM.step)).toContain(EV.FLOOR);
    expect(w.floor).toBe(2);
    expect(w.floorKills).toBe(0);
    for (let f = 2; f <= 120; f++) {
      expect(towerHp(f)).toBeGreaterThan(towerHp(f - 1));
      expect(towerDmg(f)).toBeGreaterThan(towerDmg(f - 1));
    }
  });

  it('10. katta lord bekler; yenilince saha boşalır, lord lejyona katılır, diyar değişir', () => {
    const w = tower(2);
    while (w.floor < 10) passFloor(w);
    expect(isBossFloor(w.floor)).toBe(true);
    run(w, 1);
    const b = boss(w);
    expect(ENEMY_DEFS[b.type].id).toBe(CHAPTERS[0].boss);
    w.floorKills = 9999; // lord ölmeden kat geçilmez
    run(w, 0.2);
    expect(w.floor).toBe(10);
    damageEnemy(w, b, 1e9, 1, 0, false);
    run(w, SIM.step);
    expect(w.floor).toBe(11);
    expect(w.won).toBe(false);
    expect(w.theme).toBe(1);
    expect(w.enemies.count).toBe(0);
    expect(w.shadows.all.some((s) => s.active && s.kind === GENERAL_KIND && s.src === b.type)).toBe(true);
    run(w, TOWER.gateSec - 0.2);
    expect(w.enemies.count).toBe(0); // kapıdan geçerken kısa nefes
    run(w, 3);
    expect(w.enemies.count).toBeGreaterThan(0);
  });

  it('saha tıka basa doluyken de lord gelir (yer açılınca)', () => {
    const w = tower(9);
    while (w.floor < 10) passFloor(w);
    while (spawnEnemy(w, 0, 400, 400));
    expect(w.enemies.full).toBe(true);
    w.bossDone = false;
    w.boss = null;
    run(w, SIM.step);
    expect(w.boss).toBeNull();
    expect(w.bossDone).toBe(false);
    w.enemies.release(w.enemies.items[0]);
    run(w, SIM.step * 2);
    expect(boss(w).final).toBe(true);
  });

  it('altı diyarın lordu sırayla gelir, 61. katta baştan başlar', () => {
    const w = tower(3);
    const lords: string[] = [];
    while (w.floor <= 60) {
      if (isBossFloor(w.floor)) {
        run(w, TOWER.gateSec + 0.5);
        lords.push(ENEMY_DEFS[boss(w).type].id);
        damageEnemy(w, boss(w), 1e12, 1, 0, false);
        run(w, SIM.step);
      } else passFloor(w);
    }
    expect(lords).toEqual(CHAPTERS.map((c) => c.boss));
    expect(w.theme).toBe(0);
    expect(w.over).toBe(false);
  });

  it('bot kulede ölene kadar tırmanır; sınırlar aşılmaz', () => {
    for (const seed of [1, 2, 3]) {
      const w = tower(seed);
      const b = new Bot();
      while (!w.over && w.t < 900) {
        b.think(w);
        w.step(SIM.step, b.ix, b.iy);
        w.ev.clear();
        b.resolveLevelUps(w);
        expect(w.zones.count).toBeLessThanOrEqual(LIMITS.zones);
      }
      expect(w.over).toBe(true);
      expect(w.floor).toBeGreaterThan(3);
      expect(w.floorAt).toBeLessThanOrEqual(w.t);
    }
  });

  it('rütbeler artan katlardan oluşur', () => {
    expect(rankOf(1)).toBe(0);
    expect(rankOf(10)).toBe(0);
    expect(rankOf(11)).toBe(1);
    expect(rankOf(500)).toBe(RANKS.length - 1);
  });
});

describe('yeni düşmanlar ve lordlar', () => {
  const at = (w: World, id: string, x: number, y: number) => spawnEnemy(w, ENEMY_INDEX[id], x, y)!;

  it('sis hortlağı sisteyken hasar almaz ve vermez', () => {
    const w = new World(4);
    const e = at(w, 'wraith', 5, 5);
    e.mist = true;
    e.phT = 10;
    const hp = e.hp;
    damageEnemy(w, e, 1000, 1, 0, false);
    expect(e.hp).toBe(hp);
    w.p.inv = 0;
    run(w, 0.3, false);
    expect(w.p.hp).toBe(w.p.maxHp);
    e.phT = 0;
    run(w, 0.1);
    expect(e.mist).toBe(false);
    damageEnemy(w, e, 1000, 1, 0, false);
    expect(e.active).toBe(false);
  });

  it('köz cini ateş bırakır, yıldız gözü mermi saçar', () => {
    const w = new World(5);
    damageEnemy(w, at(w, 'ember', 300, 0), 1e6, 1, 0, false);
    expect(w.zones.count).toBe(1);
    damageEnemy(w, at(w, 'star', -300, 0), 1e6, 1, 0, false);
    expect(w.shots.items.slice(0, w.shots.count).filter((s) => s.hostile)).toHaveLength(6);
  });

  it('ateş içinde duranı, bomba süresi bitince yakındakini vurur; uzaktakine dokunmaz', () => {
    const w = new World(6);
    spawnFire(w, 0, 0, 30, 2, 5, 0);
    run(w, 0.4, false);
    expect(w.p.hp).toBe(w.p.maxHp); // çekilmek için ilk an yakmaz
    run(w, 0.3, false);
    expect(w.p.hp).toBeCloseTo(w.p.maxHp - 5);
    const v = new World(7);
    const s = spawnShadow(v, 0, 20, 0)!;
    s.smoke = 0;
    spawnBomb(v, 0, 0, 50, 0.5, 20, 0);
    spawnBomb(v, 900, 0, 50, 0.5, 20, 0);
    run(v, 0.45, false);
    expect(v.p.hp).toBe(v.p.maxHp);
    run(v, 0.2, false);
    expect(v.p.hp).toBe(v.p.maxHp - 20);
    expect(s.hp).toBeLessThan(s.maxHp);
    expect(v.zones.count).toBe(0);
  });

  it('her lord kendi özel saldırısını yapar', () => {
    const special = (id: string): World => {
      const w = new World(8);
      const b = at(w, id, 0, -200);
      w.boss = b;
      b.specT = 0;
      run(w, SIM.step * 2);
      return w;
    };
    const fog = special('boss_fog');
    expect(fog.enemies.items.slice(0, fog.enemies.count).filter((e) => e.mist)).toHaveLength(BOSS_FX.summonN);
    expect(special('boss_ember').zones.count).toBe(BOSS_FX.bombN);
    const v = special('boss_void');
    const seen = run(v, BOSS_FX.spiralSec + 0.2);
    expect(seen).toContain(EV.BLINK);
    expect(v.shots.items.slice(0, v.shots.count).filter((s) => s.hostile).length).toBeGreaterThan(20);
  });
});

describe('mühürler ve kule ödülleri', () => {
  const WIN = { chapter: 1, time: 330, kills: 2500, raised: 90, miniboss: true, won: true };
  const T0 = new Date(2026, 11, 23, 12).getTime();

  it('mühür koşula göre verilir, bir kez kazanılır ve kalıcı bonus ekler', () => {
    const g = CHAPTERS[1].seal;
    expect(sealsFor(1, { bossSec: g.sec, bossHits: g.hits, army: g.army })).toBe(7);
    expect(sealsFor(1, { bossSec: g.sec + 1, bossHits: g.hits + 1, army: g.army - 1 })).toBe(0);
    expect(sealsFor(1, {})).toBe(0);
    const s = newSave();
    const base = metaBonus(s);
    const a = applyRun(s, { ...WIN, bossSec: 5, bossHits: 99, army: 99 }, T0);
    expect(a.seals).toBe(0b101);
    const b = applyRun(s, { ...WIN, bossSec: 5, bossHits: 0, army: 1 }, T0);
    expect(b.seals).toBe(0b010);
    expect(s.seals[1]).toBe(7);
    for (const g of Object.values(s.gear)) g.fill(0); // koşudan düşen parçalar karışmasın
    const m = metaBonus(s);
    expect(m.dmgPct).toBeCloseTo(base.dmgPct + SEALS[0].per / 100);
    expect(m.hp).toBe(base.hp + SEALS[1].per);
    expect(m.shadePct).toBeCloseTo(base.shadePct + SEALS[2].per / 100);
  });

  it('yenilgide mühür verilmez', () => {
    const s = newSave();
    applyRun(s, { ...WIN, won: false, bossSec: 1, bossHits: 0, army: 99 }, T0);
    expect(s.seals[1]).toBe(0);
  });

  it('kule: rekor, haftalık rekor, rütbe, ruh taşı ve son lord General olur', () => {
    const s = newSave();
    const run1 = { floor: 24, floorAt: 170.6, time: 190, kills: 1100, raised: 60, ranked: true };
    const a = applyTower(s, run1, T0);
    expect(a).toMatchObject({ record: true, rank: 2, souls: 2 });
    expect(a.items).toHaveLength(2);
    expect(s.tower).toMatchObject({ best: 24, bestSec: 170, weekBest: 24, runs: 1 });
    expect(takeGeneral(s)).toBe(sectionOf(24) - 1);
    const b = applyTower(s, { ...run1, floor: 12, floorAt: 60 }, T0);
    expect(b).toMatchObject({ record: false, rank: -1, souls: 0 });
    expect(s.tower.best).toBe(24);
    // Aynı katta daha hızlı: süre iyileşir
    applyTower(s, { ...run1, floorAt: 150 }, T0);
    expect(s.tower).toMatchObject({ best: 24, bestSec: 150, weekSec: 150 });
    // Yeni hafta: haftalık rekor sıfırdan, genel rekor durur
    applyTower(s, { ...run1, floor: 9, floorAt: 40 }, T0 + 8 * 86_400_000);
    expect(s.tower).toMatchObject({ best: 24, weekBest: 9, weekSec: 40 });
  });

  it('test botunun koşusu altın verir ama rekor ve rütbe saymaz', () => {
    const s = newSave();
    const run0 = { floor: 44, floorAt: 300, time: 320, kills: 3000, raised: 60, ranked: false };
    expect(applyTower(s, run0, T0)).toMatchObject({ record: false, rank: -1, souls: 0 });
    expect(s.gold).toBeGreaterThan(0);
    expect(s.tower).toMatchObject({ best: 0, weekBest: 0, runs: 0 });
  });

  it('eski kayıt: üç bölümü bitirmiş oyuncuya dördüncü bölüm açılır, yeni alanlar dolar', () => {
    const old = {
      version: 1,
      chapters: { unlocked: 3, selected: 2, cleared: [true, true, true], best: [1, 2, 3] },
    };
    const s = migrate(old)!;
    expect(s.chapters.unlocked).toBe(4);
    expect(s.chapters.cleared).toHaveLength(CHAPTERS.length);
    expect(s.seals).toEqual(CHAPTERS.map(() => 0));
    expect(s.tower.best).toBe(0);
    expect(
      migrate({ version: 1, chapters: { unlocked: 3, cleared: [true, true, false] } })!.chapters.unlocked,
    ).toBe(3);
  });
});
