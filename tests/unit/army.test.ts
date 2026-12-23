import { describe, expect, it } from 'vitest';
import { ARMY, CARDS, ENEMY_INDEX } from '../../src/config';
import { World } from '../../src/systems/World';
import { spawnEnemy } from '../../src/systems/EnemySpawner';
import { killEnemy } from '../../src/systems/Combat';
import { applyCard, rollChoices } from '../../src/systems/LevelUp';
import { EV } from '../../src/systems/Events';

function killN(w: World, type: string, n: number): void {
  for (let i = 0; i < n; i++) {
    const e = spawnEnemy(w, ENEMY_INDEX[type], 300, 300)!;
    killEnemy(w, e);
  }
}

describe('Diriliş (ShadowArmy)', () => {
  it('elit öldüğünde %100 gölge çıkar', () => {
    const w = new World(1);
    killN(w, 'elite', 5);
    expect(w.shadows.count).toBe(5);
  });

  it('normal düşmanlarda yaklaşık %15 diriliş', () => {
    const w = new World(2);
    w.st.meta = { ...w.st.meta, army: 60 };
    w.st.derive(w.mods);
    killN(w, 'runner', 600);
    const rate = w.shadows.count / 600;
    expect(rate).toBeGreaterThan(0.08);
    expect(rate).toBeLessThan(0.3);
  });

  it('kamikaze dirilmez', () => {
    const w = new World(3);
    killN(w, 'kamikaze', 100);
    expect(w.shadows.count).toBe(0);
  });

  it('başlangıç ordu sınırı 20; limit dolunca en zayıf gölge güçlenir', () => {
    const w = new World(4);
    expect(w.st.armyLimit).toBe(ARMY.limitStart);
    killN(w, 'elite', 20);
    expect(w.shadows.count).toBe(20);
    for (let i = 0; i < w.shadows.count; i++) w.shadows.items[i].smoke = 0; // dumandan çıktılar
    const before = w.shadows.items.slice(0, 20).reduce((a, s) => a + s.maxHp, 0);
    killN(w, 'elite', 1);
    expect(w.shadows.count).toBe(20);
    const after = w.shadows.items.slice(0, 20).reduce((a, s) => a + s.maxHp, 0);
    expect(after).toBeGreaterThan(before);
  });

  it("ordu sınırı kartlarla 80'e kadar çıkabilir, asla aşmaz", () => {
    const w = new World(5);
    const idx = CARDS.findIndex((c) => c.id === 'legioncall');
    for (let i = 0; i < 5; i++) applyCard(w, idx);
    expect(w.st.armyLimit).toBe(50);
    w.st.meta = { ...w.st.meta, army: 100 }; // talent
    w.st.derive(w.mods);
    expect(w.st.armyLimit).toBe(ARMY.limitMax);
  });

  it('LEJYON 25 olayı bir kez tetiklenir', () => {
    const w = new World(6);
    w.st.meta = { ...w.st.meta, army: 60 };
    w.st.derive(w.mods);
    killN(w, 'elite', 30);
    let n25 = 0;
    for (let i = 0; i < w.ev.count; i++) if (w.ev.kind[i] === EV.LEGION && w.ev.v[i] === 25) n25++;
    expect(n25).toBe(1);
  });

  it('diriliş şansı kartı ihtimali artırır', () => {
    const w = new World(7);
    const idx = CARDS.findIndex((c) => c.id === 'rise');
    for (let i = 0; i < 5; i++) applyCard(w, idx);
    expect(w.st.resChance).toBeCloseTo(0.4, 5);
  });

  it('ordu sayısı 30+ iken lejyon gücü kahraman hasarını artırır', () => {
    const w = new World(8);
    const idx = CARDS.findIndex((c) => c.id === 'legionpower');
    applyCard(w, idx);
    w.st.meta = { ...w.st.meta, army: 60 };
    w.st.derive(w.mods);
    w.step(1 / 60, 0, 0);
    const base = w.heroDmgMul;
    killN(w, 'elite', 31);
    w.step(1 / 60, 0, 0);
    expect(w.heroDmgMul).toBeGreaterThan(base);
  });
});

describe('Level-up kartları', () => {
  it('en az 16 kart, her biri 5 seviye, iki kategori', () => {
    expect(CARDS.length).toBeGreaterThanOrEqual(16);
    expect(CARDS.every((c) => c.max === 5)).toBe(true);
    expect(CARDS.some((c) => c.cat === 'hero')).toBe(true);
    expect(CARDS.some((c) => c.cat === 'army')).toBe(true);
    expect(new Set(CARDS.map((c) => c.id)).size).toBe(CARDS.length);
  });

  it('3 benzersiz kart seçer; maksimum kartlar çıkmaz', () => {
    const w = new World(9);
    const out: number[] = [];
    for (let k = 0; k < 50; k++) {
      expect(rollChoices(w, out)).toBe(3);
      expect(new Set(out).size).toBe(3);
    }
    const si = CARDS.findIndex((c) => c.id === 'sword');
    for (let i = 0; i < 5; i++) applyCard(w, si);
    for (let k = 0; k < 100; k++) {
      rollChoices(w, out);
      expect(out.includes(si)).toBe(false);
    }
  });

  it('hepsi maksimumda ise tek şifa kartı döner', () => {
    const w = new World(10);
    for (let i = 0; i < CARDS.length; i++) w.picks[i] = CARDS[i].max;
    const out: number[] = [];
    expect(rollChoices(w, out)).toBe(1);
    expect(out[0]).toBe(-1);
  });

  it('kılıç kartı kılıç sayısını artırır', () => {
    const w = new World(11);
    const si = CARDS.findIndex((c) => c.id === 'sword');
    applyCard(w, si);
    applyCard(w, si);
    expect(w.st.swordCount).toBe(3);
  });
});
