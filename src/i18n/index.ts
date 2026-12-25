import tr from './tr.json';
import en from './en.json';
import es from './es.json';
import it from './it.json';
import fr from './fr.json';
import zh from './zh.json';
import ja from './ja.json';
import ko from './ko.json';
import hi from './hi.json';
import { portal } from '../portal';

type Dict = Record<string, string>;
const dicts = { en, tr, es, it, fr, zh, ja, ko, hi } satisfies Record<string, Dict>;
export type Lang = keyof typeof dicts;
export const LANGS = Object.keys(dicts) as Lang[];
/** Dilin kendi adı (ayarlar ekranı) */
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

let current: Lang = 'en';

const known = (s: string): Lang | null => (LANGS.includes(s as Lang) ? (s as Lang) : null);

/** Öncelik: `?lang=` → oyuncunun seçtiği → cihaz dili → İngilizce. */
export function detectLang(search = '', navLang = '', saved = ''): Lang {
  const m = /[?&]lang=(\w+)/.exec(search);
  return known(m?.[1] ?? '') ?? known(saved) ?? known(navLang.toLowerCase().split(/[-_]/)[0]) ?? 'en';
}

export function initLang(saved = ''): Lang {
  const search = typeof location !== 'undefined' ? location.search : '';
  const nav = portal.lang || (typeof navigator !== 'undefined' ? navigator.language || '' : '');
  setLang(detectLang(search, nav, saved));
  return current;
}

export function setLang(l: Lang): void {
  current = l;
  if (typeof document !== 'undefined') {
    // Çince/Japonca ortak karakterlerin doğru biçimi bu özniteliğe bakar
    document.documentElement.lang = l === 'zh' ? 'zh-Hans' : l;
    document.title = t('game.title');
  }
}

export function getLang(): Lang {
  return current;
}

/** Kelimeler boşlukla ayrılmaz: satır harf harf bölünmeli */
export const noSpaces = (): boolean => current === 'zh' || current === 'ja';
export const latin = (): boolean => !['zh', 'ja', 'ko', 'hi'].includes(current);

export function t(key: string, params?: Record<string, string | number>): string {
  let s = (dicts[current] as Dict)[key] ?? (dicts.en as Dict)[key] ?? key;
  if (params) {
    for (const k of Object.keys(params)) s = s.split(`{${k}}`).join(String(params[k]));
  }
  return s;
}

export const dictionaries: Record<Lang, Dict> = dicts;
