import en from './en.json';
import es from './es.json';
import fr from './fr.json';
import hi from './hi.json';
import it from './it.json';
import ja from './ja.json';
import ko from './ko.json';
import tr from './tr.json';
import zh from './zh.json';

type Dict = Record<string, string>;
export const dicts = { en, tr, es, it, fr, zh, ja, ko, hi } satisfies Record<string, Dict>;
export type Lang = keyof typeof dicts;
export const LANGS = Object.keys(dicts) as Lang[];
export const LANG_NAMES: Record<Lang, string> = {
  en: 'English',
  tr: 'Türkçe',
  es: 'Español',
  it: 'Italiano',
  fr: 'Français',
  zh: '中文',
  ja: '日本語',
  ko: '한국어',
  hi: 'हिन्दी',
};

let cur: Lang = 'en';
const known = (s: string): Lang | null => ((LANGS as string[]).includes(s) ? (s as Lang) : null);

/** Öncelik: link → oyuncunun seçtiği → cihaz dili → İngilizce */
export const pickLang = (link: string, saved: string, device: string): Lang =>
  known(link) ?? known(saved) ?? known(device.toLowerCase().split(/[-_]/)[0]) ?? 'en';

export function setLang(l: Lang): void {
  cur = l;
  if (typeof document !== 'undefined') document.documentElement.lang = l === 'zh' ? 'zh-Hans' : l;
}
export const getLang = (): Lang => cur;
/** Kelimeler boşlukla ayrılmaz: satır harf harf bölünmeli */
export const noSpaces = (): boolean => cur === 'zh' || cur === 'ja';
export const latin = (): boolean => !['zh', 'ja', 'ko', 'hi'].includes(cur);

export function t(key: string, p?: Record<string, string | number>): string {
  let s = (dicts[cur] as Dict)[key] ?? (dicts.en as Dict)[key] ?? key;
  if (p) for (const k of Object.keys(p)) s = s.split(`{${k}}`).join(String(p[k]));
  return s;
}
