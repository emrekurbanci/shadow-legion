import { describe, expect, it } from 'vitest';
import { CHAPTERS, LOGIN, talentCost } from '../../src/meta/data';
import {
  afkGold,
  applyRun,
  buyTalent,
  claimAfk,
  claimLogin,
  claimQuest,
  equipped,
  loginReady,
  merge,
  metaBonus,
  openSoulChest,
  takeGeneral,
} from '../../src/meta/progress';
import { KEY_BACKUP, KEY_MAIN, loadFrom, migrate, newSave, writeTo, type Store } from '../../src/meta/save';
import { World } from '../../src/systems/World';

const mem = (init: Record<string, string> = {}): Store & { d: Record<string, string> } => {
  const d = { ...init };
  return { d, get: (k) => d[k] ?? null, set: (k, v) => void (d[k] = v) };
};
const WIN = { chapter: 0, time: 330, kills: 2800, raised: 90, miniboss: true, won: true };
const DAY = 86_400_000;
const T0 = new Date(2026, 11, 23, 12).getTime();

describe('kayıt', () => {
  it('yazılan geri okunur; ana kayıt bozulursa yedekten döner', () => {
    const st = mem();
    const s = newSave();
    s.gold = 100;
    writeTo(st, s);
    s.gold = 250;
    writeTo(st, s);
    expect(loadFrom(st).gold).toBe(250);
    st.d[KEY_MAIN] = '{bozuk';
    expect(loadFrom(st).gold).toBe(100);
    st.d[KEY_BACKUP] = 'null';
    expect(loadFrom(st).gold).toBe(0);
  });

  it('bozuk ana kayıt sağlam yedeğin üzerine yazılmaz', () => {
    const st = mem();
    const s = newSave();
    s.gold = 7;
    writeTo(st, s);
    writeTo(st, s);
    st.d[KEY_MAIN] = 'x';
    const good = st.d[KEY_BACKUP];
    writeTo(st, loadFrom(st));
    expect(st.d[KEY_BACKUP]).toBe(good);
  });

  it('migrate: eksik, hatalı türde ve sınır dışı alanları düzeltir', () => {
    const s = migrate({
      version: 1,
      gold: 'çok',
      souls: 4,
      talents: { hp: 99 },
      chapters: { unlocked: 50, selected: 9 },
    })!;
    expect(s.gold).toBe(0);
    expect(s.souls).toBe(4);
    expect(s.talents.hp).toBe(10);
    expect(s.talents.dmg).toBe(0);
    expect(s.chapters.unlocked).toBe(CHAPTERS.length);
    expect(s.gear.ring).toHaveLength(5);
    expect(migrate('x')).toBeNull();
  });

  it('M5 öncesi kayıt devralınır: Gece Lordu yenildiyse 2. bölüm açıktır', () => {
    const s = loadFrom(mem({ sl_best_time: '344', sl_general: '1' }));
    expect(s.chapters.best[0]).toBe(344);
    expect(s.general).toBe(true);
    expect(s.chapters.unlocked).toBe(2);
  });
});

describe('ilerleme', () => {
  it('zafer: altın, 3 parça, ruh taşı (yalnızca ilk kez) ve yeni bölüm', () => {
    const s = newSave();
    const a = applyRun(s, WIN, T0);
    expect(a.gold).toBeGreaterThan(400);
    expect(a.items).toHaveLength(3);
    expect(a.souls).toBe(2);
    expect(a.unlocked).toBe(1);
    expect(takeGeneral(s)).toBe(true);
    expect(takeGeneral(s)).toBe(false);
    const b = applyRun(s, WIN, T0);
    expect(b.souls).toBe(0);
    expect(b.unlocked).toBe(-1);
  });

  it('ilk kısa koşu bile en az bir yetenek aldırır', () => {
    const s = newSave();
    applyRun(s, { ...WIN, time: 130, kills: 700, won: false, miniboss: false }, T0);
    expect(buyTalent(s, 'hp')).toBe(true);
    expect(s.gold).toBeGreaterThanOrEqual(0);
    s.gold = talentCost(1) - 1;
    expect(buyTalent(s, 'hp')).toBe(false);
  });

  it('3 parça birleşir; en iyi parça kuşanılır ve koşuya yansır', () => {
    const s = newSave();
    s.gear.weapon[0] = 3;
    expect(merge(s, 'weapon', 0)).toBe(true);
    expect(merge(s, 'weapon', 0)).toBe(false);
    expect(equipped(s, 'weapon')).toBe(1);
    s.gear.armor[2] = 1;
    s.talents.army = 5;
    const base = new World(1);
    const w = new World(1, false, 0, metaBonus(s));
    expect(w.p.maxHp).toBe(base.p.maxHp + 55);
    expect(w.st.armyLimit).toBe(base.st.armyLimit + 10);
    w.step(1 / 60, 0, 0);
    expect(w.heroDmgMul).toBeCloseTo(1.16);
  });

  it('günlük ödül günde bir kez; gün kaçırmak seriyi sıfırlamaz', () => {
    const s = newSave();
    claimLogin(s, T0);
    expect(s.gold).toBe(LOGIN[0].gold);
    expect(loginReady(s, T0 + 3_600_000)).toBe(false);
    expect(loginReady(s, T0 + 3 * DAY)).toBe(true);
    claimLogin(s, T0 + 3 * DAY);
    expect(s.daily.streak).toBe(2);
  });

  it('görev bir kez ödenir, ertesi gün sıfırlanır', () => {
    const s = newSave();
    applyRun(s, WIN, T0);
    const g = s.gold;
    expect(claimQuest(s, 0)).toBe(true);
    expect(claimQuest(s, 0)).toBe(false);
    expect(s.gold).toBeGreaterThan(g);
    applyRun(s, { ...WIN, kills: 5 }, T0 + DAY);
    expect(s.daily.progress.kills).toBe(5);
    expect(s.daily.claimed[0]).toBe(false);
  });

  it('AFK sandığı 8 saatte dolar; saat geri alınırsa altın vermez', () => {
    const s = newSave(T0);
    expect(afkGold(s, T0 + 60_000)).toBe(0);
    expect(afkGold(s, T0 + 100 * 3_600_000)).toBe(afkGold(s, T0 + 8 * 3_600_000));
    expect(afkGold(s, T0 - DAY)).toBe(0);
    expect(claimAfk(s, T0 + DAY)).toBeGreaterThan(0);
    expect(claimAfk(s, T0 + DAY)).toBe(0);
  });

  it('ruh taşı sandığı yetersiz taşla açılmaz', () => {
    const s = newSave();
    expect(openSoulChest(s)).toBeNull();
    s.souls = 3;
    expect(openSoulChest(s)?.rarity).toBe(2);
    expect(s.souls).toBe(0);
  });
});
