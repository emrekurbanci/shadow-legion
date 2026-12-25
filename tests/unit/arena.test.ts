import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ARENAS, ARENA_IDS, arenaNow, lockOf, SKY_AT } from '../../arena/src/arenas';
import {
  AI,
  ARENA,
  BOSS_IDS,
  CARD_INDEX,
  CARDS,
  E,
  ENEMIES,
  REROLL,
  RISE,
  ROLES,
  ULT,
  type CardId,
  type EnemyId,
} from '../../arena/src/config';
import { dicts } from '../../arena/src/i18n';
import { dayOf, GIFTS, modsOf, questValue, takeGift, turnDay } from '../../arena/src/meta/daily';
import {
  claim,
  GOALS,
  lockedCards,
  modeLock,
  nearest,
  pending,
  soulSlots,
  tallyOf,
} from '../../arena/src/meta/goals';
import { DUEL, FURY, type ModeId } from '../../arena/src/modes';
import { awayRate, haulOf } from '../../arena/src/meta/away';
import {
  awayHaul,
  moonMax,
  newSave,
  parseSave,
  reckon,
  save,
  settle,
  tookHaul,
  touch,
  type RunResult,
  type Save,
} from '../../arena/src/save';
import { Bot } from '../../arena/src/sim/Bot';
import { evoReady, roll, take } from '../../arena/src/sim/cards';
import { duelOrder, pickBosses, pickCast } from '../../arena/src/sim/cast';
import { strike } from '../../arena/src/sim/combat';
import { dropAt } from '../../arena/src/sim/drops';
import { spawnAt } from '../../arena/src/sim/enemies';
import { EV } from '../../arena/src/sim/events';
import { NO_FORGE } from '../../arena/src/sim/stats';
import { World } from '../../arena/src/sim/World';
import { Rng } from '../../src/systems/Rng';
import { logicalSize } from '../../arena/src/ui/view';

const DT = 1 / 60;
function play(seed: number, sec: number): World {
  const w = new World(seed);
  const bot = new Bot();
  for (let i = 0; i < sec * 60 && !w.over; i++) {
    bot.think(w, DT);
    if (bot.dash) w.dash(bot.ix, bot.iy);
    if (bot.ult) w.castUlt();
    w.step(DT, bot.ix, bot.iy);
    bot.cards(w);
  }
  return w;
}

