import { expect, test, type ConsoleMessage } from '@playwright/test';

interface SL {
  world: {
    t: number;
    kills: number;
    enemies: { count: number };
    shadows: { count: number };
    p: { lv: number };
    floor: number;
  };
  run: { state: string };
}
declare global {
  interface Window {
    __SL?: SL;
  }
}

/** SwiftShader/GL sürücü uyarıları hata sayılmaz. */
function isRealError(m: ConsoleMessage): boolean {
  if (m.type() !== 'error') return false;
  const txt = m.text();
  return !/GL Driver Message|GPU stall|favicon/i.test(txt);
}

test('menü açılır ve Başla ile koşu başlar', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => isRealError(m) && errors.push(m.text()));
  await page.goto('./?debug=1&lang=tr');
  await expect(page.locator('canvas')).toBeVisible();
  await page.waitForTimeout(1500);
  // "Başla" butonu (540x960 görünümde ~ (270, 772))
  await page.mouse.click(270, 772);
  await page.waitForFunction(() => window.__SL?.world !== undefined, undefined, { timeout: 10_000 });
  await page.waitForTimeout(1500);
  const t = await page.evaluate(() => window.__SL!.world.t);
  expect(t).toBeGreaterThan(0.5);
  expect(errors).toEqual([]);
});

test('60 sn bot koşusu çökmeden ilerler', async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => isRealError(m) && errors.push(m.text()));

  await page.goto('./?bot=1&seed=7&lang=en');
  await page.waitForFunction(() => window.__SL?.world !== undefined, undefined, { timeout: 15_000 });

  let maxT = 0;
  let peakEnemies = 0;
  let peakArmy = 0;
  let kills = 0;
  const started = Date.now();
  while (Date.now() - started < 60_000) {
    await page.waitForTimeout(2000);
    const s = await page.evaluate(() => {
      const w = window.__SL?.world;
      return w ? { t: w.t, kills: w.kills, en: w.enemies.count, army: w.shadows.count } : null;
    });
    if (s) {
      maxT = Math.max(maxT, s.t);
      peakEnemies = Math.max(peakEnemies, s.en);
      peakArmy = Math.max(peakArmy, s.army);
      kills = Math.max(kills, s.kills);
    }
  }
  console.log(
    `smoke: simT=${maxT.toFixed(1)}s kills=${kills} peakEnemies=${peakEnemies} peakArmy=${peakArmy}`,
  );
  // Yazılım render'ında bile simülasyon ilerlemeli ve oyun canlı olmalı.
  expect(maxT).toBeGreaterThan(20);
  expect(kills).toBeGreaterThan(5);
  expect(errors).toEqual([]);
  // Canvas hâlâ çiziliyor mu (boş değil)?
  const shot = await page.screenshot();
  expect(shot.length).toBeGreaterThan(5_000);
});

test('Sonsuz Kule: bot kat atlar, hata çıkmaz', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => isRealError(m) && errors.push(m.text()));
  await page.goto('./?bot=1&kule=1&seed=3&lang=tr');
  await page.waitForFunction(() => (window.__SL?.world.floor ?? 0) >= 3, undefined, { timeout: 90_000 });
  expect(errors).toEqual([]);
});
