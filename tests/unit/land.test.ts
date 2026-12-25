import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { E, ENEMIES, type EnemyId } from '../../arena/src/config';
import {
  baseLevel,
  BIOMES,
  biomeOf,
  CHAIN,
  DAY,
  ESS,
  essNeed,
  FEED,
  fellGuards,
  foeHp,
  guardLevel,
  guardOf,
  HAPPEN,
  HUNT,
  newHunt,
  packsOf,
  PROPS,
} from '../../arena/src/lands';
import { since, tallyOf } from '../../arena/src/meta/goals';
import { newSave, parseSave } from '../../arena/src/save';
import { Bot } from '../../arena/src/sim/Bot';
import { strike } from '../../arena/src/sim/combat';
import { spawnAt } from '../../arena/src/sim/enemies';
import type { Enemy } from '../../arena/src/sim/entities';
import { EV } from '../../arena/src/sim/events';
import { begin, finish, nightAt, nightGain, type HappenId } from '../../arena/src/sim/happen';
import { Land } from '../../arena/src/sim/land';
import { World, type Setup } from '../../arena/src/sim/World';

const DT = 1 / 60;
const hunt = (seed = 1, set: Setup = {}): World => new World(seed, { mode: 'hunt', ...set });
const all = (w: World): Enemy[] => w.enemies.items.slice(0, w.enemies.count);
/** `sec` saniye yürütür; olayları döner. */
function run(w: World, sec: number, ix = 0, iy = 0, god = true): number[] {
  const ev: number[] = [];
  for (let i = 0; i < sec * 60 && !w.over; i++) {
    if (god) w.p.hp = w.p.maxHp;
    w.pending = 0;
    w.step(DT, ix, iy);
    for (let k = 0; k < w.ev.count; k++) ev.push(w.ev.kind[k]);
    w.ev.clear();
  }
  return ev;
}
/** Yeri değiştirip çevreyi kurar. */
function go(w: World, x: number, y: number): void {
  w.p.x = x;
  w.p.y = y;
  w.land!.scan(w);
}
/** Mührün bütün korumalarını biçer. */
function crack(w: World, i: number): number[] {
  const s = w.land!.seals[i];
  go(w, s.x, s.y + 20);
  const ev: number[] = [];
  for (let k = 0; k < 40 && !s.done; k++) {
    for (const e of all(w)) if (e.pack?.seal === i) strike(w, e, 1e12, 1, 0, 0);
    ev.push(...run(w, 0.1));
  }
  return ev;
}

