import { expect, test, type ConsoleMessage } from '@playwright/test';

interface SFA {
  world: { t: number; kills: number; enemies: { count: number }; p: { x: number; hp: number } };
  run: { state: string; hero: { model?: unknown } };
}
const real = (m: ConsoleMessage): boolean =>
  m.type() === 'error' && !/GL Driver Message|GPU stall|favicon/i.test(m.text());

test('Shadowfall Arena: menü açılır, koşu başlar, bot dövüşür', async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => real(m) && errors.push(m.text()));

  await page.goto('./arena/?debug=1&lang=tr');
  await page.waitForFunction(
    () =>
      (window as unknown as { __GAME?: { scene: { isActive(k: string): boolean } } }).__GAME?.scene.isActive(
        'Menu',
      ),
    undefined,
    { timeout: 60_000 },
  );
  await page.waitForTimeout(800);
  await page.keyboard.press('Enter');
  // İlk koşudan önce açılış filmi oynar; Enter geçer
  await page.waitForTimeout(1500);
  await page.keyboard.press('Enter');
  const later = (t: number): Promise<unknown> =>
    page.waitForFunction((min) => ((window as unknown as { __SFA?: SFA }).__SFA?.world.t ?? 0) > min, t, {
      timeout: 100_000,
    });
  // Yazılımla çizen CI makinesi yavaş: süre değil, ilerleme beklenir
  await later(0.3);
  const a = await page.evaluate(() => {
    const s = (window as unknown as { __SFA: SFA }).__SFA;
    return { t: s.world.t, hero3d: !!s.run.hero.model };
  });
  expect(a.t).toBeGreaterThan(0.3);
  expect(a.hero3d).toBe(true);
  const film = await page.evaluate(
    () => JSON.parse(localStorage.getItem('sfa_save') ?? '{}') as { film?: boolean },
  );
  expect(film.film).toBe(true);

  await page.goto('./arena/?bot=1&seed=7&t=95&lang=en');
  await later(96.5);
  const b = await page.evaluate(() => {
    const { world: w } = (window as unknown as { __SFA: SFA }).__SFA;
    return { t: w.t, x: w.p.x };
  });
  expect(b.t).toBeGreaterThan(96.5);
  expect(Number.isFinite(b.x)).toBe(true);
  expect(errors).toEqual([]);
});

test('Shadowfall Arena: savaş seçimi, bahçede 3 Dakika başlar', async ({ page }) => {
  test.setTimeout(200_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => real(m) && errors.push(m.text()));
  await page.addInitScript(() => {
    if (!localStorage.getItem('sfa_save'))
      localStorage.setItem('sfa_save', JSON.stringify({ film: true, runs: 2, best: { t: 40 } }));
  });
  const active = (k: string): Promise<unknown> =>
    page.waitForFunction(`window.__GAME?.scene.isActive("${k}")`, undefined, { timeout: 60_000 });
  await page.goto('./arena/?debug=1&lang=tr');
  await active('Menu');
  await page.waitForTimeout(800);
  await page.keyboard.press('Enter');
  await active('Modes');
  await page.waitForTimeout(500);
  // Bahçeyle açılır; bir sağdaki kilitli yer (Gök Tapınağı) başlatmaz
  for (const k of ['ArrowRight', 'Enter']) await page.keyboard.press(k);
  await page.waitForTimeout(600);
  expect(await page.evaluate('window.__GAME.scene.isActive("Modes")')).toBe(true);
  for (const k of ['ArrowLeft', 'ArrowDown', 'ArrowDown', 'Enter']) await page.keyboard.press(k);
  await active('Run');
  const got = await page.evaluate('({ place: __SFA.run.place.id, mode: __SFA.world.mode })');
  expect(got).toEqual({ place: 'garden', mode: 'fury' });
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('sfa_save') ?? '{}') as object);
  expect(kept).toMatchObject({ arena: 'garden', mode: 'fury', runs: 2 });
  expect(errors).toEqual([]);
});