describe('Arena simülasyonu', () => {
  it('aynı tohum aynı koşuyu verir', () => {
    const [a, b] = [play(7, 60), play(7, 60)];
    expect([a.kills, a.t, a.p.x, a.p.hp]).toEqual([b.kills, b.t, b.p.x, b.p.hp]);
    expect(a.kills).toBeGreaterThan(20);
  });

  it('her şey arenanın içinde ve sayı kalır', () => {
    const w = play(3, 90);
    expect(Number.isFinite(w.p.hp + w.p.x + w.p.y)).toBe(true);
    expect(Math.abs(w.p.x)).toBeLessThanOrEqual(ARENA.hw);
    expect(Math.abs(w.p.y)).toBeLessThanOrEqual(ARENA.hh);
    for (let i = 0; i < w.enemies.count; i++) {
      const e = w.enemies.items[i];
      expect(Number.isFinite(e.x + e.y + e.hp)).toBe(true);
    }
  });

  it('kartlar yenilenince az önce görünenler gelmez; hak boss devrilince artar', () => {
    const w = new World(4);
    const out: number[] = [];
    for (let k = 0; k < 40; k++) {
      roll(w, out);
      const was = [...out];
      roll(w, out, undefined, was);
      expect(out.length).toBe(3);
      expect(out.some((i) => was.includes(i))).toBe(false);
    }
    // Geriye az kart kaldıysa yenilemek boş dönmez
    CARDS.forEach((c, i) => (w.picks[i] = c.from || i < 3 ? 0 : c.max));
    roll(w, out);
    roll(w, out, undefined, [...out]);
    expect(out.length).toBeGreaterThan(0);
    const n = w.rolls;
    w.absorb(E.golem, 0, 0);
    expect(w.rolls).toBe(n + 1);
    for (let k = 0; k < 9; k++) w.absorb(E.king, 0, 0);
    expect(w.rolls).toBe(REROLL.max);
  });

  it('koşu hemen başlar: ilk saniyede çevrede bir halka iblis, birkaç saniyede ilk kart', () => {
    const w = new World(12, { ult: 0.6 });
    expect(w.ult).toBe(0.6);
    const bot = new Bot();
    for (let i = 0; i < 60; i++) w.step(DT, 0, 0);
    const near = w.enemies.items
      .slice(0, w.enemies.count)
      .filter((e) => Math.hypot(e.x - w.p.x, e.y - w.p.y) < 300);
    expect(near.length).toBeGreaterThanOrEqual(12);
    // Dört yandan
    expect(near.some((e) => e.x > w.p.x + 100) && near.some((e) => e.x < w.p.x - 100)).toBe(true);
    while (w.p.lv < 2 && w.t < 30) {
      bot.think(w, DT);
      w.step(DT, bot.ix, bot.iy);
    }
    expect(w.t).toBeLessThan(8);
    // Boss Yarışı ve Açık Dünya kendi temposunda başlar
    for (const mode of ['boss', 'hunt'] as const) {
      const o = new World(12, { mode });
      for (let i = 0; i < 60; i++) o.step(DT, 0, 0);
      expect(o.woken).toBe(false);
    }
  });

  it('ulti dolmadan atılmaz, dolunca çevredekileri biçer', () => {
    const w = new World(1);
    w.cap = 0;
    expect(w.castUlt()).toBe(false);
    for (let i = 0; i < 8; i++) spawnAt(w, 0, w.p.x + 60 + i * 8, w.p.y);
    w.ult = 1;
    expect(w.castUlt()).toBe(true);
    for (let i = 0; i < ULT.total * 60 + 5; i++) w.step(DT, 0, 0);
    expect(w.kills).toBe(8);
    expect(w.ultT).toBe(-1);
    expect(w.ult).toBeLessThan(1);
  });

  it('dev, yere vurduktan sonra kalakalır', () => {
    const w = new World(1);
    w.cap = 0;
    w.p.maxHp = w.p.hp = 1e6;
    const e = spawnAt(w, 4, w.p.x + 40, w.p.y)!;
    e.hp = e.maxHp = 1e6;
    e.cd = AI.bruteCd;
    const x = e.x;
    e.kb = 0;
    w.p.x += 300;
    for (let i = 0; i < 12; i++) w.step(DT, 0, 0);
    expect(Math.abs(e.x - x)).toBeLessThan(2);
  });

  it('kartlar: üç farklı seçenek, alınan işlenir', () => {
    const w = new World(5);
    const out: number[] = [];
    for (let i = 0; i < 40; i++) {
      roll(w, out);
      expect(new Set(out).size).toBe(out.length);
      take(w, out[0]);
    }
    expect(w.picks.reduce((a, b) => a + b, 0)).toBeGreaterThan(30);
    CARDS.forEach((c, i) => expect(w.picks[i]).toBeLessThanOrEqual(c.max));
  });
});

/** Boş bir dünya: kapılardan kimse çıkmaz */
function empty(seed = 1, set = {}): World {
  const w = new World(seed, set);
  w.cap = 0;
  w.nextBoss = w.nextElite = w.nextRush = w.nextGold = 1e9;
  w.p.hp = w.p.maxHp = 1e6;
  return w;
}
const run = (w: World, sec: number, ix = 0, iy = 0, each?: () => void): void => {
  for (let i = 0; i < sec * 60 && !w.over; i++) {
    w.step(DT, ix, iy);
    each?.();
  }
};
const own = (w: World, cards: Partial<Record<CardId, number>>): void => {
  for (const [k, n] of Object.entries(cards)) w.picks[CARD_INDEX[k as CardId]] = n;
  w.derive();
};

