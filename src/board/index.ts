import { LIVE_HOST } from '../telemetry';
import { COUNTER_API } from '../telemetry/keys';
import { persist, save } from '../meta/save';
import {
  BOARD_FILE,
  BOARD_NS,
  BOARD_NS_TEST,
  cleanNick,
  compare,
  fromRow,
  MAX_FLOOR,
  mergeBest,
  nickKey,
  okNick,
  packNick,
  packScore,
  plausible,
  scoreKey,
  seqKey,
  unpackNick,
  unpackScore,
  weekOf,
  type BoardData,
  type Entry,
} from './codec';

/** GitHub'daki saatlik görevin yazdığı tablo (herkese açık) */
const FILE_URL = `https://raw.githubusercontent.com/emrekurbanci/shadow-legion/stats/${BOARD_FILE}`;
/** Dosyaya henüz girmemiş en yeni kaç sonuç doğrudan okunur (servisin istek sınırını aşmasın) */
const TAIL = 6;

const search = typeof location === 'undefined' ? '' : location.search;
const host = typeof location === 'undefined' ? '' : location.hostname;
export const boardTest = new URLSearchParams(search).get('sayac') === 'test';
/** Tablo yalnızca oyunun kendi web adresinde çalışır; portallarda ve Android'de gizlidir. */
export const boardOn = host === LIVE_HOST || (boardTest && host === 'localhost');
const ns = boardTest ? BOARD_NS_TEST : BOARD_NS;

