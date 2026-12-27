import type { Page } from '@playwright/test';
import { test, expect, open, button, saved } from './app.ts';

async function openParents(page: Page) {
  await page.getByRole('button', { name: 'Ouders' }).hover();
  await page.mouse.down();
  await expect(page.getByRole('heading', { name: 'Voor ouders' })).toBeVisible();
  await page.mouse.up();
}

test('Ouders only opens when held down', async ({ app }) => {
  await app.getByRole('button', { name: 'Ouders' }).click();
  await app.waitForTimeout(2200);
  await expect(app.getByRole('heading', { name: 'Voor ouders' })).toHaveCount(0);
  await openParents(app);
});

test('settings are kept', async ({ app }) => {
  await openParents(app);
  await app.getByLabel('Naam van je kind').fill('Max');
  await app.getByLabel(/Hoofdletters gebruiken/).uncheck();
  await app.reload();
  await expect(app.getByText('Hoi Max!')).toBeVisible();
  await open(app, 'Letters');
  await expect(app.locator('.letter-tile.own')).toHaveText(['a', 'm', 'x']);
});

test('a favourite shows up in the game and can be removed', async ({ app }) => {
  await openParents(app);
  await button(app, 'Toevoegen').click();
  await expect(app.getByText('Vul een naam in')).toBeVisible();
  await app.getByPlaceholder('Naam, bijv. Bluey').fill('Quest');
  await app.getByPlaceholder('of een emoji').fill('🐕');
  await button(app, 'Toevoegen').click();
  await expect(app.locator('.fav-name')).toHaveText('Quest');

  await app.reload();
  await open(app, 'Letters');
  await button(app, 'Q').click();
  await expect(app.locator('.detail-word')).toHaveText('Quest');

  await app.reload();
  await openParents(app);
  await button(app, 'Quest verwijderen').click();
  await expect(app.getByText('Nog geen favorieten.')).toBeVisible();
});

test('a photo can be a favourite', async ({ app }) => {
  await openParents(app);
  await app.getByPlaceholder('Naam, bijv. Bluey').fill('Chase');
  await app.locator('input[type=file]').setInputFiles('public/icons/icon-512.png');
  await expect(app.locator('.fav-preview img')).toBeVisible();
  await button(app, 'Toevoegen').click();
  await expect(app.locator('.fav-list img')).toHaveAttribute('src', /^data:image\/jpeg/);
});

test('progress can be cleared', async ({ app }) => {
  await app.evaluate(() => {
    localStorage.setItem('alfabet-spel:sterren', '7');
    localStorage.setItem('alfabet-spel:voortgang', JSON.stringify({ 'letter:a': { goed: 2, fout: 1 } }));
  });
  app.on('dialog', (d) => d.accept());
  await openParents(app);
  await expect(app.getByText('letter A')).toBeVisible();
  await button(app, 'Voortgang wissen').click();
  await expect(app.getByText('Nog niet gespeeld.')).toBeVisible();
  expect(await saved(app, 'sterren')).toBeNull();
});