describe('Diriliş', () => {
  const quiet = (revive: number): World => {
    const w = new World(3, { forge: { ...NO_FORGE, revive } });
    w.cap = 0;
    return w;
  };
  const run = (w: World, sec: number): number[] => {
    const seen: number[] = [];
    for (let i = 0; i < sec * 60; i++) {
      w.step(1 / 60, 0, 0);
      for (let k = 0; k < w.ev.count; k++) seen.push(w.ev.kind[k]);
      w.ev.clear();
    }
    return seen;
  };

  it('yemin: düşen kalkar, can dolar, çevresi savrulur, kısa süre dokunulmaz', () => {
    const w = quiet(2);
    const near = spawnAt(w, E.imp, 90, 40)!;
    const far = spawnAt(w, E.brute, 620, 600)!;
    w.p.hp = 0;
    const seen = run(w, RISE.total + 0.1);
    expect(seen).toContain(EV.FALL);
    expect(seen).toContain(EV.REVIVE);
    expect(w.over).toBe(false);
    expect(w.riseT).toBe(-1);
    expect(w.p.revives).toBe(1);
    expect(w.p.hp).toBe(w.p.maxHp);
    expect(w.p.safe).toBeGreaterThan(RISE.safe - 0.3);
    expect(w.ult).toBe(1);
    expect(near.active).toBe(false);
    expect(far.active).toBe(true);
  });

  it('dünya diriliş boyunca bekler: süre ve sürü ilerlemez', () => {
    const w = quiet(1);
    const e = spawnAt(w, E.brute, 600, 600)!;
    w.p.hp = 0;
    w.step(1 / 60, 0, 0);
    const [t, x] = [w.t, e.x];
    run(w, RISE.hit - 0.2);
    expect(w.t).toBe(t);
    expect(e.x).toBe(x);
  });

  it('yemin yoksa koşu biter; altınla bir kez daha kalkılır', () => {
    const w = quiet(0);
    w.p.hp = 0;
    expect(run(w, 0.1)).toContain(EV.DEATH);
    expect(w.over).toBe(true);
    w.second = true;
    w.rise(RISE.hit - 0.4);
    run(w, RISE.total);
    expect(w.over).toBe(false);
    expect(w.p.hp).toBe(w.p.maxHp);
  });
});

describe('Yeni canavarlar', () => {
  it('kadro: her göreve kendi listesinden canavar, görülmemişler öne', () => {
    const seen = new Set<string>();
    for (let s = 0; s < 40; s++) {
      const c = pickCast(new Rng(s), undefined, new Set(['hound', 'wraith']));
      for (const [role, id] of Object.entries(c.first))
        expect(ROLES[role as keyof typeof ROLES]).toContain(id);
      for (const id of Object.values(c.first)) seen.add(id);
    }
    expect(seen.size).toBeGreaterThan(9);
    expect(
      pickCast(new Rng(3), new Set<EnemyId>(['imp', 'bat', 'claw', 'horned', 'brute', 'split'])).first.fast,
    ).toBe('bat');
  });

  it('muhafız önden geleni karşılar, arkadan geleni yer', () => {
    const w = empty();
    w.p.slashCd = 1e9;
    const e = spawnAt(w, E.guard, w.p.x + 60, w.p.y)!;
    e.ang = Math.PI;
    const hp = e.hp;
    strike(w, e, 10, 1, 0, 0, true);
    const front = hp - e.hp;
    e.hp = hp;
    e.ang = 0;
    strike(w, e, 10, 1, 0, 0, true);
    expect(front).toBeLessThan((hp - e.hp) * 0.5);
  });

  it('oburcuk bölünür, kor kafa kesilince yanındakileri yakar, koza çatlar', () => {
    const w = empty();
    w.p.slashCd = 1e9;
    strike(w, spawnAt(w, E.split, 300, 300)!, 1e6, 1, 0, 0);
    expect(w.enemies.count).toBe(3);
    w.enemies.releaseAll();
    const near = spawnAt(w, E.imp, -300, 300)!;
    run(w, 0.05);
    strike(w, spawnAt(w, E.wisp, -280, 300)!, 1e6, 1, 0, 0);
    run(w, 0.4);
    expect(near.active).toBe(false);
    w.enemies.releaseAll();
    spawnAt(w, E.egg, 400, -300);
    run(w, AI.eggSec + 0.2);
    expect(w.enemies.count).toBe(2);
    expect(w.enemies.items[0].type).not.toBe(E.egg);
  });

  it('hazine iblisi kaçar; yakalanınca ikramiyeli sandık bırakır', () => {
    const w = empty();
    w.p.slashCd = 1e9;
    const e = spawnAt(w, E.gold, w.p.x + 80, w.p.y)!;
    run(w, 1);
    expect(Math.hypot(e.x - w.p.x, e.y - w.p.y)).toBeGreaterThan(120);
    strike(w, e, 1e6, 1, 0, 0);
    const chest = w.gems.items.slice(0, w.gems.count).find((g) => g.kind === 4)!;
    expect(chest.v).toBeGreaterThanOrEqual(3);
    expect(w.tally.gold).toBe(1);
  });
});

