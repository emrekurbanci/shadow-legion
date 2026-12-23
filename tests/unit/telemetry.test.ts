import { describe, expect, it } from 'vitest';
import { merge, report, type Data, type Values } from '../../scripts/stats';
import { ENEMY_DEFS } from '../../src/config';
import { LANGS } from '../../src/i18n';
import { CHAPTERS } from '../../src/meta/data';
import { DAILY_CAP, Telemetry, type TeleEnv } from '../../src/telemetry';
import {
  CHAPTER_COUNT,
  DETAIL_KEYS,
  GATE_KEYS,
  K,
  KILLER_IDS,
  LANG_IDS,
  NS_LIVE,
  NS_TEST,
} from '../../src/telemetry/keys';

const DAY = 86_400_000;
const T0 = new Date(2026, 11, 24, 12).getTime();

/** Sahte tarayıcı: gönderilen sayaç adlarını toplar, zamanlayıcıları hemen çalıştırır. */
function fake(over: Partial<TeleEnv> = {}, store: Record<string, string> = {}) {
  const sent: string[] = [];
  const urls: string[] = [];
  const clock = { t: T0 };
  const env: TeleEnv = {
    host: 'emrekurbanci.github.io',
    search: '',
    touch: true,
    optOut: false,
    bot: false,
    get: (k) => store[k] ?? null,
    set: (k, v) => {
      store[k] = v;
      return true;
    },
    send: (u) => {
      urls.push(u);
      sent.push(u.split('/').pop()!);
    },
    later: (fn) => fn(),
    now: () => clock.t,
    ...over,
  };
  return { env, sent, urls, store, clock };
}

describe('sayaç adları', () => {
  it('servisin kuralına uyar, tekrar etmez ve oyunla aynı listelerdir', () => {
    const all = [...GATE_KEYS, ...DETAIL_KEYS];
    expect(new Set(all).size).toBe(all.length);
    for (const k of [...all, NS_LIVE, NS_TEST]) expect(k).toMatch(/^[A-Za-z0-9_.-]{3,64}$/);
    expect([...KILLER_IDS]).toEqual(ENEMY_DEFS.map((d) => d.id));
    expect([...LANG_IDS].sort()).toEqual([...LANGS].sort());
    expect(CHAPTER_COUNT).toBe(CHAPTERS.length);
  });
});

describe('oyun tarafı', () => {
  it('ilk açılış: oyuncu, cihaz, dil, kaynak ve oturum; aynı gün tekrar açınca yalnızca oturum', () => {
    const a = fake({ search: '?k=whatsapp' });
    new Telemetry(a.env).open('tr');
    expect(a.sent).toEqual([K.player, K.touch, K.lang('tr'), K.source('whatsapp'), K.session]);
    expect(a.urls[0]).toBe(`https://abacus.jasoncameron.dev/hit/${NS_LIVE}/oyuncu`);
    const b = fake({ search: '?k=whatsapp' }, a.store);
    new Telemetry(b.env).open('tr');
    expect(b.sent).toEqual([K.session]);
  });

  it('dönüşler gününe göre ayrılır ve günde bir kez sayılır', () => {
    const { env, sent, clock } = fake();
    new Telemetry(env).open('en');
    for (const [d, key] of [
      [1, K.back1],
      [3, K.back2],
      [9, K.back7],
    ] as const) {
      sent.length = 0;
      clock.t = T0 + d * DAY;
      new Telemetry(env).open('en');
      new Telemetry(env).open('en');
      expect(sent).toEqual([key, K.session, K.session]);
    }
  });

  it('tanınmayan kaynak metni gönderilmez', () => {
    const { env, sent } = fake({ search: '?k=../../baska' });
    new Telemetry(env).open('en');
    expect(sent.some((k) => k.startsWith('kaynak') || k === 'baska')).toBe(false);
  });

  it('başka adreste, botta, izleme kapalıyken, kayıt tutulamazken ve ?ben=1 cihazında hiçbir şey gitmez', () => {
    const cases: Partial<TeleEnv>[] = [
      { host: 'games.crazygames.com' },
      { host: 'localhost' },
      { bot: true },
      { optOut: true },
      { set: () => false },
      { search: '?ben=1' },
    ];
    for (const over of cases) {
      const { env, sent } = fake(over);
      const t = new Telemetry(env);
      t.open('tr');
      t.runStart(0);
      t.runEnd(0, 100, 'death', 'boss');
      t.lag();
      for (let i = 0; i < 50; i++) t.tick(true);
      expect(sent, JSON.stringify(over)).toEqual([]);
    }
  });

  it('?ben=1 kalıcıdır, ?ben=0 geri açar', () => {
    const a = fake({ search: '?ben=1' });
    expect(new Telemetry(a.env).status).toBe('owner');
    expect(new Telemetry(fake({}, a.store).env).status).toBe('owner');
    expect(new Telemetry(fake({ search: '?ben=0' }, a.store).env).status).toBe('on');
    expect(new Telemetry(fake({}, a.store).env).status).toBe('on');
  });

  it('deneme sayaçları gerçeklerden ayrıdır', () => {
    const { env, urls, store } = fake({ search: '?sayac=test' });
    new Telemetry(env).open('tr');
    expect(urls.every((u) => u.includes(`/${NS_TEST}/`))).toBe(true);
    expect(store.sl_sayac).toBeUndefined();
  });

  it('koşu sonu: sonuç, ölüm dakikası, öldüren ve koşu basamağı', () => {
    const { env, sent } = fake();
    const t = new Telemetry(env);
    t.runStart(1);
    t.runEnd(1, 128, 'death', 'kamikaze');
    expect(sent).toEqual([K.start(1), K.death(1), K.deathMin(1, 2), K.killer('kamikaze'), K.runStep(1)]);
    sent.length = 0;
    t.runEnd(0, 344, 'win', 'boss');
    expect(sent).toEqual([K.win(0), K.runStep(2)]);
    sent.length = 0;
    t.runEnd(0, 999, 'death', undefined);
    expect(sent).toEqual([K.death(0), K.deathMin(0, 5), K.runStep(3)]);
  });

  it('yalnızca oynanan süreyi sayar: sekme arkadayken ve 1 dakikadan uzun boştayken durur', () => {
    const { env, sent, clock } = fake();
    const t = new Telemetry(env);
    const run = (n: number, visible: boolean, touch: boolean): void => {
      for (let i = 0; i < n; i++) {
        clock.t += 5000;
        if (touch) t.input();
        t.tick(visible);
      }
    };
    run(12, true, true);
    expect(sent).toEqual([K.minute, K.sessionMin(1)]);
    run(24, false, true);
    expect(sent).toHaveLength(2);
    run(12, true, true);
    expect(sent.slice(2)).toEqual([K.minute, K.sessionMin(2)]);
    run(100, true, false); // telefon masada, ekran açık
    expect(sent.filter((k) => k === K.minute).length).toBeLessThanOrEqual(3);
  });

  it('bir cihaz günlük sınırı aşamaz', () => {
    const { env, sent } = fake();
    const t = new Telemetry(env);
    for (let i = 0; i < DAILY_CAP * 2; i++) t.runStart(0);
    expect(sent).toHaveLength(DAILY_CAP);
  });

  it('istekler sıraya girer; sayfa kapanırken kalanlar hemen gider', () => {
    const wait: (() => void)[] = [];
    const { env, sent } = fake({ later: (fn) => void wait.push(fn) });
    const t = new Telemetry(env);
    t.open('tr');
    expect(sent).toHaveLength(1);
    wait.shift()!();
    expect(sent).toHaveLength(2);
    t.flush();
    expect(sent).toHaveLength(4);
  });
});

