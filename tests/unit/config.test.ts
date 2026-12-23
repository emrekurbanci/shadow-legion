import { describe, expect, it } from 'vitest';
import { CARDS, ENEMY_DEFS, ENEMY_INDEX, LIMITS, WAVES, SHADOW_DEFS } from '../../src/config';
import { dictionaries, detectLang, LANGS, setLang, t } from '../../src/i18n';
import { parseParams } from '../../src/params';

describe('config tutarlılığı', () => {
  it('oyunda doğabilen 6 düşman tipi var (yavru ve boss hariç)', () => {
    const spawnable = new Set<string>();
    for (const w of WAVES) for (const k of Object.keys(w.mix)) spawnable.add(k);
    spawnable.add('elite'); // zamanlayıcıyla doğar
    expect([...spawnable].sort()).toEqual(['elite', 'kamikaze', 'ranged', 'runner', 'splitter', 'tank']);
  });

  it('dalgalar geçerli tipleri kullanır ve zamana göre artar', () => {
    let prevFrom = -1;
    let prevRate = 0;
    for (const w of WAVES) {
      expect(w.from).toBeGreaterThan(prevFrom);
      expect(w.rate).toBeGreaterThanOrEqual(prevRate);
      for (const k of Object.keys(w.mix)) expect(ENEMY_INDEX[k]).toBeDefined();
      prevFrom = w.from;
      prevRate = w.rate;
    }
  });

  it('bölünen düşmanın yavrusu tanımlı; gölge türleri geçerli', () => {
    for (const d of ENEMY_DEFS) {
      if (d.split) expect(ENEMY_INDEX[d.split.child]).toBeDefined();
      expect(SHADOW_DEFS[d.shadow]).toBeDefined();
    }
  });

  it('limitler plan ile uyumlu (300 düşman, 80 gölge)', () => {
    expect(LIMITS.enemies).toBe(300);
    expect(LIMITS.shadows).toBe(80);
  });
});

describe('i18n', () => {
  const ph = (x: string): string[] => (x.match(/\{\w+\}/g) ?? []).sort();

  it.each(LANGS)('%s: tüm anahtarlar ve {parametreler} İngilizceyle aynı', (l) => {
    const d = dictionaries[l];
    expect(Object.keys(d).sort()).toEqual(Object.keys(dictionaries.en).sort());
    for (const [k, v] of Object.entries(dictionaries.en)) {
      expect(d[k], `${l} ${k}`).toBeTruthy();
      expect(ph(d[k]), `${l} ${k}`).toEqual(ph(v));
    }
  });

  it('her kartın adı ve açıklaması var', () => {
    for (const c of CARDS) {
      expect(dictionaries.en[`card.${c.id}.name`]).toBeTruthy();
      expect(dictionaries.en[`card.${c.id}.desc`]).toBeTruthy();
    }
  });

  it('dil önceliği: ?lang, oyuncu seçimi, cihaz dili, İngilizce', () => {
    expect(detectLang('', 'tr-TR')).toBe('tr');
    expect(detectLang('', 'zh-CN')).toBe('zh');
    expect(detectLang('', 'de')).toBe('en');
    expect(detectLang('', 'tr-TR', 'ja')).toBe('ja');
    expect(detectLang('?lang=ko', 'tr-TR', 'ja')).toBe('ko');
    expect(detectLang('?lang=xx', 'hi-IN')).toBe('hi');
  });

  it('t() parametre değiştirir', () => {
    setLang('en');
    expect(t('menu.best', { t: '1:23' })).toBe('Best time: 1:23');
    setLang('tr');
    expect(t('hud.legion', { n: 50 })).toBe('LEJYON 50!');
    expect(t('olmayan.anahtar')).toBe('olmayan.anahtar');
  });
});

describe('params', () => {
  it('bot autostart içerir; seed sayıya çevrilir', () => {
    const p = parseParams('?bot=1&seed=42');
    expect(p.bot).toBe(true);
    expect(p.autostart).toBe(true);
    expect(p.seed).toBe(42);
    expect(parseParams('').bot).toBe(false);
    expect(parseParams('?seed=abc').seed).toBeUndefined();
  });
});