describe("Boss'lar", () => {
  it("sıra: üçüncüsü Kral; Boss Yarışı'nda sekizi de birer kez", () => {
    for (let s = 0; s < 20; s++) {
      const l = pickBosses(new Rng(s));
      expect(l[2]).toBe('king');
      expect([...l].sort()).toEqual([...BOSS_IDS].sort());
      const d = duelOrder(new Rng(s));
      expect(d.at(-1)).toBe('king');
      expect([...d].sort()).toEqual([...BOSS_IDS].sort());
    }
    expect(pickBosses(new Rng(1), {}, new Set(BOSS_IDS.filter((b) => b !== 'twin')))).not.toContain('twin');
  });

  it.each([...BOSS_IDS])('%s: bütün saldırıları döner, arenadan çıkmaz, oyuncuya vurabilir', (id) => {
    const w = empty(3, { bosses: [id] });
    w.nextBoss = 0;
    const used = new Set<number>();
    let hurts = 0;
    let out = 0;
    run(w, 60, 0, 0, () => {
      const b = w.boss;
      if (!b) return;
      w.p.slashCd = 1e9;
      if (b.act === 2) used.add(b.atk % ENEMIES[b.type].attacks!.length);
      if (b.enter <= 0) out = Math.max(out, Math.abs(b.x) - ARENA.hw, Math.abs(b.y) - ARENA.hh);
      hurts = w.tally.hurts;
      expect(Number.isFinite(b.x + b.y + b.hp + b.z)).toBe(true);
    });
    expect(used.size).toBe(ENEMIES[E[id]].attacks!.length);
    expect(hurts).toBeGreaterThan(5);
    expect(out).toBeLessThan(1);
  });

  it('devrilen boss ruhunu bırakır; seviyesi önceki devirişlere bakar', () => {
    const w = empty(1, { bosses: ['terror'], kills: { terror: 2 } });
    w.nextBoss = 0;
    run(w, 1.5);
    expect(w.st.dashMax).toBe(1);
    strike(w, w.boss!, 1e9, 1, 0, 0);
    expect(w.souls[E.terror]).toBe(2);
    expect(w.st.dashMax).toBe(2);
    expect(w.p.dashN).toBe(2);
    expect(w.dash(1, 0)).toBe(true);
    run(w, 0.3);
    expect(w.dash(1, 0)).toBe(true);
    run(w, 0.3);
    expect(w.dash(1, 0)).toBe(false);
  });
});

