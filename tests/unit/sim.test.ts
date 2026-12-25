import { describe, expect, it } from 'vitest';
import { LIMITS, SIM, CARDS } from '../../src/config';
import { World } from '../../src/systems/World';
import { Bot } from '../../src/systems/Bot';
import { applyCard } from '../../src/systems/LevelUp';

interface RunResult {
  t: number;
  kills: number;
  peakArmy: number;
  peakEnemies: number;
  raised: number;
  lost: number;
  lv: number;
  over: boolean;
  avgStepMs: number;
  maxStepMs: number;
}

function simulate(
  seed: number,
  seconds: number,
  pick: (w: World) => number | null,
  immortal = false,
): RunResult {
  const w = new World(seed);
  const bot = new Bot();
  let peakEnemies = 0;
  let total = 0;
  let max = 0;
  let steps = 0;
  while (w.t < seconds && !w.over) {
    bot.think(w);
    if (immortal) w.p.hp = w.p.maxHp;
    const t0 = performance.now();
    w.step(SIM.step, bot.ix, bot.iy);
    const dt = performance.now() - t0;
    total += dt;
    steps++;
    if (dt > max) max = dt;
    w.ev.clear();
    while (w.pendingLevelUps > 0) {
      w.pendingLevelUps--;
      const c = pick(w);
      if (c !== null) applyCard(w, c);
    }
    if (w.enemies.count > peakEnemies) peakEnemies = w.enemies.count;
    // Havuz sınırları asla aşılmamalı
    expect(w.enemies.count).toBeLessThanOrEqual(LIMITS.enemies);
    expect(w.shadows.count).toBeLessThanOrEqual(LIMITS.shadows);
  }
  return {
    t: w.t,
    kills: w.kills,
    peakArmy: w.peakArmy,
    peakEnemies,
    raised: w.raised,
    lost: w.lost,
    lv: w.p.lv,
    over: w.over,
    avgStepMs: total / steps,
    maxStepMs: max,
  };
}

import { rollChoices } from '../../src/systems/LevelUp';
/** "Mantıklı oyuncu": ordu kartlarını (özellikle sınır/diriliş) önceler, yoksa hasar/can. */
const PRIORITY = [
  'legioncall',
  'rise',
  'ironshade',
  'bloodpact',
  'sword',
  'bloodhone',
  'daggers',
  'ironheart',
];
const armyFirst = (w: World): number | null => {
  const out: number[] = [];
  const n = rollChoices(w, out);
  let best = out[0];
  let bestRank = 99;
  for (let i = 0; i < n; i++) {
    if (out[i] < 0) continue;
    let r = PRIORITY.indexOf(CARDS[out[i]].id);
    if (r < 0) r = 50;
    if (r < bestRank) {
      bestRank = r;
      best = out[i];
    }
  }
  return best;
};
const random = (w: World): number | null => {
  const out: number[] = [];
  const n = rollChoices(w, out);
  return out[w.rng.int(n)];
};

describe('Bot simülasyonu (headless, 5 dk)', () => {
  it('ordu odaklı seçimlerle 5 dakikada 40+ gölge ordusu mümkün', () => {
    const results = [1, 2, 3, 4, 5, 6].map((s) => simulate(s, 300, armyFirst));
    console.log('armyFirst', JSON.stringify(results));
    // En az bir koşuda 40+ ordu; ve koşuların çoğunda 30+ (kazara değil, tasarım gereği ulaşılabilir)
    expect(Math.max(...results.map((r) => r.peakArmy))).toBeGreaterThanOrEqual(40);
    expect(results.filter((r) => r.peakArmy >= 30).length).toBeGreaterThanOrEqual(4);
  });

  it('kahraman hayatta kaldığında (ölümsüz bot) 5 dakikada ordu her koşuda 40+ olur', () => {
    const results = [1, 2, 3, 4].map((s) => simulate(s, 300, armyFirst, true));
    console.log(
      'immortal',
      JSON.stringify(results.map((r) => ({ army: r.peakArmy, kills: r.kills, lv: r.lv }))),
    );
    for (const r of results) {
      expect(r.over).toBe(false);
      expect(r.peakArmy).toBeGreaterThanOrEqual(40);
    }
  });

  it('rastgele seçimlerle çökmeden ilerler; entity sınırları korunur', () => {
    const r = simulate(42, 300, random);
    console.log('random', JSON.stringify(r));
    expect(Number.isFinite(r.kills)).toBe(true);
    expect(r.kills).toBeGreaterThan(50);
  });

  it('300 düşman + 80 gölge adımı 16 ms bütçesinin çok altında', () => {
    const w = new World(5);
    w.st.meta = { ...w.st.meta, army: 60 };
    w.st.derive(w.mods);
    // 300 düşman ve 80 gölgeyi doldur
    for (let i = 0; i < 80; i++) {
      const e = w.shadows.acquire()!;
      e.kind = i % 3;
      e.r = 10;
      e.hp = e.maxHp = 1e9;
      e.dmg = 5;
      e.spd = 120;
      e.atkCd = 0.6;
      e.fid = i;
      e.x = (Math.random() - 0.5) * 200;
      e.y = (Math.random() - 0.5) * 200;
    }
    w.p.hp = w.p.maxHp = 1e9;
    for (let i = 0; i < 300; i++) {
      const e = w.enemies.acquire()!;
      e.type = i % 6;
      e.r = 10;
      e.hp = e.maxHp = 1e9;
      e.spd = 40;
      e.dmg = 1;
      const a = Math.random() * 6.28;
      e.x = Math.cos(a) * (150 + Math.random() * 300);
      e.y = Math.sin(a) * (150 + Math.random() * 300);
    }
    for (let i = 0; i < 60; i++) w.step(SIM.step, 0, 0); // ısınma
    const t0 = performance.now();
    const N = 300;
    for (let i = 0; i < N; i++) {
      w.step(SIM.step, 0.5, 0.2);
      w.ev.clear();
    }
    const ms = (performance.now() - t0) / N;
    console.log(`300+80 adım süresi: ${ms.toFixed(3)} ms`);
    expect(ms).toBeLessThan(8);
  });
});

describe('videoyla diriliş', () => {
  it('düşen kalkar, çevresi açılır, koşu kaldığı yerden sürer', () => {
    const w = new World(21);
    const bot = new Bot();
    while (w.t < 90) {
      bot.think(w);
      w.p.hp = w.p.maxHp;
      w.pendingLevelUps = 0;
      w.step(SIM.step, bot.ix, bot.iy);
      w.ev.clear();
    }
    w.p.inv = 0;
    w.p.hp = 0;
    w.step(SIM.step, 0, 0);
    expect(w.over).toBe(true);
    const t = w.t;
    w.revive();
    expect(w.over).toBe(false);
    expect(w.p.hp).toBeGreaterThan(w.p.maxHp * 0.5);
    for (let i = 0; i < w.enemies.count; i++) {
      const e = w.enemies.items[i];
      if (e !== w.boss) expect(Math.hypot(e.x - w.p.x, e.y - w.p.y)).toBeGreaterThan(250);
    }
    // Kalkınca hemen yeniden düşmez
    for (let i = 0; i < 120; i++) w.step(SIM.step, 0, 0);
    expect(w.over).toBe(false);
    expect(w.t).toBeGreaterThan(t + 1.5);
  });
});
