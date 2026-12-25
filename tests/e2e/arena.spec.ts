import { expect, test, type ConsoleMessage, type Page } from '@playwright/test';

interface SFA {
  world: { t: number; kills: number; enemies: { count: number }; p: { x: number; hp: number } };
  run: { state: string; hero: { model?: unknown } };
}
const real = (m: ConsoleMessage): boolean =>
  m.type() === 'error' && !/GL Driver Message|GPU stall|favicon/i.test(m.text());

const later = (page: Page, t: number): Promise<unknown> =>
  // Yazılımla çizen CI makinesi yavaş: süre değil, ilerleme beklenir
  page.waitForFunction((min) => ((window as unknown as { __SFA?: SFA }).__SFA?.world.t ?? 0) > min, t, {
    timeout: 100_000,
  });
const active = (page: Page, k: string): Promise<unknown> =>
  page.waitForFunction(`window.__GAME?.scene.isActive("${k}")`, undefined, { timeout: 60_000 });
const watch = (page: Page): string[] => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => real(m) && errors.push(m.text()));
  return errors;
};
/** Kaydı hazırlar; silahını seçmiş sayılır (seçim ekranının kendi testi var). */
const keep = (page: Page, save: { gear?: object } & Record<string, unknown>): Promise<unknown> =>
  page.addInitScript(
    (s) => {
      if (!localStorage.getItem('sfa_save')) localStorage.setItem('sfa_save', s);
    },
    JSON.stringify({ ...save, gear: { armed: true, ...save.gear } }),
  );

test('Shadowfall Arena: yeni gelen doğrudan dövüşe girer, dünya ilk hareketi bekler; bot dövüşür', async ({
  page,
}) => {
  test.setTimeout(240_000);
  const errors = watch(page);
  await page.goto('./arena/?debug=1&lang=tr');
  await active(page, 'Run');
  await page.waitForTimeout(1200);
  expect(await page.evaluate('({ hold: __SFA.run.hold, t: __SFA.world.t })')).toEqual({ hold: true, t: 0 });
  await page.keyboard.down('d');
  await later(page, 0.3);
  await page.keyboard.up('d');
  const a = await page.evaluate(() => {
    const s = (window as unknown as { __SFA: SFA }).__SFA;
    return { x: s.world.p.x, hero3d: !!s.run.hero.model };
  });
  expect(a.x).toBeGreaterThan(5);
  expect(a.hero3d).toBe(true);

  await page.goto('./arena/?bot=1&seed=7&t=95&lang=en');
  await later(page, 96.5);
  const b = await page.evaluate(() => {
    const { world: w } = (window as unknown as { __SFA: SFA }).__SFA;
    return { t: w.t, x: w.p.x };
  });
  expect(b.t).toBeGreaterThan(96.5);
  expect(Number.isFinite(b.x)).toBe(true);
  expect(errors).toEqual([]);
});

test('Shadowfall Arena: ilk koşudan sonra film oynar, sonuçta hedefler görünür', async ({ page }) => {
  test.setTimeout(200_000);
  const errors = watch(page);
  await keep(page, { runs: 1, best: { t: 95, kills: 210, lv: 9, combo: 40 } });
  await page.goto('./arena/?debug=1&lang=tr');
  await active(page, 'Menu');
  await page.waitForTimeout(800);
  await page.keyboard.press('Enter');
  await active(page, 'Modes');
  await page.waitForTimeout(600);
  // Yeni mod (Açık Dünya) seçili gelir; altındaki Hayatta Kal
  for (const k of ['ArrowDown', 'Enter']) await page.keyboard.press(k);
  await active(page, 'Story');
  await page.waitForTimeout(1500);
  await page.keyboard.press('Enter');
  await active(page, 'Run');
  await later(page, 0.3);
  // Oyuncu düşer: sonuç ekranı açılır, koşu kayda işlenir
  await page.evaluate('__SFA.world.t = 152; __SFA.world.p.inv = 0; __SFA.world.p.hp = -1;');
  await active(page, 'Results');
  await page.waitForTimeout(1500);
  const s = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem('sfa_save') ?? '{}') as {
        film: boolean;
        runs: number;
        goals: string[];
      },
  );
  expect([s.film, s.runs]).toEqual([true, 2]);
  expect(s.goals).toEqual(expect.arrayContaining(['time60', 'kills150', 'time150']));
  for (const k of ['Souls', 'Goals', 'Forge', 'Bag', 'Wardrobe']) {
    await page.evaluate(`__GAME.scene.getScenes(true)[0].scene.start('${k}')`);
    await active(page, k);
    await page.waitForTimeout(500);
  }
  expect(errors).toEqual([]);
});

