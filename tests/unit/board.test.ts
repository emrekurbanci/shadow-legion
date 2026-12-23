import { describe, expect, it } from 'vitest';
import { emptyBoard, update, type Read } from '../../scripts/board';
import { challengeUrl, readRival, setNick, withMe } from '../../src/board';
import {
  cleanNick,
  compare,
  mergeBest,
  nickKey,
  NICK_MAX,
  okNick,
  packNick,
  packScore,
  plausible,
  scoreKey,
  seqKey,
  unpackNick,
  unpackScore,
  weekOf,
  type Entry,
} from '../../src/board/codec';
import { save } from '../../src/meta/save';

const E = (nick: string, tag: number, floor: number, sec = floor * 6): Entry => ({ nick, tag, floor, sec });
const NOW = Date.UTC(2026, 11, 24, 12);
const W = weekOf(NOW);
const WEEK_MS = 7 * 86_400_000;

/** Sayaç servisinin taklidi */
function service() {
  const d = new Map<string, number>();
  const reads: string[] = [];
  const read: Read = async (k) => {
    reads.push(k);
    return d.get(k) ?? null;
  };
  const add = (week: number, e: Entry | null): void => {
    const n = (d.get(seqKey(week)) ?? 0) + 1;
    d.set(seqKey(week), n);
    if (!e) return; // yarım kalmış kayıt
    d.set(nickKey(week, n), packNick(e.nick));
    d.set(scoreKey(week, n), packScore(e));
  };
  return { d, read, reads, add };
}

describe('ad kuralları', () => {
  it('Türkçe harfler sadeleşir, desteklenmeyen karakterler atılır, uzunluk sınırlıdır', () => {
    expect(cleanNick('Şükrü')).toBe('SUKRU');
    expect(cleanNick('ığdırlı')).toBe('IGDIRLI');
    expect(cleanNick('  zoë <3  ')).toBe('ZOE 3');
    expect(cleanNick('日本')).toBe('');
    expect(cleanNick('ABCDEFGHIJKLMN')).toHaveLength(NICK_MAX);
  });

  it('küfür ve kaçamak yazımları takılır; benzeyen gerçek adlar geçer', () => {
    for (const n of ['S1KTIR', 'S I K', '4MK', 'OROSPU1', 'NAZI', 'FUCK YOU', 'X', ''])
      expect(okNick(n), n).toBe(false);
    for (const n of ['NAZIM', 'AMINE', 'MUHAMMED', 'ASIK EREN', 'KLASIK', 'EMRE88', 'HAKAN', 'PICASSO'])
      expect(okNick(n), n).toBe(true);
  });
});

describe('paketleme', () => {
  it('ad ve skor kayıpsız, güvenli tam sayı aralığında saklanır', () => {
    for (const n of ['AB', 'EMRE 06', '9999999999', 'Z9 Z9 Z9 Z'.trim()]) {
      expect(Number.isSafeInteger(packNick(n))).toBe(true);
      expect(unpackNick(packNick(n))).toBe(n);
    }
    for (const e of [E('A1', 1, 1, 0), E('A1', 2 ** 32 - 1, 250, 8191), E('A1', 123456789, 47, 341)]) {
      const v = packScore(e);
      expect(Number.isSafeInteger(v)).toBe(true);
      expect(unpackScore(v)).toEqual({ tag: e.tag, floor: e.floor, sec: e.sec });
    }
  });

  it('oynanarak ulaşılamayacak sonuçlar reddedilir', () => {
    expect(plausible(E('AB', 5, 40, 240))).toBe(true);
    expect(plausible(E('AB', 5, 200, 60))).toBe(false);
    expect(plausible(E('AB', 5, 0, 60))).toBe(false);
    expect(plausible(E('AB', 0, 10, 60))).toBe(false);
  });

  it('hafta pazartesi değişir', () => {
    expect(weekOf(Date.UTC(2026, 11, 27, 23, 59))).toBe(W);
    expect(weekOf(Date.UTC(2026, 11, 28))).toBe(W + 1);
  });

  it('oyuncu başına tek satır: yüksek kat, eşitse hızlı olan üstte', () => {
    const l = mergeBest(
      [E('A1', 1, 20), E('B1', 2, 30, 200)],
      [E('A1', 1, 31), E('C1', 3, 30, 150), E('B1', 2, 5)],
      10,
    );
    expect(l.map((e) => [e.tag, e.floor])).toEqual([
      [1, 31],
      [3, 30],
      [2, 30],
    ]);
    expect(compare(E('A1', 1, 10, 50), E('A1', 1, 10, 60))).toBeLessThan(0);
  });
});

