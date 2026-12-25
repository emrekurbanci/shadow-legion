import { describe, expect, it } from 'vitest';
import { E, ULT, ULT_ARM } from '../../arena/src/config';
import {
  AFFIXES,
  arm,
  BAG_MAX,
  bladeBit,
  bonusOf,
  chestCost,
  EXTRA,
  FORM_IDS,
  FORMS,
  fuse,
  fuseAll,
  GEAR,
  GEARED,
  mainOf,
  makeItem,
  mates,
  newBag,
  nextFuse,
  openChest,
  parseBag,
  pickGear,
  powerOf,
  RARE,
  rollRarity,
  scoreOf,
  slotCost,
  SLOTS,
  slotOf,
  stash,
  strip,
  SURE,
  TOP,
  wear,
  type Bag,
  type GearId,
  type Item,
} from '../../arena/src/gear';
import { dicts } from '../../arena/src/i18n';
import { newSave, parseSave } from '../../arena/src/save';
import { hurt, strike } from '../../arena/src/sim/combat';
import { spawnAt } from '../../arena/src/sim/enemies';
import { EV } from '../../arena/src/sim/events';
import { World, type Setup } from '../../arena/src/sim/World';
import { dye, getSuit, owned, SUIT_IDS, SUITS, suitNews } from '../../arena/src/suits';
import { Rng } from '../../src/systems/Rng';

const DT = 1 / 60;
const it0 = (id: GearId, r = 0): Item => ({ id, r, a: [] });
/** Sürüsüz arena; verilen eşyalar kuşanılmış */
function field(worn: Item[], set: Setup = {}): World {
  const w = new World(3, {
    ...set,
    gear: { worn: SLOTS.map((_, s) => worn.find((q) => slotOf(q) === s) ?? null), lv: [0, 0, 0, 0] },
  });
  w.nextBoss = w.nextElite = w.nextRush = w.nextGold = Infinity;
  w.spawnAcc = -1e9;
  w.woken = true;
  return w;
}
const run = (w: World, sec: number, ix = 0, iy = 0): void => {
  for (let i = 0; i < sec * 60; i++) w.step(DT, ix, iy);
};
const seen = (w: World, kind: number): boolean => {
  for (let i = 0; i < w.ev.count; i++) if (w.ev.kind[i] === kind) return true;
  return false;
};