describe('Evrimler ve ruhlar', () => {
  it('koşulu tutan evrim seçimde hep başta gelir', () => {
    const w = empty();
    const out: number[] = [];
    own(w, { wave: 5 });
    expect(evoReady(w, CARD_INDEX.storm)).toBe(false);
    own(w, { reach: 1 });
    roll(w, out);
    expect(out[0]).toBe(CARD_INDEX.storm);
    take(w, out[0]);
    expect(w.st.evo.storm).toBe(true);
    roll(w, out);
    expect(out).not.toContain(CARD_INDEX.storm);
  });

  it.each([
    ['storm', { wave: 5, reach: 1 }],
    ['judge', { bolt: 5, crit: 1 }],
    ['bastion', { orbit: 5, armor: 1 }],
    ['cyclone', { whirl: 5, edge: 1 }],
    ['thousand', { twin: 3, swift: 1 }],
    ['phantom', { dash: 5, boots: 1 }],
  ] as const)('%s daha çok hasar verir', (evo, cards) => {
    const deal = (on: boolean): number => {
      const w = empty(4);
      own(w, { ...cards, ...(on ? { [evo]: 1 } : {}) });
      for (let i = 0; i < 40; i++) {
        const e = spawnAt(
          w,
          E.brute,
          w.p.x + Math.cos(i) * (70 + i * 3),
          w.p.y + Math.sin(i) * (70 + i * 3),
        )!;
        e.hp = e.maxHp = 1e7;
      }
      let sum = 0;
      for (let k = 0; k < 6; k++) {
        w.dash(k % 2 ? 1 : -1, 0);
        run(w, 1);
      }
      for (let i = 0; i < w.enemies.count; i++) sum += 1e7 - w.enemies.items[i].hp;
      return sum;
    };
    expect(deal(true)).toBeGreaterThan(deal(false) * 1.1);
  });

  it('ruhlar: ateş izi yakar, cadı can verir, taş sarsar, kilitli kart çıkmaz', () => {
    const w = empty(1, { souls: { cerberus: 1, witch: 3, golem: 1 }, locked: ['bolt'] });
    w.p.slashCd = 1e9;
    run(w, 0.5, 1, 0);
    expect(w.zones.items.slice(0, w.zones.count).some((z) => z.kind === 6)).toBe(true);
    w.p.hp = 10;
    for (let i = 0; i < 8; i++) strike(w, spawnAt(w, E.imp, 500, 500)!, 1e6, 1, 0, 0);
    expect(w.p.hp).toBeCloseTo(13);
    expect(w.st.quake).toBeGreaterThan(0);
    const out: number[] = [];
    for (let i = 0; i < 60; i++) {
      roll(w, out);
      expect(out).not.toContain(CARD_INDEX.bolt);
    }
    w.fresh = CARD_INDEX.bolt;
    w.open[CARD_INDEX.bolt] = true;
    roll(w, out);
    expect(out).toContain(CARD_INDEX.bolt);
  });

  it('ikramiyeli sandık: değeri kadar yükseltme birden', () => {
    const w = empty();
    dropAt(w, 4, w.p.x, w.p.y - 12, 5, 0);
    run(w, 0.1);
    expect(w.jackpots).toHaveLength(1);
    expect(w.jackpots[0]).toHaveLength(5);
    expect(w.picks.reduce((a, b) => a + b, 0)).toBe(5);
    expect(w.pending).toBe(0);
  });
});