describe('GitHub görevi', () => {
  it('yalnızca yeni kayıtları okur, birleştirir; uygunsuz ad ve hileli skor tabloya girmez', async () => {
    const s = service();
    s.add(W, E('EMRE', 11, 27));
    s.add(W, E('SIKTIR', 12, 20));
    s.add(W, E('HILE', 13, 240, 30));
    let b = await update(null, NOW, s.read, []);
    expect(b.last).toBe(2); // sonuncu geçersiz: yarım olabilir diye bekletilir
    expect(b.top.map((r) => r[0])).toEqual(['EMRE', 'AVCI 12']);
    s.add(W, E('EMRE', 11, 35));
    b = await update(b, NOW, s.read, []);
    expect(b.last).toBe(4);
    expect(b.top[0]).toEqual(['EMRE', 11, 35, 210]);
    expect(b.top).toHaveLength(2);
    s.reads.length = 0;
    expect(await update(b, NOW, s.read, [])).toEqual(b);
    expect(s.reads).toEqual([seqKey(W)]);
  });

  it('yazılmakta olan son kayıt kaybolmaz; terk edilmiş kayıt yenisi gelince atlanır', async () => {
    const s = service();
    s.add(W, E('A1', 1, 10));
    s.add(W, null);
    let b = await update(null, NOW, s.read, []);
    expect(b.last).toBe(1);
    s.d.set(nickKey(W, 2), packNick('B1'));
    s.d.set(scoreKey(W, 2), packScore(E('B1', 2, 12)));
    b = await update(b, NOW, s.read, []);
    expect(b.top.map((r) => r[0])).toEqual(['B1', 'A1']);
    s.add(W, null);
    s.add(W, E('C1', 3, 14));
    b = await update(b, NOW, s.read, []);
    expect(b.last).toBe(4);
    expect(b.top[0][0]).toBe('C1');
  });

  it('hafta değişince geç kalan sonuç alınır, ilk 10 saklanır, tablo boşalır, genel sıralama durur', async () => {
    const s = service();
    for (let i = 1; i <= 12; i++) s.add(W, E(`P${i}`, i, 10 + i));
    let b = await update(null, NOW, s.read, []);
    s.add(W, E('GEC', 50, 90));
    b = await update(b, NOW + WEEK_MS, s.read, []);
    expect(b.week).toBe(W + 1);
    expect(b.top).toEqual([]);
    expect(b.last).toBe(0);
    expect(b.prev).toHaveLength(10);
    expect(b.prev[0][0]).toBe('GEC');
    expect(b.all).toHaveLength(13);
    // İki hafta boş kaldıysa "geçen hafta" da boştur
    expect((await update(b, NOW + 3 * WEEK_MS, s.read, [])).prev).toEqual([]);
  });

  it('engellenen oyuncu listelerden çıkar', async () => {
    const s = service();
    s.add(W, E('KOTU', 66, 50));
    const b = await update(null, NOW, s.read, []);
    expect(b.top).toHaveLength(1);
    s.add(W, E('IYI', 7, 20));
    const c = await update(b, NOW, s.read, [66]);
    expect(c.top.map((r) => r[0])).toEqual(['IYI']);
    expect(c.all.map((r) => r[0])).toEqual(['IYI']);
    expect(emptyBoard(W).top).toEqual([]);
  });
});

describe('oyun tarafı', () => {
  it('kendi satırım listeye bir kez, güncel hâliyle girer', () => {
    const me = E('BEN', 9, 25);
    const { list, at } = withMe([E('A1', 1, 40), E('BEN', 9, 12), E('C1', 3, 11)], me);
    expect(list.map((e) => e.floor)).toEqual([40, 25, 11]);
    expect(at).toBe(1);
    expect(withMe([E('A1', 1, 40)], null).at).toBe(-1);
  });

  it('meydan okuma linki gidip gelir; bozuk ya da kendi linkim yok sayılır', () => {
    expect(setNick('siktir')).toBe(false);
    expect(setNick('Emre 06')).toBe(true);
    expect(save.nick).toBe('EMRE 06');
    expect(save.tag).toBeGreaterThan(0);
    const url = new URL(challengeUrl(27));
    expect(url.searchParams.get('k')).toBe('meydan');
    readRival(url.search);
    expect(save.rival.floor).toBe(0); // kendi linkim
    save.nick = 'BASKASI';
    readRival(url.search);
    expect(save.rival).toEqual({ nick: 'EMRE 06', floor: 27 });
    save.tower.best = 28;
    save.rival = { nick: '', floor: 0 };
    readRival(url.search); // çoktan geçilmiş
    expect(save.rival.floor).toBe(0);
    save.tower.best = 0;
    readRival(url.search);
    for (const q of ['?rakip=', '?rakip=A.999', '?rakip=<b>x</b>.5', '?rakip=SIKTIR.5', '?rakip=EMRE'])
      readRival(q);
    expect(save.rival).toEqual({ nick: 'EMRE 06', floor: 27 });
  });
});