describe('Açık Dünya: harita', () => {
  it('aynı diyar her zaman aynı haritadır; diyarlar birbirine benzemez', () => {
    const [a, b, c] = [new Land(1, false), new Land(1, false), new Land(5, false)];
    const shape = (l: Land): unknown => {
      const k = l.chunk(2, -1);
      return [l.seals, l.lair, k.things.map((t) => [t.id, t.x, t.y]), k.packs.map((q) => q.all)];
    };
    expect(shape(a)).toEqual(shape(b));
    expect(shape(a)).not.toEqual(shape(c));
    expect(c.biome.id).toBe('garden');
  });

  it('mühürler ve in yerinde, kamp boş, yolun üstünde engel yok', () => {
    for (let tier = 1; tier <= 9; tier++) {
      const l = new Land(tier, false);
      expect(l.seals).toHaveLength(3);
      expect(Math.hypot(l.lair.x, l.lair.y / 0.86)).toBeCloseTo(HUNT.lair, 0);
      const solids = [];
      for (let x = -8; x <= 7; x++) for (let y = -8; y <= 7; y++) solids.push(...l.chunk(x, y).solids);
      expect(solids.length).toBeGreaterThan(300);
      const own = new Set(['camp1', 'tent1', 'gate1']);
      for (const t of solids) if (!own.has(t.id)) expect(Math.hypot(t.x, t.y)).toBeGreaterThan(300);
      for (const s of l.road)
        for (const t of solids)
          if (Math.hypot(t.x - s.x, t.y - s.y) < t.r + 16) expect.fail(`${tier}: yolda ${t.id}`);
    }
  });

  it('uzaklaştıkça canavarlar güçlenir; her diyar bir öncekinin bittiği yerden başlar', () => {
    const l = new Land(3, false);
    expect(l.levelAt(0, 0)).toBe(baseLevel(3));
    expect(l.levelAt(HUNT.perLevel * 4 + 1, 0)).toBe(baseLevel(3) + 4);
    expect(baseLevel(4)).toBe(guardLevel(3) + 1);
    expect(foeHp(12)).toBeGreaterThan(foeHp(11) * HUNT.hp * 0.99);
  });

  it('listeler tutarlı: her canavarın özü, her eşyanın resmi ve ölçüsü var', () => {
    const dir = 'arena/src/assets/lands/';
    const { sheets } = JSON.parse(readFileSync(`${dir}props.json`, 'utf8')) as {
      sheets: Record<string, Record<string, number[]>>;
    };
    expect(Object.keys(FEED).sort()).toEqual(ENEMIES.map((e) => e.id).sort());
    for (const [id, b] of Object.entries(BIOMES)) {
      for (const f of [`${id}_land`, `${id}_floor`, `hunt_${id}`])
        expect(existsSync(`${dir}${f}.webp`), f).toBe(true);
      const names = [...b.corners.flatMap((c) => c.items.map((q) => q[0])), ...b.bits, ...b.marks];
      for (const n of names) {
        expect(sheets[id][n], `${id} ${n}`).toBeDefined();
        expect(PROPS[n]).toBeDefined();
      }
      expect(sheets[id].path1 && sheets[id].path2).toBeDefined();
      for (const q of [...b.packs, ...b.late]) for (const k in q) expect(E[k as EnemyId]).toBeDefined();
    }
    for (const n of ['camp1', 'gate1', 'chest1', 'chest1_x', 'spring1', 'altar1', 'altar1_x', 'tent1'])
      expect(sheets.common[n]).toBeDefined();
    expect(packsOf(5).length).toBeGreaterThan(packsOf(1).length);
    expect(new Set([1, 2, 3, 4].map(biomeOf)).size).toBe(4);
    expect(new Set(Array.from({ length: 8 }, (_, i) => guardOf(i + 1))).size).toBe(8);
  });
});

