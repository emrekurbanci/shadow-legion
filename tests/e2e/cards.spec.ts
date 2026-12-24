import { expect, test, type Page } from '@playwright/test';

/**
 * Kart ekranı koşarken açılır: ekranda basılı duran parmak kalkınca ya da kartlar daha okunmadan
 * basılınca seçim yapılmamalı; kart ancak kilit açıldıktan sonra basılıp bırakılınca alınır.
 */
async function neverByAccident(page: Page, g: string, opened: string, pending: string): Promise<void> {
  const picks = (): Promise<number> => page.evaluate(`${g}.world.picks.reduce((a, b) => a + b, 0)`);
  const state = (): Promise<string> => page.evaluate(`${g}.run.state`);
  const had = await picks();
  // Joystick basılı, parmak kayıyor
  await page.mouse.move(270, 640);
  await page.mouse.down();
  await page.mouse.move(270, 560, { steps: 3 });
  // Kartlar açılır açılmaz parmak kartın üstünde kalkar, sonra hemen yeniden basar.
  // Yavaş makinede süre kaymasın diye sayfanın içinden yapılır.
  await page.evaluate(`
    const at = (type) => document.querySelector('canvas').dispatchEvent(
      new MouseEvent(type, { clientX: 270, clientY: 480, button: 0, buttons: 1, bubbles: true, cancelable: true }));
    ${g}.run.events.once('${opened}', () => setTimeout(() => {
      at('mousemove'); at('mouseup'); at('mousedown'); at('mouseup');
      window.__tapped = ${g}.run.state;
    }, 60));
    ${g}.world.${pending} = 1;
  `);
  await page.waitForFunction('window.__tapped', undefined, { timeout: 60_000 });
  await page.mouse.up();
  await page.waitForTimeout(900);
  expect(await state()).toMatch(/levelup|cards/);
  expect(await picks()).toBe(had);
  // Kartın üstünden kaydırmak da seçim değildir
  await page.mouse.move(200, 500);
  await page.mouse.down();
  await page.mouse.move(330, 500, { steps: 4 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  expect(await picks()).toBe(had);
  // Bilerek dokunuş
  await page.mouse.click(270, 480);
  await expect.poll(picks, { timeout: 10_000 }).toBe(had + 1);
}

test('Gölge Lejyonu: koşarken açılan kart yanlışlıkla seçilmez', async ({ page }) => {
  await page.goto('./?debug=1&lang=tr&seed=5');
  await expect(page.locator('canvas')).toBeVisible();
  await page.waitForTimeout(1500);
  await page.mouse.click(270, 772);
  await page.waitForFunction('window.__SL');
  await page.waitForTimeout(800);
  await neverByAccident(page, '__SL', 'levelup-open', 'pendingLevelUps');
});

test('Shadowfall Arena: koşarken açılan kart yanlışlıkla seçilmez', async ({ page }) => {
  test.setTimeout(200_000);
  await page.addInitScript(() => localStorage.setItem('sfa_save', JSON.stringify({ film: true })));
  await page.goto('./arena/?debug=1&lang=tr&seed=5');
  await page.waitForFunction('window.__GAME?.scene.isActive("Menu")', undefined, { timeout: 60_000 });
  await page.waitForTimeout(800);
  await page.keyboard.press('Enter');
  await page.waitForFunction('(window.__SFA?.world.t ?? 0) > 0.3', undefined, { timeout: 100_000 });
  await neverByAccident(page, '__SFA', 'cards', 'pending');
});
