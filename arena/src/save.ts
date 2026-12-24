import { FORGE, type ForgeId } from './config';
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
  /** Açılış hikâyesi izlendi mi */
  seen: boolean;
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
  seen: false,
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
  for (const k of ['sfx', 'music', 'shake', 'seen'] as const)
    if (typeof raw[k] === 'boolean') s[k] = raw[k] as boolean;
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
}

/** Koşuyu kayda işler; yeni rekor mu döner. */
export function settle(s: Save, r: RunResult): boolean {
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