describe('Açık Dünya: av', () => {
  it('sürü uyur, yaklaşınca birlikte uyanır, kampa giremez', () => {
    const w = hunt();
    run(w, 1);
    expect(w.enemies.count).toBeGreaterThan(10);
    expect(all(w).some((e) => e.awake)).toBe(false);
    const e = all(w)[0];
    const mates = all(w).filter((o) => o.pack === e.pack);
    w.p.x = e.x + 200;
    w.p.y = e.y;
    expect(run(w, 0.3)).toContain(EV.ALERT);
    expect(mates.filter((o) => o.active && o.awake).length).toBeGreaterThan(mates.length * 0.6);
    // Şövalye kampa sığınır: peşinden gelenler ateşin çevresinde kalır, vuramaz
    w.p.x = 0;
    w.p.y = 60;
    w.p.hp = 30;
    run(w, 4, 0, 0, false);
    for (const o of all(w)) expect(Math.hypot(o.x, o.y)).toBeGreaterThan(HUNT.camp);
    expect(w.p.hp).toBeGreaterThan(60);
  });

  it('avın özü gücü kalıcı artırır; güç canı ve hasarı büyütür', () => {
    const w = hunt();
    const [dmg, hp] = [w.st.dmg, w.p.maxHp];
    w.feed(ESS.indexOf('might'), essNeed(0) + essNeed(1) + 1);
    w.feed(ESS.indexOf('vigor'), essNeed(0));
    expect(w.hunt!.sl.slice(0, 2)).toEqual([2, 1]);
    expect(w.st.dmg).toBeCloseTo(dmg * HUNT.might ** 2, 5);
    expect(w.p.maxHp).toBeGreaterThan(hp);
    expect(w.p.hp).toBe(w.p.maxHp);
    // Kesilen canavarın özü yerden şövalyeye akar
    go(w, 900, 0);
    w.enemies.releaseAll();
    const e = spawnAt(w, E.brute, w.p.x + 60, w.p.y, false, 1, 1)!;
    strike(w, e, 1e9, 1, 0, 0);
    expect(run(w, 1.5)).toContain(EV.ESS);
    expect(w.hunt!.ess[ESS.indexOf('vigor')]).toBeGreaterThan(0);
  });

  it('zincir küçük avı çeker ve yutar (öz üç kat); ağır ava şövalye uçar', () => {
    const w = hunt();
    go(w, 900, 0);
    const clear = (): void => {
      w.enemies.releaseAll();
      w.gems.releaseAll();
      w.chain.cd = 0;
    };
    run(w, 0.2);
    clear();
    const far = spawnAt(w, E.imp, w.p.x + 300, w.p.y, false, 1, 1)!;
    const v = w.hunt!.ess[0];
    w.p.slashCd = 9;
    expect(w.throwChain(1, 0)).toBe(true);
    expect(w.throwChain(1, 0)).toBe(false);
    const ev = run(w, 0.7);
    expect(ev).toEqual(expect.arrayContaining([EV.HOOK, EV.EAT, EV.KILL]));
    expect(far.active && far.x > w.p.x + 200).toBe(false);
    expect(w.tally.eaten).toBe(1);
    run(w, 1.4);
    expect(w.hunt!.ess[0] - v).toBeGreaterThanOrEqual(CHAIN.ess * 0.99);

    clear();
    const heavy = spawnAt(w, E.brute, w.p.x + 320, w.p.y, false, 1, 9)!;
    const x = w.p.x;
    w.p.slashCd = 9;
    w.throwChain(1, 0);
    run(w, 0.6);
    expect(w.p.x - x).toBeGreaterThan(150);
    expect(heavy.hp).toBeLessThan(heavy.maxHp);
  });

  it('üç mühür kırılınca bekçi uyanır; devrilince yeni diyar ve ruhu kalıcı olur', () => {
    const w = hunt();
    const l = w.land!;
    go(w, l.lair.x, l.lair.y + 200);
    run(w, 0.5);
    expect(w.boss).toBeNull();
    for (let i = 0; i < 3; i++) expect(crack(w, i)).toContain(EV.SEAL);
    expect([l.lair.state, l.goal.kind]).toEqual(['ready', 'lair']);
    go(w, l.lair.x, l.lair.y + 300);
    expect(run(w, 0.3)).toContain(EV.BOSS);
    expect(w.boss!.type).toBe(E[guardOf(1)]);
    // Dövüş bitmeden çemberden çıkılmaz
    run(w, 5, 0, 1);
    expect(Math.hypot(w.p.x - l.lair.x, w.p.y - l.lair.y)).toBeLessThan(HUNT.ringR + 1);
    strike(w, w.boss!, 1e12, 1, 0, 0);
    expect([l.lair.state, w.hunt!.top, w.hunt!.at]).toEqual(['open', 2, 1]);
    expect(w.souls[E[guardOf(1)]]).toBe(1);
    const kept = w.record();
    expect(kept.seals).toEqual([false, false, false]);
    w.travel(2);
    expect([w.land!.tier, w.land!.base, w.p.x]).toEqual([2, baseLevel(2), 0]);
    // Yeni oturum: ruh ve diyar yerinde
    const again = hunt(9, { hunt: w.record() });
    expect([again.land!.tier, again.souls[E[guardOf(1)]]]).toEqual([2, 1]);
    expect(fellGuards(10)[guardOf(1)]).toBe(2);
  });

  it('düşen kampta kalkar: seviye, güç, kart ve kırılan mühür kalır', () => {
    const w = hunt();
    crack(w, 0);
    w.feed(0, 200);
    w.picks[0] = 2;
    const [lv, sl] = [w.p.lv, [...w.hunt!.sl]];
    w.p.revives = 0;
    w.p.hp = -1;
    w.step(DT, 0, 0);
    expect(w.over).toBe(true);
    w.home();
    expect([w.over, w.p.x, w.p.hp === w.p.maxHp]).toEqual([false, 0, true]);
    expect([w.p.lv, w.hunt!.sl, w.picks[0]]).toEqual([lv, sl, 2]);
    expect(w.land!.seals[0].done).toBe(true);
    run(w, 1);
  });

  it('altınla güç alınır; süren avın sayıları kayda iki kez işlenmez', () => {
    const w = hunt();
    const d = w.st.dmg;
    w.raise(0);
    expect(w.st.dmg).toBeGreaterThan(d);
    w.kills = 30;
    w.byType[E.golem] = 1;
    const a = tallyOf(w);
    expect(a.lv).toBe(0);
    w.kills = 45;
    w.byType[E.golem] = 2;
    const b = since(tallyOf(w), a);
    expect([b.kills, b.fell]).toEqual([15, ['golem']]);
    expect(since(a, null)).toBe(a);
  });

  it('kayıt: av olduğu gibi okunur, bozuk alan düşürmez', () => {
    const s = newSave();
    s.hunt = {
      ...newHunt(),
      lv: 14,
      xp: 88,
      cards: { edge: 3, storm: 1 },
      sl: [4, 1, 0, 2, 3, 0],
      top: 4,
      at: 2,
      t: 900,
    };
    s.hunt.ess = [1.5, 0, 0, 0, 0, 7];
    s.hunt.seals = [true, false, true];
    expect(parseSave(JSON.stringify(s)).hunt).toEqual(s.hunt);
    const bad = parseSave(
      '{"runs":1,"hunt":{"lv":-4,"cards":{"edge":99,"yok":2},"sl":"x","top":3,"at":8,"seals":[1,true]}}',
    );
    expect(bad.hunt).toMatchObject({
      lv: 1,
      cards: { edge: 5 },
      sl: [0, 0, 0, 0, 0, 0],
      top: 3,
      at: 3,
      seals: [false, true, false],
    });
  });

  it('bot ilk diyarı bitirir, her şey sayı kalır', () => {
    const w = hunt(4);
    const b = new Bot();
    let done = 0;
    for (let i = 0; i < 60 * 60 * 25 && !done; i++) {
      b.cards(w, true);
      b.think(w, DT);
      if (b.dash) w.dash(b.ix, b.iy);
      if (b.ult) w.castUlt();
      if (b.chain) w.throwChain(b.ix, b.iy);
      w.step(DT, b.ix, b.iy);
      for (let k = 0; k < w.ev.count; k++) if (w.ev.kind[k] === EV.LAND) done = w.t;
      w.ev.clear();
      if (w.over) w.home();
    }
    expect(done).toBeGreaterThan(120);
    expect(w.hunt!.top).toBe(2);
    for (const v of [w.p.x, w.p.y, w.p.hp, w.st.dps, w.gold, ...w.hunt!.sl])
      expect(Number.isFinite(v)).toBe(true);
  }, 60_000);
});

