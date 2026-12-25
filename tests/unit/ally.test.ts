import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ALLIES, ALLY, ALLY_IDS, E, ENEMIES, isAlly } from '../../arena/src/config';
import { allyOf, tallyOf } from '../../arena/src/meta/goals';
import { newSave, parseSave } from '../../arena/src/save';
import { HIT, RISING, SINK, WALK } from '../../arena/src/sim/ally';
import { strike } from '../../arena/src/sim/combat';
import { spawnAt } from '../../arena/src/sim/enemies';
import { EV } from '../../arena/src/sim/events';
import { World, type Setup } from '../../arena/src/sim/World';

const DT = 1 / 60;
/** Boş saha: kendiliğinden kimse gelmez, şövalye vurmaz */
function field(set: Setup = {}): World {
  const w = new World(5, { mode: 'fury', ...set });
  w.cap = 0;
  w.nextElite = w.nextRush = w.nextGold = Infinity;
  w.pending = 0;
  return w;
}
/** `sec` saniye oynatır; olan olayları [tür, v] diye döner. */
function run(w: World, sec: number, each?: () => void): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < sec * 60; i++) {
    w.ev.clear();
    w.p.slashCd = 9;
    w.p.hp = w.p.maxHp;
    each?.();
    w.step(DT, 0, 0);
    for (let k = 0; k < w.ev.count; k++) out.push([w.ev.kind[k], w.ev.v[k]]);
  }
  return out;
}
const rises = (ev: [number, number][]): number[] =>
  ev.filter(([k, v]) => k === EV.ALLY && v < 2).map(([, v]) => v);
const slay = (w: World, id: 'golem' | 'king' | 'chainbreaker' | 'twin', x = 200, y = 0): void => {
  const b = spawnAt(w, E[id], x, y, false, 1)!;
  w.boss = b;
  strike(w, b, 1e12, 1, 0, 0);
};