describe('Eşyalar: kurallar', () => {
  it('altı silah, öteki yuvalarda üçer eşya; ek özellikler nadirlik kadar ve birbirinden farklı', () => {
    expect(SLOTS.map((_, s) => GEAR.filter((g) => g.slot === s).length)).toEqual([6, 3, 3, 3]);
    const rng = new Rng(1);
    for (let i = 0; i < 300; i++) {
      const it = makeItem(rng, i % (TOP + 1));
      expect(it.a).toHaveLength(EXTRA[it.r]);
      expect(new Set(it.a).size).toBe(it.a.length);
    }
    for (const g of GEAR) expect(g.v).toHaveLength(RARE.length);
  });

  it('kadim yerden düşmez; şans iyi olanların payını büyütür', () => {
    const rng = new Rng(2);
    const count = (luck: number): number[] => {
      const n = [0, 0, 0, 0, 0, 0];
      for (let i = 0; i < 6000; i++) n[rollRarity(rng, 'boss', luck)]++;
      return n;
    };
    const [a, b] = [count(0), count(10)];
    expect(a[TOP] + b[TOP]).toBe(0);
    expect(a[2]).toBeGreaterThan(a[4]);
    expect(b[3] + b[4]).toBeGreaterThan((a[3] + a[4]) * 1.5);
  });

  it('yuvalar eşit paylı düşer; ele geçmemiş silahlar daha sık gelir', () => {
    const rng = new Rng(6);
    const n = [0, 0, 0, 0];
    for (let i = 0; i < 8000; i++) n[slotOf(it0(pickGear(rng)))]++;
    for (const x of n) expect(Math.abs(x / 2000 - 1)).toBeLessThan(0.08);
    const known = bladeBit('moon') | bladeBit('fang') | bladeBit('storm');
    let [fresh, old] = [0, 0];
    for (let i = 0; i < 8000; i++) {
      const bit = bladeBit(pickGear(rng, known));
      if (bit & known) old++;
      else if (bit) fresh++;
    }
    expect(fresh).toBeGreaterThan(old * 2.5);
  });

  it('bulunan silahlar akılda kalır; eski kayıtta eldekilerden çıkarılır', () => {
    const b = newBag();
    stash(b, it0('reap'));
    stash(b, it0('thorn'));
    expect(b.seen).toBe(bladeBit('reap'));
    b.list = [];
    b.worn = [null, null, null, null];
    expect(parseBag(JSON.parse(JSON.stringify(b))).seen).toBe(bladeBit('reap'));
    expect(parseBag({ list: [it0('maul')], worn: [it0('petal')] }).seen).toBe(
      bladeBit('maul') | bladeBit('petal'),
    );
  });

  it('silah seçimi: yenisi ele alınır, eskisi çantada kalır, kayda geçer', () => {
    const b = newBag();
    arm(b, it0('reap', 1));
    expect(b).toMatchObject({ armed: true, list: [], got: 1 });
    expect(b.worn[0]!.id).toBe('reap');
    const c = newBag();
    stash(c, it0('moon', 2));
    while (c.list.length < BAG_MAX) stash(c, it0('storm'));
    arm(c, it0('maul', 2));
    const back = parseBag(JSON.parse(JSON.stringify(c)));
    expect(back.armed).toBe(true);
    expect(back.worn[0]!.id).toBe('maul');
    // Dolu çantada da eşya yitmez
    expect(back.list).toHaveLength(BAG_MAX + 1);
    expect(back.list[0].id).toBe('moon');
  });

  it('boş yuvaya kendiliğinden kuşanılır; dolu çantada altına döner', () => {
    const b = newBag();
    expect(stash(b, it0('moon'))).toBe('worn');
    expect(stash(b, it0('fang', 3))).toBe('bag');
    expect(b.list[0].n).toBe(true);
    while (b.list.length < BAG_MAX) stash(b, it0('storm'));
    expect(stash(b, it0('storm'))).toBe('sold');
    expect(b.list).toHaveLength(BAG_MAX);
    wear(b, b.list[0]);
    expect(b.worn[0]).toMatchObject({ id: 'fang', r: 3 });
    expect(b.worn[0]!.n).toBeUndefined();
    expect(b.list).toHaveLength(BAG_MAX);
    strip(b, 0);
    expect(b.worn[0]).toBeNull();
  });

  it('üç eşya bir üstünü yapar: aynı yuva ve nadirlik, eski özellikler kalır', () => {
    const rng = new Rng(4);
    const b = newBag();
    const main = makeItem(rng, 2, 'thorn');
    const old = [...main.a];
    b.list = [main, it0('bastion', 2), it0('moon', 2), it0('spirit', 1)];
    expect(fuse(b, main, rng)).toBe(false);
    b.list.push(it0('spirit', 2));
    expect(mates(b, main)).toHaveLength(2);
    expect(fuse(b, main, rng)).toBe(true);
    expect(main.r).toBe(3);
    expect(main.a.slice(0, old.length)).toEqual(old);
    expect(main.a).toHaveLength(EXTRA[3]);
    expect(b.list.map((q) => q.id).sort()).toEqual(['moon', 'spirit', 'thorn']);
    const top = it0('eye', TOP);
    b.list = [top, it0('eye', TOP), it0('eye', TOP)];
    expect(fuse(b, top, rng)).toBe(false);
  });

  it('hepsini birleştir: kuşanılan harcanmaz, yükselir; geriye üçlü kalmaz, değer yitmez', () => {
    const rng = new Rng(5);
    const worth = (b: Bag): number =>
      [...b.list, ...b.worn].reduce((a, q) => a + (q ? Math.pow(3, q.r) : 0), 0);
    for (let k = 0; k < 40; k++) {
      const b = newBag();
      for (let i = 0; i < 40; i++) stash(b, makeItem(rng, rollRarity(rng, 'foe')));
      const [was, held] = [worth(b), [...b.worn]];
      const out = fuseAll(b, rng);
      expect(worth(b)).toBe(was);
      expect(b.worn).toEqual(held);
      expect(nextFuse(b)).toBeNull();
      expect(out.length).toBeGreaterThan(0);
      for (const q of out) expect(b.list.includes(q) || b.worn.includes(q)).toBe(true);
    }
  });

  it('sandık: onuncusu en az destansı; bedeli gün içinde artar', () => {
    const rng = new Rng(6);
    const b = newBag();
    let dry = 0;
    for (let i = 0; i < 400; i++) {
      dry = openChest(b, rng).r >= 3 ? 0 : dry + 1;
      expect(dry).toBeLessThan(SURE);
    }
    expect(openChest(b, rng, 3).r).toBeGreaterThanOrEqual(3);
    expect(chestCost(3)).toBeGreaterThan(chestCost(0));
    expect(slotCost(10)).toBeGreaterThan(slotCost(9));
  });

  it('etki toplamı: ana değer, eşyanın gücü ve ekler; yuva seviyesi ana değeri büyütür', () => {
    const it: Item = { id: 'moon', r: 3, a: ['crit', 'regen'] };
    const b = bonusOf([it, null, it0('shade', 1), null], [0, 9, 0, 0]);
    expect(b.dmg).toBeCloseTo(0.23);
    expect(b.moon).toBeCloseTo(1.5);
    expect(b.crit).toBeCloseTo(0.03);
    expect(b.regen).toBeCloseTo(0.4);
    expect(b.shade).toBeCloseTo(0.05);
    expect(b.hp).toBe(0);
    expect(mainOf(it, 25)).toBe(46);
    expect(scoreOf(it, 5)).toBeGreaterThan(scoreOf(it));
    expect(scoreOf(it0('moon', 4))).toBeGreaterThan(scoreOf(it));
  });

  it('kayıt: gidip gelir, bozuk eşya atılır, yanlış yuvadaki sökülür', () => {
    const s = newSave();
    s.gear.list = [{ id: 'eye', r: 2, a: ['gold'], n: true }];
    s.gear.worn[1] = it0('thorn', 4);
    s.gear.lv = [3, 0, 0, 1];
    const back = parseSave(JSON.stringify(s));
    expect(back.gear).toEqual(s.gear);
    const bad = parseBag({
      list: [null, 7, { id: 'yok', r: 1 }, { id: 'coin', r: 99, a: ['gold', 'gold', 'x'] }],
      worn: [it0('eye', 1), { id: 'thorn', r: -4 }],
      lv: ['a', -3, 1e9],
      since: NaN,
    });
    expect(bad.list).toEqual([{ id: 'coin', r: TOP, a: ['gold'] }]);
    expect(bad.worn).toEqual([null, it0('thorn', 0), null, null]);
    expect(bad.lv.every((n) => n >= 0 && n <= 25)).toBe(true);
    expect(parseBag(undefined)).toEqual(newBag());
    expect(parseSave('{"gold":5}').gear).toEqual(newBag());
  });

  it('her eşyanın, nadirliğin ve yuvanın adı var', () => {
    for (const g of GEAR) {
      expect(dicts.tr).toHaveProperty([`gear.${g.id}`]);
      expect(dicts.tr[`gear.${g.id}.d` as keyof typeof dicts.tr]).toContain('{v}');
    }
    for (const r of RARE) expect(dicts.tr).toHaveProperty([`rare.${r.id}`]);
    for (const s of SLOTS) expect(dicts.tr).toHaveProperty([`slot.${s}`]);
    expect(AFFIXES.length).toBeGreaterThanOrEqual(12);
  });
});

