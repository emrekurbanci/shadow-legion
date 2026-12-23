/**
 * Sonsuz Kule sıralaması: yeni sonuçları okur, denetler ve `stats` dalındaki liderlik.json'u günceller.
 * GitHub Actions saatte bir çalıştırır: `node scripts/board.ts <klasör>`
 * Bir oyuncuyu tablodan çıkarmak için `stats` dalındaki engel.json'a numarasını ekle: [123456789]
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  BOARD_FILE,
  BOARD_NS,
  cleanNick,
  fromRow,
  mergeBest,
  nickKey,
  okNick,
  plausible,
  scoreKey,
  seqKey,
  toRow,
  unpackNick,
  unpackScore,
  weekOf,
  type BoardData,
  type Entry,
} from '../src/board/codec.ts';
import { readCounter, warn } from './counter.ts';

export type Read = (key: string) => Promise<number | null>;
/** Bir çalıştırmada en fazla işlenecek yeni sonuç (kalanı sonraki saate) */
const BATCH = 150;
const TOP_MAX = 300;
const ALL_MAX = 100;

export const emptyBoard = (week: number): BoardData => ({ week, last: 0, top: [], prev: [], all: [] });

/** Uygunsuz adı yerine numaradan türetilmiş nötr bir ad koyar. */
export const safeNick = (e: Entry): string => (okNick(e.nick) ? e.nick : `AVCI ${e.tag % 10_000}`);

async function readEntry(read: Read, week: number, n: number): Promise<Entry | null> {
  const score = await read(scoreKey(week, n));
  const nick = score === null ? null : await read(nickKey(week, n));
  if (score === null || nick === null) return null;
  const e: Entry = { nick: cleanNick(unpackNick(nick)), ...unpackScore(score) };
  return plausible(e) ? { ...e, nick: safeNick(e) } : null;
}

/** Haftanın yeni sonuçlarını ekler; değişiklik yoksa aynı nesneyi döndürür. */
async function collect(b: BoardData, read: Read, bans: Set<number>): Promise<BoardData> {
  const seq = (await read(seqKey(b.week))) ?? 0;
  if (seq <= b.last) return b;
  let end = Math.min(seq, b.last + BATCH);
  const fresh: Entry[] = [];
  for (let n = b.last + 1; n <= end; n++) {
    const e = await readEntry(read, b.week, n);
    if (e && !bans.has(e.tag)) fresh.push(e);
    // En yeni kayıt henüz yazılıyor olabilir: atlama, sonraki saate bırak
    if (!e && n === seq) end = n - 1;
  }
  if (end === b.last) return b;
  const ok = (e: Entry): boolean => !bans.has(e.tag);
  return {
    ...b,
    last: end,
    top: mergeBest(b.top.map(fromRow).filter(ok), fresh, TOP_MAX).map(toRow),
    all: mergeBest(b.all.map(fromRow).filter(ok), fresh, ALL_MAX).map(toRow),
  };
}

export async function update(
  old: BoardData | null,
  now: number,
  read: Read,
  bans: number[],
): Promise<BoardData> {
  const week = weekOf(now);
  const set = new Set(bans);
  let b = old ?? emptyBoard(week);
  if (b.week < week) {
    // Hafta değişti: geç kalan sonuçları al, ilk 10'u sakla, tabloyu boşalt
    b = await collect(b, read, set);
    b = { ...emptyBoard(week), prev: b.week === week - 1 ? b.top.slice(0, 10) : [], all: b.all };
  }
  return collect(b, read, set);
}

async function main(dir: string): Promise<void> {
  const file = join(dir, BOARD_FILE);
  const banFile = join(dir, 'engel.json');
  const old = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as BoardData) : null;
  const bans = existsSync(banFile) ? (JSON.parse(readFileSync(banFile, 'utf8')) as number[]) : [];
  const next = await update(old, Date.now(), (k) => readCounter(BOARD_NS, k), bans);
  const txt = `${JSON.stringify(next)}\n`;
  if (old && txt === readFileSync(file, 'utf8')) {
    console.log('Sıralamada yeni sonuç yok.');
    return;
  }
  writeFileSync(file, txt);
  console.log(`Sıralama yazıldı: bu hafta ${next.top.length} oyuncu, ${next.last} sonuç.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv[2] ?? '.').catch((e: unknown) => warn('Sıralama okunamadı', e));
}