test('Shadowfall Arena: savaş seçimi, bahçede 3 Dakika başlar', async ({ page }) => {
  test.setTimeout(200_000);
  const errors = watch(page);
  await keep(page, { film: true, runs: 4, best: { t: 40 } });
  await page.goto('./arena/?debug=1&lang=tr');
  await active(page, 'Menu');
  await page.waitForTimeout(800);
  await page.keyboard.press('Enter');
  await active(page, 'Modes');
  await page.waitForTimeout(500);
  // Bahçeyle açılır; bir sağdaki kilitli yer (Gök Tapınağı) başlatmaz
  for (const k of ['ArrowDown', 'ArrowRight', 'Enter']) await page.keyboard.press(k);
  await page.waitForTimeout(600);
  expect(await page.evaluate('window.__GAME.scene.isActive("Modes")')).toBe(true);
  for (const k of ['ArrowLeft', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter']) await page.keyboard.press(k);
  await active(page, 'Run');
  const got = await page.evaluate('({ place: __SFA.run.place.id, mode: __SFA.world.mode })');
  expect(got).toEqual({ place: 'garden', mode: 'fury' });
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('sfa_save') ?? '{}') as object);
  expect(kept).toMatchObject({ arena: 'garden', mode: 'fury', runs: 4 });
  expect(errors).toEqual([]);
});

test('Shadowfall Arena: Günün Savaşı kendi yeri ve kurallarıyla başlar', async ({ page }) => {
  test.setTimeout(200_000);
  const errors = watch(page);
  await keep(page, { film: true, runs: 4, best: { t: 40 } });
  await page.goto('./arena/?debug=1&lang=tr');
  await active(page, 'Menu');
  await page.waitForTimeout(800);
  await page.keyboard.press('Enter');
  await active(page, 'Modes');
  await page.waitForTimeout(500);
  for (const k of ['ArrowDown', 'ArrowDown', 'Enter']) await page.keyboard.press(k);
  await active(page, 'Run');
  const got = await page.evaluate(
    '({ day: __SFA.run.day.arena === __SFA.run.place.id, cards: __SFA.world.picks.reduce((a, b) => a + b, 0) })',
  );
  expect(got).toEqual({ day: true, cards: 2 });
  expect(errors).toEqual([]);
});

test('Shadowfall Arena: Açık Dünya kampta başlar, avlanan güç kayda geçer, diyar değişir', async ({
  page,
}) => {
  test.setTimeout(240_000);
  const errors = watch(page);
  await keep(page, { film: true, runs: 4, best: { t: 40 } });
  await page.goto('./arena/?debug=1&lang=tr');
  await active(page, 'Menu');
  await page.waitForTimeout(800);
  await page.keyboard.press('Enter');
  await active(page, 'Modes');
  await page.waitForTimeout(500);
  await page.keyboard.press('Enter');
  await active(page, 'Run');
  await later(page, 0.5);
  const at = await page.evaluate(
    '({ mode: __SFA.world.mode, biome: __SFA.world.land.biome.id, haven: __SFA.world.land.haven, n: __SFA.world.enemies.count > 5 })',
  );
  expect(at).toEqual({ mode: 'hunt', biome: 'garden', haven: true, n: true });
  // Güç alır, ikinci diyarı açar, kapıdan geçer
  await page.evaluate('__SFA.world.feed(0, 500); __SFA.world.hunt.top = 2; __SFA.run.travel(2);');
  await page.waitForFunction('__SFA.run.state === "play" && __SFA.world.land.tier === 2', undefined, {
    timeout: 60_000,
  });
  await page.waitForTimeout(1500);
  await page.keyboard.press('q');
  await page.keyboard.press('p');
  await page.waitForTimeout(600);
  const kept = await page.evaluate(
    () =>
      (JSON.parse(localStorage.getItem('sfa_save') ?? '{}') as { hunt: { at: number; sl: number[] } }).hunt,
  );
  expect(kept.at).toBe(2);
  expect(kept.sl[0]).toBeGreaterThan(3);
  await page.evaluate('__SFA.run.quit()');
  await active(page, 'Results');
  await page.waitForTimeout(1200);
  expect(errors).toEqual([]);
});