describe('Eşyalar: sahada', () => {
  it('eşyasız şövalye eskisi gibi; kuşanınca hasar, can ve hız artar', () => {
    const a = new World(1);
    const b = field([it0('fang', 3), it0('thorn', 3), it0('hunter', 3), it0('tear', 3)]);
    expect(a.st.dmg).toBe(1);
    expect(a.p.maxHp).toBe(100);
    expect(b.st.dmg).toBeCloseTo(1.23);
    expect(b.p.maxHp).toBe(142);
    expect(b.st.spd / a.st.spd).toBeCloseTo(1.06);
    expect(b.st.ultDmg).toBeGreaterThan(a.st.ultDmg);
    expect(b.xpMul / a.xpMul).toBeCloseTo(1.15);
  });

  it('düşen eşya alınır, boş yuvaya takılır ve hemen işler', () => {
    const w = field([]);
    w.loose(w.p.x + 200, w.p.y, 'foe');
    expect(w.finds).toHaveLength(1);
    expect(w.loot).toHaveLength(0);
    run(w, 3, 1, 0);
    expect(w.loot).toEqual(w.finds);
    const it = w.finds[0];
    expect(w.worn[slotOf(it)]).toEqual(it);
    expect(w.st.g[it.id]).toBeGreaterThan(0);
  });

  it('ilk eşyası olmayana ilk şampiyon kesin bırakır; süreyi dolduran da bir eşya alır', () => {
    for (let s = 0; s < 12; s++) {
      const w = new World(s, { gear: { worn: [null, null, null, null], lv: [0, 0, 0, 0], first: true } });
      strike(w, spawnAt(w, E.imp, 60, 0, true)!, 1e6, 1, 0, 0);
      expect(w.finds).toHaveLength(1);
    }
    const f = new World(1, { mode: 'fury' });
    f.t = 179.9;
    f.p.safe = 99;
    run(f, 0.5);
    expect(f.done).toBe(true);
    expect(f.loot.length).toBeGreaterThan(0);
  });

  it('Kale Zırhı bir darbeyi keser, sonra dolması beklenir', () => {
    const w = field([it0('bastion', 2)]);
    const hp = w.p.hp;
    expect(hurt(w, 10, E.imp)).toBe(false);
    expect(w.p.hp).toBe(hp);
    expect(w.guardT).toBe(powerOf(it0('bastion', 2)));
    w.p.inv = 0;
    expect(hurt(w, 10, E.imp)).toBe(true);
    expect(w.p.hp).toBeLessThan(hp);
    run(w, 21);
    expect(w.guardT).toBeLessThanOrEqual(0);
  });

  it('Gölge Botu bazı darbeleri boşa çıkarır; Diken Zırhı darbeyi çevreye döndürür', () => {
    const w = field([it0('shade', TOP)]);
    let slip = 0;
    for (let i = 0; i < 2000; i++) {
      w.p.inv = 0;
      w.p.hp = 1e6;
      if (!hurt(w, 1, E.imp)) slip++;
    }
    expect(slip / 2000).toBeGreaterThan(0.11);
    expect(slip / 2000).toBeLessThan(0.19);

    const q = field([it0('thorn', 2)]);
    q.p.slashCd = 1e9;
    const e = spawnAt(q, E.brute, q.p.x + 70, q.p.y)!;
    e.enter = 0;
    e.hp = e.maxHp = 1e6;
    e.dmg = 0;
    run(q, DT);
    hurt(q, 1, E.imp);
    run(q, DT);
    expect(1e6 - e.hp).toBeCloseTo(q.st.slashDmg * 2.7, 0);
  });

  it('Ruh Zırhı azalan canı bir kez toplar; Kurt Dişi leşle can verir', () => {
    const w = field([it0('spirit', 3), it0('fang', TOP)]);
    w.p.hp = w.p.maxHp * 0.2;
    run(w, DT * 2);
    expect(w.p.hp / w.p.maxHp).toBeCloseTo(0.56, 1);
    expect(seen(w, EV.MEND)).toBe(true);
    w.p.hp = w.p.maxHp * 0.2;
    run(w, DT * 2);
    expect(w.p.hp / w.p.maxHp).toBeLessThan(0.25);
    const hp = w.p.hp;
    for (let i = 0; i < powerOf(it0('fang', TOP)); i++) strike(w, spawnAt(w, E.imp, 500, 500)!, 1e6, 1, 0, 0);
    expect(w.p.hp - hp).toBeCloseTo(w.p.maxHp * GEARED.fangHeal, 0);
  });

  it('Kızıl Göz boss ve şampiyona, Ay Kılıcı ve Fırtına Palası çevreye işler', () => {
    const w = field([it0('eye', 4)]);
    const hit = (elite: boolean): number => {
      const e = spawnAt(w, E.imp, 300, 300, elite)!;
      e.hp = 1e6;
      strike(w, e, 100, 1, 0, 0);
      const d = 1e6 - e.hp;
      w.enemies.release(e);
      return d;
    };
    expect(hit(true) / hit(false)).toBeCloseTo(1.35);

    const waves = field([it0('moon', 3)]);
    const e = spawnAt(waves, E.brute, waves.p.x + 60, waves.p.y)!;
    e.enter = 0;
    e.hp = e.maxHp = 1e7;
    let n = 0;
    for (let i = 0; i < 60 * 8; i++) {
      waves.p.hp = waves.p.maxHp;
      waves.step(DT, 0, 0);
      if (seen(waves, EV.WAVE)) n++;
      waves.ev.clear();
    }
    expect(n).toBeGreaterThanOrEqual(2);

    const bolts = field([it0('storm', TOP)]);
    bolts.st.crit = 1;
    const b = spawnAt(bolts, E.brute, bolts.p.x + 60, bolts.p.y)!;
    b.enter = 0;
    b.hp = b.maxHp = 1e7;
    let m = 0;
    for (let i = 0; i < 60 * 8; i++) {
      bolts.p.hp = bolts.p.maxHp;
      bolts.step(DT, 0, 0);
      if (seen(bolts, EV.BOLT)) m++;
      bolts.ev.clear();
    }
    expect(m).toBeGreaterThan(1);
  });

  it('Rüzgâr Botu atılınca savuruşu hızlandırır; Ejder Gözyaşı ultiyi', () => {
    const slashes = (dash: boolean): number => {
      const w = field([it0('gale', TOP)]);
      const e = spawnAt(w, E.brute, w.p.x + 60, w.p.y)!;
      e.enter = 0;
      e.hp = e.maxHp = 1e7;
      e.spd = 0;
      if (dash) w.galeT = 99;
      let n = 0;
      for (let i = 0; i < 60 * 10; i++) {
        w.p.hp = w.p.maxHp;
        w.step(DT, 0, 0);
        if (seen(w, EV.SLASH) || seen(w, EV.FINISH)) n++;
        w.ev.clear();
      }
      return n;
    };
    expect(slashes(true) / slashes(false)).toBeGreaterThan(1.25);
    const [a, b] = [field([]), field([it0('tear', 2)])];
    a.charge(1);
    b.charge(1);
    expect(b.ult / a.ult).toBeCloseTo(1.17);
  });

  it('Açık Dünya: mühür, bekçi ve sandıktan düşen eşya kampa dönünce yitmez', () => {
    const w = new World(5, { mode: 'hunt' });
    w.loose(900, 900, 'foe');
    w.home();
    expect(w.loot).toHaveLength(1);
    const hp = w.p.maxHp;
    w.wear([null, it0('bastion', TOP), null, null], [0, 10, 0, 0]);
    expect(w.p.maxHp).toBeGreaterThan(hp);
    w.wear([null, null, null, null], [0, 10, 0, 0]);
    expect(w.st.g.bastion).toBe(0);
  });
});

