/**
 * Liderlik tablosunun ortak kuralları: oyun ve `scripts/board.ts` (GitHub Actions) aynı dosyayı kullanır.
 * Her sonuç iki sayaçla saklanır: biri ad, biri kat+süre+oyuncu numarası. İkisi de 2^53'ten küçüktür.
 */
export const BOARD_NS = 'golge-lejyonu-h4vq7t-kule';
export const BOARD_NS_TEST = 'golge-lejyonu-h4vq7t-kule-test';
export const BOARD_FILE = 'liderlik.json';
export const NICK_MAX = 10;
export const NICK_MIN = 2;

export interface Entry {
  nick: string;
  /** Cihazın rastgele numarası (32 bit): aynı oyuncunun sonuçları tek satırda birleşir */
  tag: number;
  floor: number;
  /** O kata çıkılan saniye: eşit katta hızlı olan üstte */
  sec: number;
}
export type Row = [nick: string, tag: number, floor: number, sec: number];
export interface BoardData {
  week: number;
  /** Bu haftadan işlenen son kayıt numarası */
  last: number;
  top: Row[];
  /** Geçen haftanın ilk 10'u */
  prev: Row[];
  /** Tüm zamanların ilk 100'ü */
  all: Row[];
  /** Tablodan çıkarılan oyuncu numaraları (engel.json) */
  ban?: number[];
}
/** Sayaç okur; hiç oluşturulmadıysa null. */
export type Read = (key: string) => Promise<number | null>;

/** Pazartesi 00:00 UTC'de değişen hafta numarası. */
export const weekOf = (ms: number): number => Math.floor((ms / 86_400_000 + 3) / 7);
export const seqKey = (week: number): string => `h${week}-sira`;
export const scoreKey = (week: number, n: number): string => `h${week}-${n}`;
export const nickKey = (week: number, n: number): string => `h${week}-${n}a`;

const ABC = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const FOLD: Record<string, string> = { ı: 'I', İ: 'I', ş: 'S', ğ: 'G', ø: 'O', æ: 'AE', ß: 'SS' };

/** Atari tarzı ad: büyük harf, rakam ve tek boşluk; Türkçe harfler sadeleşir (ŞÜKRÜ → SUKRU). */
export function cleanNick(raw: string): string {
  return [...raw]
    .map((c) => FOLD[c] ?? FOLD[c.toLowerCase()] ?? c)
    .join('')
    .normalize('NFD')
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, '')
    .replace(/ +/g, ' ')
    .trimStart()
    .slice(0, NICK_MAX)
    .trimEnd();
}

// Küfür ve nefret sözleri (ROT13: kaynakta açık durmasın). İlki geçtiği her yerde, ikincisi tek başına yasak.
const rot = (s: string): string =>
  s.replace(/[A-Z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 52) % 26) + 65));
const ANYWHERE = rot(
  'NZVANX NZVANF NZPVX NZPHX BEBFCH BEBFOH FVXGVE FVXVX FVXVF FVXREV FVXRP FVXRL FVXVZ LNEENX ' +
    'LNENX QNYLNE TNING CRMRIRAX CHFG VOAR XNUCR XNYGNX FHEGHX TBGIRE TBGYRX TBGYH GNFFNX GNFNX SHPX ' +
    'SHX FUVG PHAG OVGPU AVTTRE AVTTN SNTTBG JUBER FYHG CHFFL CRAVF INTVAN CBEA UVGYRE QVPXURNQ ' +
    'ZBGURES ENCVFG ZVREQN CHGNVA PNMMB FGEBAM GRPNIHM',
).split(' ');
const ALONE = rot(
  'NZX NZD NZVAN ND FVX FVXV FVXRE TBG CVP CVPV BP OBX FRK FRXF NANY NAHF NFF QVPX PBPX PHZ GVGF ' +
    'SNT ENCR ANMV XXX CXX SRGB QNRF VFVQ VFVF CHGN CHGB ZREQR KKK 1488 NYYNU NQZVA ZBQ',
).split(' ');