describe('rapor', () => {
  const full = (over: Values): Values => ({
    ...Object.fromEntries([...GATE_KEYS, ...DETAIL_KEYS].map((k) => [k, 0])),
    ...over,
  });
  const at = (iso: string): number => new Date(iso).getTime();

  it('günün kaydı tek satırdır; değişiklik bitince bir kez daha okunur, sonra durur', () => {
    let d: Data = { dirty: false, days: [] };
    expect(merge(d, full({}), at('2026-12-24T10:00:00Z'))).toBeNull();
    d = merge(d, full({ oyuncu: 1 }), at('2026-12-24T10:00:00Z'))!;
    d = merge(d, full({ oyuncu: 2 }), at('2026-12-24T11:00:00Z'))!;
    expect(d.days).toHaveLength(1);
    expect(d.dirty).toBe(true);
    d = merge(d, full({ oyuncu: 2 }), at('2026-12-24T12:00:00Z'))!;
    expect(d.dirty).toBe(false);
    expect(merge(d, full({ oyuncu: 2 }), at('2026-12-24T13:00:00Z'))).toBeNull();
    // 22:30 UTC Türkiye'de ertesi gündür
    d = merge(d, full({ oyuncu: 3 }), at('2026-12-24T22:30:00Z'))!;
    expect(d.days.map((x) => x.day)).toEqual(['2026-12-24', '2026-12-25']);
  });

  it('ertesi gün dönüşü, bugünden önce gelen oyunculara bölünür', () => {
    const d: Data = {
      dirty: true,
      days: [
        { day: '2026-12-24', at: at('2026-12-24T18:00:00Z'), v: full({ oyuncu: 8, oturum: 12, dakika: 70 }) },
        {
          day: '2026-12-25',
          at: at('2026-12-25T18:00:00Z'),
          v: full({ oyuncu: 10, oturum: 20, dakika: 130, 'donus-1gun': 4, 'b1-basla': 25, 'b1-zafer': 5 }),
        },
      ],
    };
    const r = report(d, at('2026-12-25T19:00:00Z'));
    expect(r).toContain('%50 (4/8)');
    expect(r).toContain('2 sa 10 dk');
    expect(r).toContain('| 1. Karanlık Zindan | 25 | 5 (%20) |');
    expect(r).toContain('| 2026-12-25 | 2 | 8 | 1 sa 0 dk | 25 |');
    expect(r).toContain('Şu an 10 oyuncu var');
  });

  it('veri yokken de düzgün yazar', () => {
    const r = report({ dirty: false, days: [] }, T0);
    expect(r).toContain('Henüz sayılan oyuncu yok');
    expect(r).not.toMatch(/NaN|undefined|Infinity/);
  });
});