describe('Açık Dünya: olaylar ve gece', () => {
  /** Kampın dışında, sürüsüz; verilen olay başlatılmış */
  const stage = (kind: HappenId, seed = 3): World => {
    const w = hunt(seed);
    go(w, 900, 900);
    for (let i = 0; i < 40 && !w.land!.happen; i++) begin(w, w.land!, kind);
    expect(w.land!.happen?.kind).toBe(kind);
    w.ev.clear();
    return w;
  };

  it('gündüz, akşam, gece ve şafak döner; gece öz artar', () => {
    expect(nightAt(0)).toBe(0);
    expect(nightAt(DAY.len - DAY.night / 2 - DAY.dusk)).toBe(1);
    expect(nightAt(DAY.len)).toBe(0);
    for (let t = 0; t < DAY.len; t += 3) {
      expect(nightAt(t)).toBeGreaterThanOrEqual(0);
      expect(nightAt(t)).toBeLessThanOrEqual(1);
    }
    const w = hunt(2);
    w.hunt!.t = DAY.len - DAY.night - DAY.dusk * 2 - 0.5;
    expect(run(w, 14)).toContain(EV.DUSK);
    expect(nightGain(w.land!)).toBeCloseTo(DAY.gain);
  });

  it('göktaşı düşer, başına canavarlar üşüşür; alınca öz ve altın saçar', () => {
    const w = stage('star');
    const h = w.land!.happen!;
    const n = w.enemies.count;
    run(w, HAPPEN.star.fall + 0.2);
    expect(h.on).toBe(true);
    expect(w.enemies.count).toBeGreaterThan(n);
    w.p.x = h.x + 10;
    w.p.y = h.y;
    const ev = run(w, 0.1);
    expect(ev).toContain(EV.WON);
    expect(w.land!.happen).toBeNull();
    expect(w.tally.happens).toBe(1);
    expect(w.gems.count).toBeGreaterThan(20);
  });

  it('ödüllü av sandıktan iyi eşya bırakır; süresi dolunca kaçar, uzaktayken yitmez', () => {
    const w = stage('prey');
    const e = w.land!.happen!.foe!;
    expect(e.elite).toBe(true);
    go(w, e.x + 1700, e.y);
    expect(e.active).toBe(true);
    const lost = w.finds.length;
    strike(w, e, 1e12, 1, 0, 0);
    expect(run(w, 0.05)).toContain(EV.WON);
    expect(w.finds.length).toBe(lost + 1);

    const q = stage('prey', 9);
    const f = q.land!.happen!.foe!;
    q.land!.happen!.t = 0.05;
    expect(run(q, 0.2)).toContain(EV.MISSED);
    expect(f.active && f.elite && q.land!.happen !== null).toBe(false);
  });

  it('lanetli sandık: dayanana açılır, kaçana kapanır', () => {
    const w = stage('curse');
    const h = w.land!.happen!;
    const box = h.box!;
    w.p.x = h.x + 40;
    w.p.y = h.y;
    expect(run(w, 0.1)).toContain(EV.CURSED);
    const foes = w.enemies.count;
    run(w, 4);
    expect(w.enemies.count).toBeGreaterThan(foes);
    const found = w.finds.length;
    const ev = run(w, HAPPEN.curse.hold);
    expect(ev).toContain(EV.WON);
    expect(box.id).toBe('chest1_x');
    expect(w.finds.length).toBeGreaterThan(found);

    const q = stage('curse', 8);
    const c = q.land!.happen!;
    q.p.x = c.x + 40;
    q.p.y = c.y;
    run(q, 0.1);
    q.p.x = c.x + HAPPEN.curse.r + 60;
    expect(run(q, 0.1)).toContain(EV.MISSED);
    expect(q.land!.chunk(Math.floor(c.x / HUNT.chunk), Math.floor(c.y / HUNT.chunk)).things).not.toContain(
      c.box,
    );
  });

  it('kampta olay başlamaz; dışarıda kendiliğinden başlar ve türü değişir', () => {
    const w = hunt(4);
    run(w, 60);
    expect(w.land!.happen).toBeNull();
    const kinds: string[] = [];
    go(w, 800, -800);
    for (let i = 0; i < 6; i++) {
      w.land!.happenT = 0;
      for (let k = 0; k < 30 && !w.land!.happen; k++) run(w, 1);
      kinds.push(w.land!.happen!.kind);
      finish(w, w.land!, false);
    }
    for (let i = 1; i < kinds.length; i++) expect(kinds[i]).not.toBe(kinds[i - 1]);
  });
});