describe('Kıyafetler', () => {
  it('altınla alınır ya da başarıyla açılır; alınan giyilir ve kayda gider', () => {
    const s = newSave();
    expect(SUITS.map((q) => q.id)).toEqual([...SUIT_IDS]);
    expect(owned(s, 'moon')).toBe(true);
    s.gold = 1600;
    expect(getSuit(s, 'ember')).toBe(false);
    expect(getSuit(s, 'rose')).toBe(true);
    expect([s.gold, s.suit, s.suits]).toEqual([100, 'rose', ['rose']]);
    expect(getSuit(s, 'rose')).toBe(false);
    expect(getSuit(s, 'jade')).toBe(false);
    s.hunt.top = 5;
    expect(suitNews(s)).toBe(true);
    expect(getSuit(s, 'jade')).toBe(true);
    const back = parseSave(JSON.stringify(s));
    expect([back.suit, back.suits]).toEqual(['jade', ['rose', 'jade']]);
    const bad = parseSave('{"suit":"night","suits":["yok",3,"rose"]}');
    expect([bad.suit, bad.suits]).toEqual(['moon', ['rose']]);
  });

  it('her kıyafetin on rengi ve adı var; koleksiyon kalıcı güç verir', () => {
    expect(dye('moon')).toBeNull();
    for (const id of SUIT_IDS) {
      expect(dicts.tr).toHaveProperty([`suit.${id}`]);
      if (id !== 'moon') expect(dye(id)).toHaveLength(30);
    }
    const w = new World(1, { suits: 3 });
    expect(w.st.dmg).toBeCloseTo(1.06);
    expect(w.p.maxHp).toBe(115);
  });
});