export function badNick(nick: string): boolean {
  // Harf yerine rakam (S1K)
  const leet = nick.replace(/[013457]/g, (d) => 'OIEAST'['013457'.indexOf(d)]);
  const forms = [nick, leet];
  // Araya boşluk (S I K): yalnızca tek harfler ayrılmışsa birleştirilir, "ASIK EREN" takılmasın
  if ((nick.match(/(^| )\w(?= |$)/g) ?? []).length > 1) forms.push(...forms.map((s) => s.replace(/ /g, '')));
  return forms.some(
    (s) => ANYWHERE.some((w) => s.includes(w)) || s.split(' ').some((part) => ALONE.includes(part)),
  );
}
export const okNick = (nick: string): boolean =>
  nick.length >= NICK_MIN && nick === cleanNick(nick) && !badNick(nick);

export function packNick(nick: string): number {
  let v = 0;
  for (let i = 0; i < NICK_MAX; i++) v = v * ABC.length + Math.max(0, ABC.indexOf(nick[i] ?? ' '));
  return v;
}
export function unpackNick(v: number): string {
  let s = '';
  for (let i = 0; i < NICK_MAX; i++) {
    s = ABC[v % ABC.length] + s;
    v = Math.floor(v / ABC.length);
  }
  return s.trimEnd();
}

const TAG = 2 ** 32;
const SEC = 2 ** 13;
export const MAX_FLOOR = 250;
export const packScore = (e: Pick<Entry, 'tag' | 'floor' | 'sec'>): number =>
  (e.floor * SEC + Math.min(SEC - 1, Math.floor(e.sec))) * TAG + (e.tag >>> 0);
export function unpackScore(v: number): Pick<Entry, 'tag' | 'floor' | 'sec'> {
  const hi = Math.floor(v / TAG);
  return { tag: v % TAG, floor: Math.floor(hi / SEC), sec: hi % SEC };
}

/** Oynanarak ulaşılabilir mi? Kat başına en az 2,5 sn (en güçlü bot 5 sn'nin altına inmiyor). */
export const plausible = (e: Entry): boolean =>
  Number.isInteger(e.floor) &&
  e.floor >= 1 &&
  e.floor <= MAX_FLOOR &&
  e.sec >= (e.floor - 1) * 2.5 &&
  e.tag > 0 &&
  e.nick.length >= NICK_MIN;

/** Uygunsuz adın yerine numaradan türetilmiş nötr bir ad koyar. */
export const safeNick = (e: Entry): string => (okNick(e.nick) ? e.nick : `AVCI ${e.tag % 10_000}`);

/** Kaydı iki sayacından kurar. null: yarım kalmış, hâlâ yazılıyor ya da oynanarak olamayacak bir sonuç. */
export async function readEntry(read: Read, week: number, n: number): Promise<Entry | null> {
  const score = await read(scoreKey(week, n));
  const nick = score === null ? null : await read(nickKey(week, n));
  if (score === null || nick === null) return null;
  const e: Entry = { nick: cleanNick(unpackNick(nick)), ...unpackScore(score) };
  return plausible(e) ? { ...e, nick: safeNick(e) } : null;
}

export const compare = (a: Entry, b: Entry): number => b.floor - a.floor || a.sec - b.sec;
export const fromRow = ([nick, tag, floor, sec]: Row): Entry => ({ nick, tag, floor, sec });
export const toRow = (e: Entry): Row => [e.nick, e.tag, e.floor, e.sec];

/** Oyuncu başına en iyi sonuç, sıralı. */
export function mergeBest(list: Entry[], add: Entry[], max: number): Entry[] {
  const best = new Map<number, Entry>();
  for (const e of [...list, ...add]) {
    const o = best.get(e.tag);
    if (!o || compare(e, o) < 0) best.set(e.tag, e);
  }
  return [...best.values()].sort(compare).slice(0, max);
}
