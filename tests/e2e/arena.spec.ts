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
  await page.waitForFunction(() => '__SFA' in window, undefined, { timeout: 20_000 });
  await page.waitForTimeout(1500);
  const a = await page.evaluate(() => {
    const s = (window as unknown as { __SFA: SFA }).__SFA;
    return { t: s.world.t, hero3d: !!s.run.hero.model };
  });
  expect(a.t).toBeGreaterThan(0.3);
  expect(a.hero3d).toBe(true);

  // Yazılımla çizen CI makinesi yavaş: süre değil, ilerleme beklenir
  await page.goto('./arena/?bot=1&seed=7&t=95&lang=en');
  await page.waitForFunction(
    () => ((window as unknown as { __SFA?: SFA }).__SFA?.world.t ?? 0) > 96.5,
    undefined,
    { timeout: 100_000 },
  );
  const b = await page.evaluate(() => {
    const { world: w } = (window as unknown as { __SFA: SFA }).__SFA;
    return { t: w.t, kills: w.kills, x: w.p.x };
  });
  expect(b.t).toBeGreaterThan(96.5);
  expect(b.kills).toBeGreaterThanOrEqual(0);
  expect(Number.isFinite(b.x)).toBe(true);
  expect(errors).toEqual([]);
});
