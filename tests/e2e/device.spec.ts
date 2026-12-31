import type { Page } from '@playwright/test';
import { MODELS } from '../../src/rules/models.ts';
import { test, expect, open, button, playRound } from './app.ts';

async function hearRecording(page: Page) {
  const clip = page.waitForResponse(/\/audio\/[0-9a-f]+\.mp3$/);
  await open(page, 'Letters');
  await button(page, 'K').click();
  expect((await clip).ok()).toBe(true);
}

test('the recorded voice is used', async ({ page }) => {
  await page.goto('./');
  await hearRecording(page);
});

test.describe('when the recordings fail to load at first', () => {
  test.use({ serviceWorkers: 'block' });
  test('they are used as soon as they can be loaded', async ({ page }) => {
    await page.route('**/audio/index.json', (route) => route.abort(), { times: 1 });
    const failed = page.waitForEvent('requestfailed');
    await page.goto('./');
    await failed;
    await hearRecording(page);
  });
});

test('the voice comes back after switching to another app', async ({ page }) => {
  await page.addInitScript(() => {
    const start = Reflect.get(AudioBufferSourceNode.prototype, 'start') as (...args: unknown[]) => void;
    const engines: BaseAudioContext[] = [];
    AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, ...args: unknown[]) {
      if (!engines.includes(this.context)) engines.push(this.context);
      if (this.buffer && this.buffer.length > 1)
        document.body.dataset['engine'] = String(engines.indexOf(this.context));
      Reflect.apply(start, this, args);
    };
  });
  await page.goto('./');
  await hearRecording(page);
  await expect(page.locator('body')).toHaveAttribute('data-engine', '0');
  await page.evaluate(() => {
    for (const state of ['hidden', 'visible']) {
      Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }
  });
  await page.locator('.detail-letter').click();
  await expect(page.locator('body')).toHaveAttribute('data-engine', '1');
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

test('Safari may not start a pinch', async ({ app }) => {
  const allowed = await app.evaluate(() =>
    document.body.dispatchEvent(new Event('gesturestart', { bubbles: true, cancelable: true })),
  );
  expect(allowed).toBe(false);
});

test('pinching does not zoom, swiping still scrolls', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright can only pinch in Chromium');
  const context = await browser.newContext({
    viewport: { width: 810, height: 500 },
    isMobile: true,
    hasTouch: true,
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  await page.route('./', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()).replace(', user-scalable=no', '') });
  });
  await page.goto('./');
  await open(page, 'Letters');
  await expect(button(page, 'K')).toBeVisible();
  const client = await context.newCDPSession(page);
  const move = async (at: (t: number) => { x: number; y: number }[]) => {
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
    for (let i = 1; i <= 10; i++) {
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(i / 10) });
      await page.waitForTimeout(16);
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  await move((t) => [
    { x: 360 - 160 * t, y: 250 },
    { x: 440 + 160 * t, y: 250 },
  ]);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.visualViewport?.scale)).toBe(1);
  await move((t) => [{ x: 400, y: 400 - 200 * t }]);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(50);
  await context.close();
});

test.describe('3D', () => {
  test.use({ with3D: true, viewport: { width: 420, height: 560 } });
  test.describe.configure({ timeout: 150_000 });
  for (const [i, model] of MODELS.entries()) {
    test(`the ${model.name} is built and comes to life`, async ({ app }) => {
      await app.evaluate((n) => localStorage.setItem('alfabet-spel:bouw', String(n)), i);
      await open(app, 'Rekenen');
      test.skip(!(await app.locator('.build-panel').count()), 'no 3D in this browser');
      await playRound(app);
      await expect(app.locator('.finale')).toBeAttached();
      await app.waitForTimeout(5000);
    });
  }
});
