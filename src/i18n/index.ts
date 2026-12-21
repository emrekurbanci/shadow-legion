import tr from './tr.json';
import en from './en.json';

export type Lang = 'tr' | 'en';
type Dict = Record<string, string>;

const dicts: Record<Lang, Dict> = { tr, en };
let current: Lang = 'en';

/** Cihaz dili Türkçe ise 'tr', değilse 'en'. `?lang=tr|en` ile zorlanabilir. */
export function detectLang(search = '', navLang = ''): Lang {
  const m = /[?&]lang=(tr|en)\b/.exec(search);
  if (m) return m[1] as Lang;
  return navLang.toLowerCase().startsWith('tr') ? 'tr' : 'en';
}

export function initLang(): Lang {
  const search = typeof location !== 'undefined' ? location.search : '';
  const nav = typeof navigator !== 'undefined' ? navigator.language || '' : '';
  current = detectLang(search, nav);
  if (typeof document !== 'undefined') document.documentElement.lang = current;
  return current;
}

export function setLang(l: Lang): void {
  current = l;
}

export function getLang(): Lang {
  return current;
}

export function t(key: string, params?: Record<string, string | number>): string {
  let s = dicts[current][key] ?? dicts.en[key] ?? key;
  if (params) {
    for (const k of Object.keys(params)) s = s.split(`{${k}}`).join(String(params[k]));
  }
  return s;
}

export const dictionaries = dicts;