describe('Hedefler, günlük ve kayıt', () => {
  const result = (w: World, over: Partial<RunResult> = {}): RunResult => ({
    t: w.t,
    kills: w.kills,
    lv: w.p.lv,
    combo: w.comboBest,
    gold: 10,
    champion: w.champion,
    mode: w.mode,
    bosses: w.bossKills,
    bossT: w.bossDown,
    done: w.done,
    tally: tallyOf(w),
    seen: ['imp', 'hound'],
    ...over,
  });

  it('yeni oyuncu: kartlar ve modlar kilitli; koşu sonunda açılır, ruh kuşanılır', () => {
    const s = newSave();
    expect(lockedCards(s)).toHaveLength(6);
    expect(modeLock('boss', s)).not.toBeNull();
    const w = empty(2, { bosses: ['golem'] });
    w.nextBoss = 0;
    run(w, 1.3);
    strike(w, w.boss!, 1e9, 1, 0, 0);
    w.t = 71;
    w.kills = 160;
    const out = reckon(s, result(w));
    const ids = out.goals.map((q) => q.id);
    expect(ids).toEqual(expect.arrayContaining(['time60', 'kills150', 'bosses1']));
    expect(out.souls).toEqual([{ id: 'golem', n: 1 }]);
    expect(s.worn).toEqual(['golem']);
    expect(modeLock('boss', s)).toBeNull();
    expect(lockedCards(s)).not.toContain('orbit');
    expect(s.seen).toEqual(['imp', 'hound']);
    // Aynı hedef ikinci kez ödül vermez
    expect(claim(s, out.goals)).toBe(0);
    expect(parseSave(JSON.stringify(s))).toEqual(s);
  });

  it("Kral'dan sonra Kızıl Ay basamakları tek tek açılır", () => {
    const s = newSave();
    s.runs = 5;
    expect(moonMax(s)).toBe(0);
    const w = empty(2);
    w.champion = true;
    expect(reckon(s, result(w)).moon).toBe(1);
    expect(moonMax(s)).toBe(1);
    const w2 = empty(2, { moon: 1 });
    w2.champion = true;
    expect(reckon(s, result(w2)).moon).toBe(2);
    expect(s.moon.won).toBe(1);
    expect(new World(1, { moon: 5 }).dmgMul).toBeGreaterThan(new World(1).dmgMul);
  });

  it('en yakın hedefler: aynı ölçünün ilki, en ilerlemiş olan başta', () => {
    const s = newSave();
    s.best.t = 140;
    s.goals = ['time60'];
    const l = nearest(s, 3);
    expect(l[0].q.id).toBe('time150');
    expect(new Set(l.map((x) => x.q.m)).size).toBe(l.length);
    expect(new Set(GOALS.map((q) => q.id)).size).toBe(GOALS.length);
  });

  it('eski kayıt: ulaşılmış hedefler baştan tamam, bozuk alan düşürmez', () => {
    const s = parseSave('{"gold":10,"runs":9,"champ":1,"best":{"t":262,"kills":812,"lv":17,"combo":140}}');
    expect(s.goals).toEqual(expect.arrayContaining(['time60', 'kills150', 'combo60', 'bosses1', 'runs3']));
    expect(pending(s)).toHaveLength(0);
    expect(lockedCards(s)).toHaveLength(0);
    const bad = parseSave(
      '{"runs":2,"stat":{"kills":"x"},"souls":{"golem":-3,"yok":4,"king":2},"worn":["king","twin","king"],"goals":["yok",3,"souls2"],"moon":{"on":9},"day":{"id":"bugün"}}',
    );
    expect([bad.stat.kills, bad.souls, bad.worn, bad.goals, bad.moon.on, bad.day.id]).toEqual([
      0,
      { king: 2 },
      ['king'],
      ['souls2'],
      0,
      '',
    ]);
    expect(soulSlots(bad)).toBe(2);
  });

  it('gün: aynı gün aynı savaş; görev bir kez ödenir, hediye günde bir', () => {
    const d = dayOf('2027-01-05');
    expect(d).toEqual(dayOf('2027-01-05'));
    const kinds = new Set(Array.from({ length: 30 }, (_, i) => dayOf(`2027-01-${i + 1}`).twists.join()));
    expect(kinds.size).toBeGreaterThan(6);
    expect(Object.values(modsOf(d)).every((v) => v! > 0)).toBe(true);
    const s = newSave();
    s.runs = 4;
    turnDay(s, '2027-01-05');
    const q = d.quests[0];
    s.day.stat[q.m] = q.n - 1;
    expect(questValue(s, q)).toBe(q.n - 1);
    expect(takeGift(s)).toBe(GIFTS[0]);
    expect(takeGift(s)).toBe(0);
    turnDay(s, '2027-01-06');
    expect(s.day.stat).toEqual({});
    expect(takeGift(s)).toBe(GIFTS[1]);
  });
});