describe('Silahlar: her biri başka savrulur', () => {
  const empty = (w: World): void => {
    while (w.enemies.count) w.enemies.release(w.enemies.items[0]);
  };
  /** Şövalyenin çevresine `n` hedef dizer; canları `hp` */
  const ring = (w: World, r: number, hp = 1e6, n = 24): void => {
    empty(w);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const e = spawnAt(w, E.brute, w.p.x + Math.cos(a) * r, w.p.y + Math.sin(a) * r)!;
      e.maxHp = e.hp = hp;
    }
  };
  /** Bir savuruşta vurulan hedef sayısı ve vuruşun tam tur olup olmadığı */
  const swing = (w: World, r: number): { hits: number; fin: boolean } => {
    ring(w, r);
    w.p.slashCd = 0;
    for (let i = 0; i < 90; i++) {
      w.p.inv = 1;
      w.p.hp = w.p.maxHp;
      const live = w.p.slashT < w.p.slashDur;
      w.step(DT, 0, 0);
      if (live && w.p.slashT >= w.p.slashDur) break;
      w.p.slashCd = Math.max(w.p.slashCd, 0.3);
    }
    let hits = 0;
    for (let i = 0; i < w.enemies.count; i++) if (w.enemies.items[i].hp < 1e6) hits++;
    return { hits, fin: w.p.slashFin };
  };

  it('katana hızlı, tırpan geniş ve uzun, çekiç ağırdır', () => {
    const [ula, kat, tir, cek] = [[], [it0('petal')], [it0('reap')], [it0('maul')]].map((g) => field(g));
    expect(kat.st.slashCd).toBeLessThan(ula.st.slashCd * 0.7);
    expect(kat.st.slashDmg).toBeLessThan(ula.st.slashDmg);
    expect(tir.st.reach).toBeGreaterThan(ula.st.reach * 1.15);
    expect(cek.st.slashDmg).toBeGreaterThan(ula.st.slashDmg * 1.6);
    expect(cek.st.slashCd).toBeGreaterThan(ula.st.slashCd * 1.4);
    const wide = (w: World): number => {
      let s = swing(w, 70);
      while (s.fin) s = swing(w, 70);
      return s.hits;
    };
    expect(wide(tir)).toBeGreaterThan(wide(ula) + 3);
  });

  it('tam tur, silahın kaçıncı vuruşuysa o vuruşta gelir', () => {
    for (const [g, n] of [
      [[], FORMS.sword.combo],
      [[it0('petal')], FORMS.katana.combo],
      [[it0('reap')], FORMS.scythe.combo],
      [[it0('maul')], FORMS.hammer.combo],
    ] as const) {
      const w = field([...g]);
      const fins = Array.from({ length: n * 2 }, () => swing(w, 70).fin);
      expect(fins.filter(Boolean)).toHaveLength(2);
      expect(fins[n - 1] && fins[n * 2 - 1]).toBe(true);
    }
  });

  it('Kiraz Katanası ara sıra kesiği hemen yineler', () => {
    const w = field([it0('petal', TOP)]);
    let [cuts, again, at, soon, last] = [0, 0, -1, 0, 0];
    for (let i = 0; i < 60 * 90; i++) {
      if (i % 30 === 0) {
        empty(w);
        ring(w, 70, 1e6, 6);
      }
      w.p.hp = w.p.maxHp;
      w.ev.clear();
      w.step(DT, 0, 0);
      if (!seen(w, EV.SLASH) && !seen(w, EV.FINISH)) continue;
      // Yineleme olayından sonraki kesik beklemeden gelir
      if (at >= 0) {
        soon++;
        last = Math.max(last, i - at);
      }
      at = seen(w, EV.PETAL) ? i : -1;
      if (seen(w, EV.SLASH)) cuts++;
      if (at >= 0) again++;
    }
    expect(Math.abs(again / cuts - 0.47)).toBeLessThan(0.1);
    expect(soon).toBeGreaterThan(20);
    expect(last / 60).toBeLessThan(w.st.slashCd * 0.7);
  });

  it('Ruh Tırpanı az canı kalanı biçer; boss biçilmez', () => {
    const w = field([it0('reap', 2)]);
    const hit = (type: number, k: number): number => {
      empty(w);
      const e = spawnAt(w, type, w.p.x + 60, w.p.y)!;
      e.maxHp = 1000;
      e.hp = 1000 * k;
      strike(w, e, 1, 1, 0, 0, true);
      return e.hp;
    };
    expect(hit(E.brute, 0.5)).toBeGreaterThan(400);
    expect(hit(E.brute, 0.15)).toBe(0);
    expect(hit(E.king, 0.05)).toBeGreaterThan(0);
  });

  it('her silahın ultisi başka işe yarar: tırpan can toplar, çekiç sersemletir, katana hızlanır', () => {
    const cast = (id?: GearId): { w: World; tank: NonNullable<ReturnType<typeof spawnAt>>; got: number } => {
      const w = field(id ? [it0(id)] : []);
      for (let i = 0; i < 12; i++) spawnAt(w, E.imp, w.p.x + 70 + i * 9, w.p.y + 60);
      const tank = spawnAt(w, E.brute, w.p.x - 120, w.p.y)!;
      tank.hp = tank.maxHp = 1e7;
      w.p.hp = w.p.maxHp * 0.3;
      w.ult = 1;
      expect(w.castUlt()).toBe(true);
      const hp = w.p.hp;
      let v = -1;
      for (let t = 0; t < ULT.total + 0.05; t += DT) {
        w.ev.clear();
        w.step(DT, 0, 0);
        for (let i = 0; i < w.ev.count; i++) if (w.ev.kind[i] === EV.ULT_HIT) v = w.ev.v[i];
      }
      expect(FORM_IDS[v]).toBe(w.form);
      expect(w.byType[E.imp]).toBe(12);
      return { w, tank, got: (w.p.hp - hp) / w.p.maxHp };
    };
    const sword = cast();
    const katana = cast('petal');
    const scythe = cast('reap');
    const hammer = cast('maul');
    // Kılıç daha derin keser
    const cut = (o: { tank: { hp: number } }): number => 1e7 - o.tank.hp;
    expect(cut(sword)).toBeGreaterThan(cut(scythe) * 1.15);
    // Tırpan: biçtiği on üç ruh kadar can
    expect(scythe.got).toBeCloseTo(13 * ULT_ARM.soul, 1);
    expect(scythe.w.reaped.length).toBe(26);
    for (const o of [sword, katana, hammer]) expect(o.got).toBeLessThan(0.02);
    // Çekiç: sağ kalan yerinde donar, sonra yine yürür
    expect(sword.tank.daze).toBe(0);
    expect(hammer.tank.daze).toBeGreaterThan(ULT_ARM.daze - 0.6);
    const { w, tank } = hammer;
    w.p.x = tank.x + 400;
    // Önce savrulması biter
    for (let t = 0; t < 0.3; t += DT) w.step(DT, 0, 0);
    const at = tank.x;
    for (let t = 0; t < 1; t += DT) w.step(DT, 0, 0);
    expect(tank.x).toBe(at);
    for (let t = 0; t < ULT_ARM.daze + 1; t += DT) w.step(DT, 0, 0);
    expect(tank.x).not.toBe(at);
    // Katana: bir süre çok hızlı savurur
    expect(katana.w.rageT).toBeGreaterThan(ULT_ARM.rage - 0.6);
    expect(sword.w.rageT).toBe(0);
  });

  it('Dağ Çekici inerken çevresini sarsar', () => {
    const w = field([it0('maul', 3)]);
    ring(w, 70, 1e6, 1);
    // Savuruşun yetişmediği ama sarsıntının ulaştığı hedef: vurulanın ardında
    const e = spawnAt(w, E.brute, w.p.x + w.st.reach + 40, w.p.y)!;
    e.maxHp = e.hp = 1e6;
    w.p.slashCd = 0;
    w.ev.clear();
    for (let i = 0; i < 40 && !seen(w, EV.POUND); i++) w.step(DT, 0, 0);
    expect(seen(w, EV.POUND)).toBe(true);
    expect(e.hp).toBeLessThan(1e6);
  });
});
