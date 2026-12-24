import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ARENAS, ARENA_IDS, arenaNow, lockOf, SKY_AT } from '../../arena/src/arenas';
import { AI, ARENA, CARDS, ENEMIES, ULT } from '../../arena/src/config';
import { dicts } from '../../arena/src/i18n';
import { DUEL, FURY, type ModeId } from '../../arena/src/modes';
import { newSave, parseSave, settle } from '../../arena/src/save';
import { Bot } from '../../arena/src/sim/Bot';
import { roll, take } from '../../arena/src/sim/cards';
import { spawnAt } from '../../arena/src/sim/enemies';
import { EV } from '../../arena/src/sim/events';
import { NO_FORGE } from '../../arena/src/sim/stats';
import { World } from '../../arena/src/sim/World';
import { logicalSize } from '../../arena/src/ui/view';

const DT = 1 / 60;
function play(seed: number, sec: number): World {
  const w = new World(seed, { ...NO_FORGE });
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

  it('ulti dolmadan atılmaz, dolunca çevredekileri biçer', () => {
    const w = new World(1, { ...NO_FORGE });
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
    const w = new World(1, { ...NO_FORGE });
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
    const w = new World(5, { ...NO_FORGE });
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
    expect(all.sort()).toEqual(ENEMIES.map((e) => e.id).sort());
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
    expect(logicalSize(540, 960)).toEqual({ w: 540, h: 960 });
    expect(logicalSize(412, 915)).toEqual({ w: 540, h: 1200 });
    expect(logicalSize(1848, 2960)).toEqual({ w: 599, h: 960 });
    expect(logicalSize(1280, 720)).toEqual({ w: 1707, h: 960 });
  });
});

describe('Modlar', () => {
  const run = (mode: ModeId, seed: number, sec: number): { w: World; ev: number[] } => {
    const w = new World(seed, { ...NO_FORGE }, mode);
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
