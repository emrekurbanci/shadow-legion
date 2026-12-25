import { cleanNick } from '../board/codec';
import { store } from '../portal';
import {
  CHAPTERS,
  GEAR_SLOTS,
  RARITIES,
  TALENTS,
  type GearSlot,
  type QuestStat,
  type TalentId,
} from './data';

export const SAVE_VERSION = 1;

export interface SaveData {
  version: number;
  savedAt: number;
  gold: number;
  souls: number;
  /** Nadirliğe göre adet; kuşanılan her zaman en iyisidir */
  gear: Record<GearSlot, number[]>;
  talents: Record<TalentId, number>;
  chapters: { unlocked: number; selected: number; cleared: boolean[]; best: number[] };
  daily: {
    lastLogin: string;
    streak: number;
    questDay: string;
    progress: Record<QuestStat, number>;
    claimed: boolean[];
  };
  afkSince: number;
  general: boolean;
  /** General hangi bölümün lordu */
  generalOf: number;
  /** Bölüm başına kazanılan mühürler (bit maskesi, SEALS sırası) */
  seals: number[];
  tower: {
    runs: number;
    /** En yüksek kat ve o kata çıkılan saniye */
    best: number;
    bestSec: number;
    /** Bu haftanın rekoru (weekOf numarası ile) */
    week: number;
    weekBest: number;
    weekSec: number;
    /** Tabloya gönderilmiş son sonuç */
    sentWeek: number;
    sentFloor: number;
    sentSec: number;
  };
  /** Sıralama tablosundaki ad (boş = katılmadı) ve cihazın rastgele numarası */
  nick: string;
  tag: number;
  /** Meydan okuma linkinden gelen rakip */
  rival: { nick: string; floor: number };
  stats: { runs: number; wins: number; kills: number };
  /** lang boşsa cihaz dili */
  settings: { lang: string; sfx: boolean; music: boolean };
}

