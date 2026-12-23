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
  fromRow,
  mergeBest,
  readEntry,
  seqKey,
  toRow,
  weekOf,
  type BoardData,
  type Entry,
  type Read,
} from '../src/board/codec.ts';
import { readCounter, warn } from './counter.ts';

/** Bir çalıştırmada en fazla işlenecek yeni sonuç (kalanı sonraki saate) */
const BATCH = 150;
const TOP_MAX = 300;
const ALL_MAX = 100;

export const emptyBoard = (week: number): BoardData => ({ week, last: 0, top: [], prev: [], all: [] });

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
  const next: BoardData = {
    ...(await update(old, Date.now(), (k) => readCounter(BOARD_NS, k), bans)),
    ban: bans.length > 0 ? bans : undefined,
  };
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
