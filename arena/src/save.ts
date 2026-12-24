import { ARENA_IDS, type ArenaId } from './arenas';
import { FORGE, type ForgeId } from './config';
import { MODE_IDS, type ModeId } from './modes';
import { NO_FORGE, type ForgeLevels } from './sim/stats';

export interface Save {
  v: 1;
  gold: number;
  forge: ForgeLevels;
  best: { t: number; kills: number; lv: number; combo: number };
  runs: number;
  /** Kızıl Kral kaç kez yenildi */
  champ: number;
  /** Boşsa cihaz dili */
  lang: string;
  sfx: boolean;
  music: boolean;
  shake: boolean;
  /** Cihaz yavaşsa inilen en yüksek çözünürlük katsayısı (0 = sınır yok) */
  maxK: number;
  /** Açılış filmi izlendi mi */
  film: boolean;
  /** Son seçilen yer ('' = henüz seçmedi) ve mod */
  arena: ArenaId | '';
  mode: ModeId;
  /** Öteki modların rekorları: devrilen boss (ve sonuncusunun devrildiği an), 3 dakikada leş */
  rec: { boss: { n: number; t: number }; fury: number };
}

export const newSave = (): Save => ({
  v: 1,
  gold: 0,
  forge: { ...NO_FORGE },
  best: { t: 0, kills: 0, lv: 0, combo: 0 },
  runs: 0,
  champ: 0,
  lang: '',
  sfx: true,
  music: true,
  shake: true,
  maxK: 0,
  film: false,
  arena: '',
  mode: 'war',
  rec: { boss: { n: 0, t: 0 }, fury: 0 },
});

const KEY = 'sfa_save';

/** Eksik ya da bozuk alan oyunu düşürmez: yalnızca türü tutan değer alınır. */
export function parseSave(txt: string | null): Save {
  const s = newSave();
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(txt ?? '') as Record<string, unknown>;
  } catch {
    return s;
  }
  if (typeof raw !== 'object' || raw === null) return s;
  const num = (v: unknown, d: number): number =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : d;
  s.gold = Math.floor(num(raw.gold, 0));
  s.runs = Math.floor(num(raw.runs, 0));
  s.champ = Math.floor(num(raw.champ, 0));
  s.maxK = num(raw.maxK, 0);
  const f = (raw.forge ?? {}) as Record<string, unknown>;
  for (const d of FORGE) s.forge[d.id] = Math.min(d.max, Math.floor(num(f[d.id], 0)));
  const b = (raw.best ?? {}) as Record<string, unknown>;
  for (const k of ['t', 'kills', 'lv', 'combo'] as const) s.best[k] = num(b[k], 0);
  if (typeof raw.lang === 'string') s.lang = raw.lang;
  for (const k of ['sfx', 'music', 'shake', 'film'] as const)
    if (typeof raw[k] === 'boolean') s[k] = raw[k] as boolean;
  s.arena = ARENA_IDS.find((a) => a === raw.arena) ?? s.arena;
  s.mode = MODE_IDS.find((m) => m === raw.mode) ?? s.mode;
  const r = (raw.rec ?? {}) as Record<string, unknown>;
  const rb = (r.boss ?? {}) as Record<string, unknown>;
  s.rec = { boss: { n: Math.floor(num(rb.n, 0)), t: num(rb.t, 0) }, fury: Math.floor(num(r.fury, 0)) };
  return s;
}

function read(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export const save: Save = parseSave(read());

export function persist(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    /* depolama kapalı: oyun kayıtsız sürer */
  }
}

export interface RunResult {
  t: number;
  kills: number;
  lv: number;
  combo: number;
  gold: number;
  champion: boolean;
  mode: ModeId;
  /** Boss Yarışı: devrilen boss ve sonuncusunun devrildiği an */
  bosses: number;
  bossT: number;
  /** 3 Dakika tamamlandı mı */
  done: boolean;
}

/** Koşuyu kayda işler; yeni rekor mu döner. */
export function settle(s: Save, r: RunResult): boolean {
  if (r.mode !== 'war') {
    s.runs++;
    s.gold += r.gold;
    if (r.mode === 'fury') {
      const old = s.rec.fury;
      s.rec.fury = Math.max(old, r.kills);
      return old > 0 && r.kills > old;
    }
    const old = s.rec.boss;
    const better = r.bosses > old.n || (r.bosses > 0 && r.bosses === old.n && r.bossT < old.t);
    if (better) s.rec.boss = { n: r.bosses, t: r.bossT };
    return better && old.n > 0;
  }
  const record = r.t > s.best.t && s.runs > 0;
  s.runs++;
  s.gold += r.gold;
  if (r.champion) s.champ++;
  s.best.t = Math.max(s.best.t, r.t);
  s.best.kills = Math.max(s.best.kills, r.kills);
  s.best.lv = Math.max(s.best.lv, r.lv);
  s.best.combo = Math.max(s.best.combo, r.combo);
  return record;
}

export type { ForgeId };