export function newSave(now = Date.now()): SaveData {
  return {
    version: SAVE_VERSION,
    savedAt: 0,
    gold: 0,
    souls: 0,
    gear: {
      weapon: new Array<number>(RARITIES).fill(0),
      armor: new Array<number>(RARITIES).fill(0),
      ring: new Array<number>(RARITIES).fill(0),
    },
    talents: Object.fromEntries(TALENTS.map((t) => [t.id, 0])) as Record<TalentId, number>,
    chapters: { unlocked: 1, selected: 0, cleared: CHAPTERS.map(() => false), best: CHAPTERS.map(() => 0) },
    daily: {
      lastLogin: '',
      streak: 0,
      questDay: '',
      progress: { kills: 0, raised: 0, minibosses: 0 },
      claimed: [false, false, false],
    },
    afkSince: now,
    general: false,
    generalOf: 0,
    seals: CHAPTERS.map(() => 0),
    tower: {
      runs: 0,
      best: 0,
      bestSec: 0,
      week: 0,
      weekBest: 0,
      weekSec: 0,
      sentWeek: 0,
      sentFloor: 0,
      sentSec: 0,
    },
    nick: '',
    tag: 0,
    rival: { nick: '', floor: 0 },
    stats: { runs: 0, wins: 0, kills: 0 },
    settings: { lang: '', sfx: true, music: true },
  };
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Kayıttaki alanları varsayılanın üstüne, yalnızca türü tutuyorsa yazar: eksik/bozuk alan oyunu çökertmez. */
function overlay<T>(base: T, src: unknown): T {
  if (Array.isArray(base)) {
    if (!Array.isArray(src)) return base;
    return base.map((b, i) => (i < src.length ? overlay(b, src[i]) : b)) as T;
  }
  if (isObj(base)) {
    if (!isObj(src)) return base;
    const out: Obj = {};
    for (const k of Object.keys(base))
      out[k] = k in src ? overlay((base as Obj)[k], src[k]) : (base as Obj)[k];
    return out as T;
  }
  if (typeof base === 'number')
    return (typeof src === 'number' && Number.isFinite(src) && src >= 0 ? src : base) as T;
  return (typeof src === typeof base ? src : base) as T;
}

/** Herhangi bir sürümdeki ham kaydı güncel şemaya çevirir; kayıt değilse null. */
export function migrate(raw: unknown, now = Date.now()): SaveData | null {
  if (!isObj(raw) || typeof raw.version !== 'number') return null;
  // Sürüm artınca adımlar buraya: if (raw.version < 2) { ... }
  const s = overlay(newSave(now), raw);
  s.version = SAVE_VERSION;
  // Son bölümü geçmiş oyuncuya, sonradan eklenen bölüm de açılır
  const next = s.chapters.cleared.lastIndexOf(true) + 2;
  s.chapters.unlocked = Math.min(CHAPTERS.length, Math.max(1, next, Math.floor(s.chapters.unlocked)));
  s.chapters.selected = Math.min(s.chapters.unlocked - 1, Math.floor(s.chapters.selected));
  for (const t of TALENTS) s.talents[t.id] = Math.min(t.max, Math.floor(s.talents[t.id]));
  for (const g of GEAR_SLOTS) s.gear[g] = s.gear[g].map(Math.floor);
  s.seals = s.seals.map((m) => Math.floor(m) & 7);
  s.generalOf = Math.min(CHAPTERS.length - 1, Math.floor(s.generalOf));
  s.nick = cleanNick(s.nick);
  s.rival.nick = cleanNick(s.rival.nick);
  return s;
}

export interface Store {
  get(key: string): string | null;
  set(key: string, val: string): void;
}

/** `?sayac=test` denemeleri oyuncunun gerçek kaydına dokunmaz */
const PRE = typeof location !== 'undefined' && /[?&]sayac=test\b/.test(location.search) ? 'test_' : '';
export const webStore: Store = {
  get(k) {
    if (__PORTAL__) return store.get(k);
    try {
      return localStorage.getItem(PRE + k);
    } catch {
      return null;
    }
  },
  set(k, v) {
    if (__PORTAL__) {
      store.set(k, v);
      return;
    }
    try {
      localStorage.setItem(PRE + k, v);
    } catch {
      /* depolama kapalı/dolu: oyun kayıtsız devam eder */
    }
  },
};

export const KEY_MAIN = 'sl_save';
export const KEY_BACKUP = 'sl_save_bak';

function parse(txt: string | null): SaveData | null {
  if (!txt) return null;
  try {
    return migrate(JSON.parse(txt));
  } catch {
    return null;
  }
}

/** M5 öncesi sürümün tek tek anahtarlarını devralır. */
function fromLegacy(st: Store): SaveData {
  const s = newSave();
  s.chapters.best[0] = Number(st.get('sl_best_time')) || 0;
  s.general = st.get('sl_general') === '1';
  // Eskiden Gece Lordu'nu yenmiş oyuncu bölümü yeniden geçmek zorunda kalmasın
  if (s.general || s.chapters.best[0] > 300) {
    s.chapters.cleared[0] = true;
    s.chapters.unlocked = 2;
  }
  return s;
}

export function loadFrom(st: Store): SaveData {
  return parse(st.get(KEY_MAIN)) ?? parse(st.get(KEY_BACKUP)) ?? fromLegacy(st);
}

export function writeTo(st: Store, s: SaveData): void {
  s.savedAt = Date.now();
  // Önce sağlam olan eski kayıt yedeğe, sonra yenisi ana slota
  const old = st.get(KEY_MAIN);
  if (parse(old)) st.set(KEY_BACKUP, old as string);
  st.set(KEY_MAIN, JSON.stringify(s));
}

/** Oyunun tek kayıt nesnesi. */
export let save: SaveData = newSave();
let mirror: ((txt: string) => void) | null = null;

/** Açılışta bir kez. Android'de `nativeTxt` (@capacitor/preferences) daha yeniyse o kullanılır. */
export function initSave(
  nativeTxt: string | null = null,
  onWrite: ((txt: string) => void) | null = null,
): void {
  save = loadFrom(webStore);
  const n = parse(nativeTxt);
  if (n && n.savedAt > save.savedAt) save = n;
  mirror = onWrite;
}

export function persist(): void {
  writeTo(webStore, save);
  mirror?.(JSON.stringify(save));
}