describe('Sen yokken', () => {
  const H = 3_600_000;
  const NOW = 1_800_000_000_000;
  const known = (over: Partial<Save> = {}): Save => ({ ...newSave(), runs: 5, ...over });

  it('altın saatle birikir, sekiz saatte dolar; yeni oyuncuya ve erken dönene bir şey yok', () => {
    const s = known();
    expect(haulOf(s, NOW - 0.4 * H, NOW)).toBeNull();
    expect(haulOf(s, NOW + 5 * H, NOW)).toBeNull();
    expect(haulOf(s, 0, NOW)).toBeNull();
    expect(haulOf(known({ runs: 1 }), NOW - 5 * H, NOW)).toBeNull();
    const two = haulOf(s, NOW - 2 * H, NOW)!;
    expect(two.gold).toBe(Math.round(2 * awayRate(s)));
    expect(two.full).toBe(false);
    const full = haulOf(s, NOW - 8 * H, NOW)!;
    const late = haulOf(s, NOW - 300 * H, NOW)!;
    expect(full.full).toBe(true);
    expect(late).toEqual(full);
    // İlerledikçe gölge daha çok getirir
    const strong = known({ souls: { golem: 9 }, hunt: { ...newSave().hunt, top: 6 } });
    strong.best.t = 600;
    expect(awayRate(strong)).toBeGreaterThan(awayRate(s) * 3);
  });

  it('kayda son etkinlik yazılır; ödül alınana dek aynı kalır, sonra sayaç baştan başlar', () => {
    const was = { ...save, best: { ...save.best } };
    Object.assign(save, { runs: 5, left: NOW });
    expect(parseSave(JSON.stringify(save)).left).toBe(NOW);
    touch(NOW);
    awayHaul(NOW);
    tookHaul();
    const q = awayHaul(NOW + 3 * H);
    expect(q?.hours).toBeCloseTo(3);
    expect(awayHaul(NOW + 9 * H)).toBe(q);
    tookHaul();
    expect(awayHaul(NOW + 3 * H + 60_000)).toBeNull();
    // Koşarken geçen süre yokluk değildir
    touch(NOW + 5 * H);
    expect(awayHaul(NOW + 5 * H + 60_000)).toBeNull();
    Object.assign(save, was);
  });
});

describe('Arena görselleri', () => {
  const dir = 'arena/src/assets/mobs/';
  it('her düşmanın kareleri sayfaların içinde', async () => {
    const { readFileSync } = await import('node:fs');
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.json'))) {
      const t = JSON.parse(readFileSync(dir + f, 'utf8')) as {
        n: number;
        k: Record<string, Record<string, number[][][]>>;
      };
      for (let p = 0; p < t.n; p++) expect(existsSync(`${dir}${f.replace('.json', '')}${p}.webp`)).toBe(true);
      for (const anims of Object.values(t.k))
        for (const views of Object.values(anims)) {
          expect(views.length).toBe(3);
          expect(views[0].length).toBeGreaterThan(0);
          for (const c of views.flat()) {
            expect(c.length).toBe(7);
            expect(c[0]).toBeLessThan(t.n);
            expect(c[1] + c[3]).toBeLessThanOrEqual(2048);
            expect(c[2] + c[4]).toBeLessThanOrEqual(2048);
          }
        }
    }
    const all = readdirSync(dir)
      .filter((n) => n.endsWith('.json'))
      .flatMap((n) => Object.keys((JSON.parse(readFileSync(dir + n, 'utf8')) as { k: object }).k));
    // Ayna Şövalye'nin sayfası yok: gerçek zamanlı çizilir
    expect(all.sort()).toEqual(
      ENEMIES.map((e) => e.id)
        .filter((id) => id !== 'twin')
        .sort(),
    );
  });
});

describe('Arena dilleri', () => {
  it('dokuz dil aynı anahtarları taşır, yer tutucular eşleşir', () => {
    const en = dicts.en as Record<string, string>;
    for (const [lang, d] of Object.entries(dicts) as [string, Record<string, string>][]) {
      expect(Object.keys(d).sort(), lang).toEqual(Object.keys(en).sort());
      for (const [k, v] of Object.entries(d)) {
        const holes = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();
        expect(holes(v), k).toEqual(holes(en[k]));
      }
    }
  });
});

describe('Ekran ölçüsü', () => {
  it('uzun telefonu, tableti ve yatay ekranı boşluksuz doldurur', () => {
    expect(logicalSize(540, 960)).toEqual({ w: 540, h: 960, wide: false });
    expect(logicalSize(412, 915)).toEqual({ w: 540, h: 1200, wide: false });
    expect(logicalSize(1848, 2960)).toEqual({ w: 599, h: 960, wide: false });
  });

  it('yatayda ayrı sahne kullanır: yazılar 800x450 pencerede de okunur', () => {
    expect(logicalSize(1280, 720)).toEqual({ w: 960, h: 540, wide: true });
    expect(logicalSize(800, 450)).toEqual({ w: 960, h: 540, wide: true });
    expect(logicalSize(1480, 805)).toEqual({ w: 993, h: 540, wide: true });
    expect(logicalSize(1024, 768)).toEqual({ w: 960, h: 720, wide: true });
    expect(logicalSize(915, 412)).toEqual({ w: 1199, h: 540, wide: true });
  });
});