test('Shadowfall Arena: düşen eşya kuşanılıp kayda geçer; çantada üçü birleşir', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = watch(page);
  const three = ['moon', 'fang', 'storm'].map((id) => ({ id, r: 1, a: ['dmg'] }));
  await keep(page, { film: true, runs: 4, gold: 900, best: { t: 40 }, mode: 'war', gear: { list: three } });
  await page.goto('./arena/?debug=1&lang=tr');
  await active(page, 'Menu');
  await page.evaluate("__GAME.scene.getScenes(true)[0].scene.start('Run', {})");
  await active(page, 'Run');
  await later(page, 0.3);
  await page.evaluate('__SFA.world.loose(__SFA.world.p.x + 40, __SFA.world.p.y, "boss")');
  await page.waitForFunction('__SFA.world.loot.length === 1', undefined, { timeout: 60_000 });
  type Bag = { list: { r: number }[]; worn: ({ id: string } | null)[]; got: number; fused: number };
  const bag = (): Promise<Bag> =>
    page.evaluate(() => (JSON.parse(localStorage.getItem('sfa_save') ?? '{}') as { gear: Bag }).gear);
  expect((await bag()).got).toBe(1);
  expect((await bag()).worn.filter(Boolean)).toHaveLength(1);
  await page.evaluate('__SFA.run.quit()');
  await active(page, 'Results');
  await page.waitForTimeout(800);
  await page.evaluate("__GAME.scene.getScenes(true)[0].scene.start('Bag', {})");
  await active(page, 'Bag');
  await page.waitForTimeout(800);
  await page.evaluate("__GAME.scene.getScene('Bag').fuseAll()");
  await page.waitForTimeout(2500);
  const b = await bag();
  expect(b.fused).toBe(1);
  expect(b.list.every((q) => q.r !== 1) || b.worn.some((q) => q !== null)).toBe(true);
  expect(errors).toEqual([]);
});

test('Shadowfall Arena: ilk koşudan sonra silah seçilir, seçilen kuşanılır ve elde görünür', async ({
  page,
}) => {
  test.setTimeout(200_000);
  const errors = watch(page);
  await keep(page, { film: true, runs: 1, best: { t: 40 }, gear: { armed: false } });
  await page.goto('./arena/?debug=1&lang=tr');
  await active(page, 'Armory');
  await page.waitForTimeout(1200);
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction('__GAME.scene.getScene("Armory").at === 1', undefined, { timeout: 60_000 });
  // Enter ancak ekran oturunca dinlenir; yavaş makinede süreye bağlı kalmasın
  await page.evaluate('__GAME.scene.getScene("Armory").take()');
  await active(page, 'Menu');
  const gear = await page.evaluate(
    () => (JSON.parse(localStorage.getItem('sfa_save') ?? '{}') as { gear: object }).gear,
  );
  expect(gear).toMatchObject({ armed: true, worn: [{ id: 'reap', r: 1 }, null, null, null] });
  await page.waitForTimeout(500);
  await page.evaluate("__GAME.scene.getScenes(true)[0].scene.start('Run', {})");
  await active(page, 'Run');
  await later(page, 0.3);
  expect(await page.evaluate('__SFA.run.hero.model.arm')).toBe('reap');
  expect(errors).toEqual([]);
});

test('Shadowfall Arena: yokken gölgenin avladığı altın ve eşya bir kez alınır', async ({ page }) => {
  test.setTimeout(200_000);
  const errors = watch(page);
  const left = Date.now() - 9 * 3_600_000;
  // `stat` olmazsa eski kayıt sanılır, geçilmiş hedeflerin altını da gelir
  const stat = { bosses: 1 };
  await keep(page, { film: true, runs: 6, best: { t: 300 }, gold: 100, souls: { witch: 1 }, stat, left });
  await page.goto('./arena/?debug=1&lang=tr');
  await active(page, 'Menu');
  await page.waitForTimeout(1500);
  expect(await page.evaluate('__GAME.scene.getScene("Menu").back !== null')).toBe(true);
  await page.keyboard.press('Enter');
  await page.waitForFunction(
    () => (JSON.parse(localStorage.getItem('sfa_save') ?? '{}') as { gold: number }).gold > 100,
    undefined,
    { timeout: 60_000 },
  );
  const s = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem('sfa_save') ?? '{}') as {
        gold: number;
        gear: { worn: unknown[]; list: unknown[] };
      },
  );
  // Sekiz saat × saatlik altın (taban 12 + rekor 300 sn + bir ruh seviyesi)
  expect(s.gold).toBe(100 + 8 * 75);
  expect(s.gear.worn.filter(Boolean).length + s.gear.list.length).toBe(1);
  await page.reload();
  await active(page, 'Menu');
  await page.waitForTimeout(800);
  expect(await page.evaluate('__GAME.scene.getScene("Menu").back')).toBeNull();
  expect(errors).toEqual([]);
});