async function get(url: string): Promise<unknown> {
  const c = new AbortController();
  const timer = setTimeout(() => c.abort(), 8000);
  try {
    const r = await fetch(url, {
      signal: c.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
    });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}

async function counter(path: string): Promise<number | null> {
  const j = (await get(`${COUNTER_API}/${path}`)) as { value?: unknown } | null;
  return j === null ? null : Number(j.value);
}

export interface BoardView {
  week: Entry[];
  all: Entry[];
  prev: Entry[];
}

const view = (d: BoardData, fresh: Entry[], week: number): BoardView => {
  // Dosya geçen haftadan kaldıysa (yeni haftada henüz güncellenmedi) onun birincileri "geçen hafta"dır
  const stale = d.week < week;
  return {
    week: mergeBest(stale ? [] : d.top.map(fromRow), fresh, 300),
    all: mergeBest(d.all.map(fromRow), fresh, 100),
    prev: (stale ? (d.week === week - 1 ? d.top.slice(0, 10) : []) : d.prev).map(fromRow),
  };
};

/** Tabloyu getirir: GitHub'daki dosya + son bir saatte eklenen en yeni sonuçlar. Ulaşılamazsa null. */
export async function loadBoard(now = Date.now()): Promise<BoardView | null> {
  const week = weekOf(now);
  const d: BoardData = { week, last: 0, top: [], prev: [], all: [] };
  let ok = false;
  try {
    // Deneme tablosu yalnızca yeni sonuçlardan oluşur
    if (!boardTest) Object.assign(d, (await get(FILE_URL)) as BoardData | null);
    ok = true;
  } catch {
    /* dosyaya ulaşılamadı: yeni sonuçlar yine de denenir */
  }
  const fresh: Entry[] = [];
  try {
    const seq = (await counter(`get/${ns}/${seqKey(week)}`)) ?? 0;
    const from = d.week === week ? d.last : 0;
    for (let n = seq; n > Math.max(from, seq - TAIL); n--) {
      const [score, nick] = await Promise.all([
        counter(`get/${ns}/${scoreKey(week, n)}`),
        counter(`get/${ns}/${nickKey(week, n)}`),
      ]);
      if (score === null || nick === null) continue;
      const e: Entry = { nick: cleanNick(unpackNick(nick)), ...unpackScore(score) };
      if (plausible(e) && okNick(e.nick)) fresh.push(e);
    }
    ok = true;
  } catch {
    /* sayaç servisine ulaşılamadı: dosyadaki hâli gösterilir */
  }
  return ok ? view(d, fresh, week) : null;
}

/** Oyuncunun bu haftaki sonucu (kuleye hiç çıkmadıysa null). Göndermemiş olsa da kendi listesinde görünür. */
export function myEntry(kind: 'week' | 'all', now = Date.now()): Entry | null {
  const t = save.tower;
  const me = { nick: save.nick, tag: save.tag };
  if (kind === 'all') return t.best > 0 ? { ...me, floor: t.best, sec: t.bestSec } : null;
  return t.week === weekOf(now) && t.weekBest > 0 ? { ...me, floor: t.weekBest, sec: t.weekSec } : null;
}

/** Listeye kendi satırını katar; sırasını (0'dan) da verir. */
export function withMe(list: Entry[], me: Entry | null): { list: Entry[]; at: number } {
  if (!me) return { list, at: -1 };
  // Tablodaki eski sonucum yerine güncel olanı
  const out = [...list.filter((e) => e.tag !== me.tag), me].sort(compare);
  return { list: out, at: out.indexOf(me) };
}

/** Adı kaydeder; ilk kez katılıyorsa rastgele oyuncu numarası üretir. */
export function setNick(nick: string): boolean {
  const n = cleanNick(nick);
  if (!okNick(n)) return false;
  save.nick = n;
  if (save.tag === 0) save.tag = 1 + Math.floor(Math.random() * (2 ** 32 - 1));
  // Yeni ad tabloya da geçsin
  save.tower.sentWeek = 0;
  persist();
  return true;
}

let sending: Promise<boolean> | null = null;

/** Bu haftanın rekoru tabloda yoksa gönderir. Adını yazmamış oyuncudan hiçbir şey gitmez. */
export function submitBest(now = Date.now()): Promise<boolean> {
  const t = save.tower;
  const me = myEntry('week', now);
  if (!boardOn || !me || !okNick(me.nick) || !plausible(me)) return Promise.resolve(false);
  const sent = { ...me, floor: t.sentFloor, sec: t.sentSec };
  if (t.sentWeek === t.week && compare(sent, me) <= 0) return Promise.resolve(true);
  sending ??= (async () => {
    try {
      const n = await counter(`hit/${ns}/${seqKey(t.week)}`);
      if (!n) return false;
      // Önce ad, sonra skor: skor varsa kayıt tamamdır
      const put = (key: string, v: number): Promise<unknown> =>
        get(`${COUNTER_API}/create/${ns}/${key}?initializer=${v}`);
      await put(nickKey(t.week, n), packNick(me.nick));
      await put(scoreKey(t.week, n), packScore(me));
      t.sentWeek = t.week;
      t.sentFloor = me.floor;
      t.sentSec = me.sec;
      persist();
      return true;
    } catch {
      return false; // sonraki açılışta yeniden denenir
    } finally {
      sending = null;
    }
  })();
  return sending;
}

// ---------- Meydan okuma ----------
/** `?rakip=EMRE.17`: geçerliyse kayda alınır, geçilene ya da yenisi gelene kadar durur. */
export function readRival(q = search): void {
  const m = /^(.{2,10})\.(\d{1,3})$/.exec(new URLSearchParams(q).get('rakip') ?? '');
  if (!m) return;
  const nick = cleanNick(m[1]);
  const floor = Number(m[2]);
  // Kendi linklerimiz adı zaten sade yazar; başka biçimde gelen link uydurmadır
  if (nick !== m[1] || !okNick(nick) || floor < 1 || floor > MAX_FLOOR || nick === save.nick) return;
  // Zaten geçilmişse (link yenilenince) yeniden sorma
  if (floor < save.tower.best) return;
  save.rival = { nick, floor };
  persist();
}

export function challengeUrl(floor: number): string {
  const nick = save.nick ? `&rakip=${encodeURIComponent(save.nick)}.${floor}` : '';
  return `https://${LIVE_HOST}/shadow-legion/?k=meydan${nick}`;
}