describe('Modlar', () => {
  const run = (mode: ModeId, seed: number, sec: number): { w: World; ev: number[] } => {
    const w = new World(seed, { mode });
    const bot = new Bot();
    const ev: number[] = [];
    for (let i = 0; i < sec * 60 && !w.over; i++) {
      bot.cards(w);
      bot.think(w, DT);
      // Mod kurallarına bakılır: oyuncu düşmesin
      w.p.hp = w.p.maxHp;
      w.step(DT, bot.ix, bot.iy);
      for (let k = 0; k < w.ev.count; k++) ev.push(w.ev.kind[k]);
      w.ev.clear();
    }
    return { w, ev };
  };

  it('3 Dakika süresinde biter, dağılan sürü sayıya girmez', () => {
    const { w, ev } = run('fury', 4, 200);
    expect(w.done && w.over).toBe(true);
    expect(w.t).toBeGreaterThan(FURY.sec - 0.1);
    expect(w.t).toBeLessThan(FURY.sec + 0.1);
    expect(w.enemies.count).toBe(0);
    expect(w.kills).toBeGreaterThan(300);
    expect(ev.filter((k) => k === EV.LAST)).toHaveLength(1);
    expect(ev.at(-1)).toBe(EV.TIMEUP);
    expect(w.bossKills).toBe(0);
  });

  it('Boss Yarışı: boss, mola, sıradaki boss; kral filmi başlatmaz', () => {
    const { w, ev } = run('boss', 2, 420);
    expect(w.over).toBe(false);
    expect(w.bossKills).toBeGreaterThanOrEqual(3);
    expect(w.round).toBe(w.bossKills);
    expect(ev.filter((k) => k === EV.REST)).toHaveLength(w.bossKills);
    expect(ev).not.toContain(EV.CHAMPION);
    // Boss'lar arasında en az bir mola kadar süre geçer
    expect(w.bossDown).toBeGreaterThan(DUEL.first + DUEL.rest * (w.bossKills - 1));
  });

  it('rekorlar ayrı tutulur, eski kayıt bozulmadan okunur', () => {
    const s = parseSave('{"gold":50,"best":{"t":99},"runs":4,"arena":"yok","mode":"boss"}');
    expect([s.gold, s.best.t, s.arena, s.mode, s.rec.fury]).toEqual([50, 99, '', 'boss', 0]);
    expect(arenaNow(s)).toBe('keep');
    const r = { t: 180, kills: 700, lv: 9, combo: 40, gold: 30, champion: false, bosses: 0, bossT: 0 };
    expect(settle(s, { ...r, mode: 'fury', done: true })).toBe(false);
    expect(settle(s, { ...r, kills: 800, mode: 'fury', done: true })).toBe(true);
    expect(settle(s, { ...r, bosses: 3, bossT: 150, mode: 'boss', done: false })).toBe(false);
    expect(settle(s, { ...r, bosses: 3, bossT: 120, mode: 'boss', done: false })).toBe(true);
    expect([s.rec.fury, s.rec.boss.n, s.rec.boss.t, s.best.t, s.best.kills]).toEqual([800, 3, 120, 99, 0]);
    expect(parseSave(JSON.stringify(s)).rec).toEqual(s.rec);
  });

  it('arenalar: resimleri yerinde, kilitler koşula bağlı', () => {
    const dir = 'arena/src/assets';
    const have = [...readdirSync(dir), ...readdirSync(`${dir}/arenas`)];
    for (const a of Object.values(ARENAS))
      for (const f of [a.stage, a.front, a.mini]) expect(have).toContain(`${f}.webp`);
    const s = newSave();
    expect(ARENA_IDS.map((id) => lockOf(id, s))).toEqual([null, null, 'time', 'king']);
    s.arena = 'dawn';
    expect(arenaNow(s)).toBe('keep');
    s.champ = 1;
    s.best.t = SKY_AT;
    expect(ARENA_IDS.every((id) => lockOf(id, s) === null)).toBe(true);
    expect(arenaNow(s)).toBe('dawn');
  });
});
