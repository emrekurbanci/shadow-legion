import { describe, expect, it } from 'vitest';
import { CARDS, ENEMY_INDEX, PLAYER, SIM } from '../../src/config';
import { spawnEnemy } from '../../src/systems/EnemySpawner';
import { applyCard } from '../../src/systems/LevelUp';
import { killShadow, spawnShadow } from '../../src/systems/ShadowArmy';
import { World } from '../../src/systems/World';

const card = (id: string): number => CARDS.findIndex((c) => c.id === id);
const fxCount = (w: World, kind: number): number =>
  w.fx.all.filter((f) => f.active && f.kind === kind).length;

describe('elektrik güçleri', () => {
  it('elektrik alanı içerdekine hasar verir, dışardakine vermez', () => {
    const w = new World(1);
    applyCard(w, card('aura'));
    const near = spawnEnemy(w, ENEMY_INDEX.tank, 70, 0)!;
    const far = spawnEnemy(w, ENEMY_INDEX.tank, 0, 300)!;
    w.p.daggerT = 99;
    w.st.swordCount = 0;
    w.step(SIM.step, 0, 0);
    expect(near.hp).toBeLessThan(near.maxHp);
    expect(far.hp).toBe(far.maxHp);
  });

  it('yıldırım yalnızca ekrandaki düşmana düşer', () => {
    const w = new World(1);
    applyCard(w, card('storm'));
    w.p.daggerT = 99;
    const off = spawnEnemy(w, ENEMY_INDEX.tank, PLAYER.stormHalfW + 80, 0)!;
    w.p.stormT = 0;
    w.step(SIM.step, 0, 0);
    expect(off.hp).toBe(off.maxHp);
    const on = spawnEnemy(w, ENEMY_INDEX.tank, 180, 0)!;
    w.p.stormT = 0;
    w.step(SIM.step, 0, 0);
    expect(on.hp).toBeLessThan(on.maxHp);
    expect(fxCount(w, 3)).toBe(1);
  });
});

describe('gölge ölümü', () => {
  it('ruh efekti çıkar; Ölüm patlaması kartıyla çevreye hasar verir', () => {
    const w = new World(1);
    applyCard(w, card('boom'));
    const e = spawnEnemy(w, ENEMY_INDEX.tank, 240, 0)!;
    w.hashE.insert(e.slot, e.x, e.y);
    killShadow(w, spawnShadow(w, 0, 220, 0)!);
    expect(fxCount(w, 4)).toBe(1);
    expect(fxCount(w, 5)).toBe(1);
    expect(e.hp).toBeLessThan(e.maxHp);
  });
});