describe('Gölge yoldaş', () => {
  it('yanında gölge yoksa ilk devrilen boss’unki cesedinden kalkar', () => {
    const w = field();
    expect(w.ally.id).toBeNull();
    slay(w, 'golem', 220, -40);
    expect(w.ally.id).toBe('golem');
    expect([w.ally.x, w.ally.y]).toEqual([220, -40]);
    expect(rises(run(w, ALLY.wake - 0.1))).toEqual([]);
    expect(rises(run(w, 0.3))).toEqual([1]);
    expect(w.ally.act).toBe(RISING);
    run(w, ALLY.rise);
    expect(w.ally.act).toBe(WALK);
    // Sonraki boss yerini almaz
    slay(w, 'king');
    run(w, 3);
    expect(w.ally.id).toBe('golem');
  });

  it('Ayna Şövalye’nin gölgesi olmaz', () => {
    const w = field();
    slay(w, 'twin');
    expect(w.ally.id).toBeNull();
    expect(isAlly('twin')).toBe(false);
  });

  it('seçilen gölge koşu başında şövalyenin yanında yükselir, resmi inene dek bekler', () => {
    let ready = false;
    const w = field({ ally: { id: 'king', lv: 2 }, allyReady: () => ready });
    expect(rises(run(w, 4))).toEqual([]);
    ready = true;
    expect(rises(run(w, 0.4))).toEqual([0]);
    expect(Math.hypot(w.ally.x - w.p.x, w.ally.y - w.p.y)).toBeLessThan(140);
    // Aynı boss yeniden devrilince seviyesi artar
    slay(w, 'king');
    expect(w.ally.lv).toBe(2);
    slay(w, 'king');
    slay(w, 'king');
    expect(w.ally.lv).toBe(2);
    for (let i = 0; i < 3; i++) slay(w, 'king');
    expect(w.ally.lv).toBe(3);
  });

  it('şövalyeyi izler; çok uzakta kalırsa batıp yanından çıkar', () => {
    const w = field({ ally: { id: 'chainbreaker', lv: 1 } });
    run(w, 3);
    w.p.x += 300;
    run(w, 2.5);
    expect(Math.hypot(w.ally.x - w.p.x, w.ally.y - w.p.y)).toBeLessThan(130);
    w.p.x -= ALLY.leash + 150;
    run(w, 0.1);
    expect(w.ally.act).toBe(SINK);
    run(w, ALLY.sink + 0.3);
    expect(Math.hypot(w.ally.x - w.p.x, w.ally.y - w.p.y)).toBeLessThan(130);
  });

  it.each(ALLY_IDS)('%s kendi başına dövüşür, biçtikleri sayılır', (id) => {
    const w = field({ ally: { id, lv: 1 } });
    run(w, 2.5);
    for (let i = 0; i < 12; i++) spawnAt(w, E.imp, w.p.x + 150 + (i % 4) * 22, w.p.y - 40 + i * 9);
    const n = w.enemies.count;
    let struck = false;
    run(w, 7, () => (struck ||= w.ally.act === HIT));
    expect(struck).toBe(true);
    expect(w.enemies.count).toBeLessThan(n);
    expect(w.ally.kills).toBeGreaterThan(0);
    expect(tallyOf(w).mate).toBe(w.ally.kills);
    expect(w.kills).toBeGreaterThanOrEqual(w.ally.kills);
  });

  it('seviye arttıkça sertleşir; örücü sersemletir', () => {
    for (const id of ALLY_IDS) {
      const { dmg } = ALLIES[id];
      expect(dmg[0]).toBeLessThan(dmg[1]);
      expect(dmg[1]).toBeLessThan(dmg[2]);
    }
    const w = field({ ally: { id: 'brood', lv: 1 } });
    run(w, 2.5);
    const e = spawnAt(w, E.imp, w.p.x + 220, w.p.y)!;
    e.hp = e.maxHp = 1e9;
    let still = 0;
    let was = e.x;
    run(w, 4, () => {
      if (e.x === was) still++;
      was = e.x;
    });
    expect(still).toBeGreaterThan(20);
  });

  it('Açık Dünya’da uyuyan sürüye saldırmaz, diyar değişince gelir', () => {
    const w = new World(3, { mode: 'hunt', ally: { id: 'witch', lv: 3 } });
    run(w, 3);
    const e = spawnAt(w, E.imp, w.p.x + 200, w.p.y, false, 1, 1)!;
    e.awake = false;
    run(w, 2);
    expect(e.awake).toBe(false);
    w.travel(1);
    expect(w.ally.act).toBe(RISING);
    run(w, 2.5);
    expect(w.ally.act).toBe(WALK);
  });

  it('kayıt: seçilen, yoksa ruhu en güçlü olan; istenmezse hiçbiri', () => {
    const s = newSave();
    expect(allyOf(s)).toBeNull();
    s.souls = { golem: 1, witch: 3, twin: 6 };
    expect(allyOf(s)).toEqual({ id: 'witch', lv: 2 });
    s.ally = 'golem';
    expect(allyOf(s)).toEqual({ id: 'golem', lv: 1 });
    s.ally = 'off';
    expect(allyOf(s)).toBeNull();
    expect(parseSave(JSON.stringify({ ...s, ally: 'king' })).ally).toBe('king');
    expect(parseSave(JSON.stringify({ ...s, ally: 'twin' })).ally).toBe('');
    expect(parseSave(JSON.stringify({ ...s, ally: 7 })).ally).toBe('');
  });

  it('her gölgenin sayfası, kareleri ve büyük resmi var', () => {
    const dir = 'arena/src/assets/allies';
    for (const id of ALLY_IDS) {
      const t = JSON.parse(readFileSync(`${dir}/${id}.json`, 'utf8')) as {
        n: number;
        k: Record<string, Record<string, number[][][]>>;
      };
      for (let p = 0; p < t.n; p++) expect(existsSync(`${dir}/${id}${p}.webp`)).toBe(true);
      expect(existsSync(`${dir}/big_${id}.webp`)).toBe(true);
      const k = t.k[id];
      expect(Object.keys(k).length).toBe(3);
      for (const views of Object.values(k)) for (const v of views) expect(v.length).toBeGreaterThan(2);
    }
    expect(readdirSync(dir).filter((f) => f.endsWith('.json')).length).toBe(ALLY_IDS.length);
    for (const id of ALLY_IDS) expect(ENEMIES[E[id]].ai).toBe('boss');
  });
});
