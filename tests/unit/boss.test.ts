import { describe, expect, it } from 'vitest';
import { ENEMY_DEFS, ENEMY_INDEX, RUN, SIM } from '../../src/config';
import { SPRITES } from '../../src/art/sprites';
import { damageEnemy } from '../../src/systems/Combat';
import { EV } from '../../src/systems/Events';
import { GENERAL_KIND } from '../../src/systems/ShadowArmy';
import { World } from '../../src/systems/World';

function run(w: World, sec: number): number[] {
  const seen: number[] = [];
  for (let i = 0; i < sec / SIM.step; i++) {
    w.p.hp = w.p.maxHp;
    w.step(SIM.step, 0, 0);
    for (let k = 0; k < w.ev.count; k++) seen.push(w.ev.kind[k]);
    w.ev.clear();
  }
  return seen;
}

describe('koşu yapısı (M4)', () => {
  it('mini-boss 2:30, final boss 5:00 gelir; mini-boss yaşarken final beklemede kalır', () => {
    const w = new World(1);
    w.t = RUN.minibossAt - 0.1;
    expect(run(w, 0.3)).toContain(EV.BOSS_SPAWN);
    expect(w.boss?.type).toBe(ENEMY_INDEX.miniboss);
    w.boss!.hp = 1e9;
    w.t = RUN.bossAt;
    run(w, 0.3);
    expect(w.bossDone).toBe(false);
    damageEnemy(w, w.boss!, 1e10, 1, 0, false);
    run(w, 0.1);
    expect(w.won).toBe(false);
    expect(w.boss?.type).toBe(ENEMY_INDEX.boss);
  });

  it('final boss ölünce koşu kazanılır, düşmanlar temizlenir ve General dirilir', () => {
    const w = new World(2);
    w.minibossDone = true;
    w.t = RUN.bossAt;
    run(w, 3);
    expect(w.enemies.count).toBeGreaterThan(1);
    damageEnemy(w, w.boss!, 1e10, 1, 0, false);
    expect(run(w, 0.05)).toContain(EV.VICTORY);
    expect(w.won).toBe(true);
    expect(w.enemies.count).toBe(0);
    expect(w.shadows.all.some((s) => s.active && s.kind === GENERAL_KIND)).toBe(true);
    run(w, 2);
    expect(w.enemies.count).toBe(0);
    expect(w.over).toBe(false);
  });

  it('kaydedilen General bir sonraki koşuya orduyla başlar; reset temizler', () => {
    const w = new World(3, true);
    expect(w.army).toBe(1);
    expect(w.shadows.items[0].kind).toBe(GENERAL_KIND);
    w.reset(3);
    expect(w.army).toBe(0);
  });

  it('gerçek kare süresiyle (30/60/120 Hz) aynı oyun süresi ilerler', () => {
    for (const hz of [30, 60, 120]) {
      const w = new World(4);
      for (let i = 0; i < hz * 5; i++) w.step(1 / hz, 1, 0);
      expect(w.t).toBeCloseTo(5, 3);
      expect(w.p.x).toBeCloseTo(5 * w.st.moveSpd, 0);
    }
  });
});

describe('piksel karakterler', () => {
  it('her düşmanın sprite tanımı var; aynalı satırlar eşit uzunlukta, renkler tanımlı', () => {
    for (const d of ENEMY_DEFS) expect(SPRITES[d.spr]).toBeDefined();
    for (const [id, raw] of Object.entries(SPRITES)) {
      const def = raw as {
        pal: Record<string, number>;
        mirror?: boolean;
        body: string[];
        legs?: string[][];
        frames?: string[][];
      };
      const rows = [...def.body, ...(def.legs ?? []).flat(), ...(def.frames ?? []).flat()];
      if (def.mirror) expect(new Set(rows.map((r) => r.length)).size, id).toBe(1);
      for (const c of rows.join('')) if (c !== '.') expect(def.pal[c], `${id}:${c}`).toBeDefined();
    }
  });
});
