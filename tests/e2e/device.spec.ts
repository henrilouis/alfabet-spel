import { MODELS } from '../../src/rules/models.ts';
// The parts that depend on the device: sound, offline use and 3D.
import { test, expect, open, button, playRound } from './app.ts';

test('the recorded voice is used', async ({ page }) => {
  await page.goto('./');
  const clip = page.waitForResponse(/\/audio\/[0-9a-f]+\.mp3$/);
  await open(page, 'Letters');
  await button(page, 'K').click();
  expect((await clip).ok()).toBe(true);
});

test('the app works offline after one visit', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright can only test this in Chromium');
  await page.goto('./');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await open(page, 'Letters');
  await button(page, 'K').click();
  const picture = page.locator('.detail-picture img');
  await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
});

test.describe('3D', () => {
  test.use({ with3D: true, viewport: { width: 420, height: 560 } });
  test.describe.configure({ timeout: 150_000 }); // without a graphics card, 3D is slow
  for (const [i, model] of MODELS.entries()) {
    test(`the ${model.name} is built and comes to life`, async ({ app }) => {
      await app.evaluate((n) => localStorage.setItem('alfabet-spel:bouw', String(n)), i);
      await open(app, 'Rekenen');
      test.skip(!(await app.locator('.build-panel').count()), 'no 3D in this browser');
      await playRound(app);
      await expect(app.locator('.finale')).toBeAttached();
      await app.waitForTimeout(5000); // the longest finale; an error in it fails the test
    });
  }
});
