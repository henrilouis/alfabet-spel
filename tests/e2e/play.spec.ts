import { strokesFor } from '../../src/rules/strokes.ts';
import {
  test,
  expect,
  open,
  button,
  saved,
  setSettings,
  playRound,
  readSum,
  drawLine,
  writeCharacter,
  traceDrawing,
} from './app.ts';

test('Spelen: a whole round with everything mixed, for a star', async ({ app }) => {
  await open(app, 'Spelen');
  const kinds = await playRound(app);
  expect(kinds.toSorted()).toEqual([
    'count',
    'draw',
    'letter',
    'letter',
    'letter',
    'sum',
    'sum',
    'word',
    'word',
    'write',
    'write',
  ]);
  expect(await saved(app, 'sterren')).toBe(1);
  await button(app, 'Klaar').click();
  await expect(app.getByLabel('1 sterren')).toBeVisible();
});

test('Spelen: without numbers there is nothing to count', async ({ app }) => {
  await setSettings(app, { numberRounds: false, uppercase: false });
  await open(app, 'Spelen');
  const kinds = await playRound(app);
  expect(new Set(kinds)).toEqual(new Set(['letter', 'word', 'write', 'draw']));
});

test('Rekenen: a round', async ({ app }) => {
  await open(app, 'Rekenen');
  expect(await playRound(app)).toHaveLength(5);
  await button(app, 'Nog een keer').click();
  await expect(app.locator('.sum-line')).toBeVisible();
});

test('Rekenen: the pictures only appear after a wrong answer', async ({ app }) => {
  await open(app, 'Rekenen');
  const { answer } = await readSum(app);
  await expect(app.locator('.sum-frame')).toBeHidden();
  const wrong = app
    .locator('.choice')
    .filter({ hasNotText: new RegExp(`^${answer}$`) })
    .first();
  await wrong.click();
  await expect(app.locator('.sum-frame')).toBeVisible();
  await expect(wrong).toBeDisabled();
  await button(app, String(answer)).click();
  await expect(app.locator('.dots')).toHaveAttribute('aria-label', '2 van 5');
  const progress = Object.values((await saved(app, 'voortgang')) as object);
  expect(progress).toEqual([{ goed: 0, fout: 1 }]);
});

test('Rekenen: a quick right answer after a wrong one still gets its praise', async ({ app }) => {
  await app.evaluate(() => {
    window.speechTime = 60_000;
  });
  await open(app, 'Rekenen');
  const { answer } = await readSum(app);
  await app
    .locator('.choice')
    .filter({ hasNotText: new RegExp(`^${answer}$`) })
    .first()
    .click();
  await app.evaluate(() => {
    window.speechTime = 300;
  });
  await button(app, String(answer)).click();
  await expect(app.locator('.dots')).toHaveAttribute('aria-label', '2 van 5');
  const said = await app.evaluate(() => window.said);
  expect(said.filter((s) => / is \S+\.$/.test(s.text) && !s.text.startsWith('Dat')).map((s) => s.finished)).toEqual([
    true,
  ]);
  expect(said.map((s) => s.text)).not.toContain('één');
});

test('Woorden: a round', async ({ app }) => {
  await open(app, 'Woorden');
  expect(await playRound(app)).toHaveLength(5);
});

test('Woorden: after two wrong letters the right one shows faintly', async ({ app }) => {
  await open(app, 'Woorden');
  await expect(app.locator('.slot').first()).toBeVisible();
  await app.keyboard.type('q');
  await expect(app.locator('.slot').first()).toHaveText('');
  await app.keyboard.type('q');
  await expect(app.locator('.slot').first()).toHaveClass(/ghost/);
  await expect(app.locator('.slot').first()).toHaveText(/^[A-Z]$/);
});

test('Schrijven: first trace the letter, then write it without help', async ({ app }) => {
  await open(app, 'Schrijven');
  await button(app, 'L').click();
  await writeCharacter(app, 'L');
  await expect(app.locator('.write-stars .on')).toHaveCount(1);
  await expect
    .poll(async () => {
      await writeCharacter(app, 'L');
      return app.locator('.write-stars .on').count();
    })
    .toBe(2);
  expect(await saved(app, 'voortgang')).toEqual({ 'schrijf:L': { goed: 1, fout: 0 } });
  await button(app, 'Volgende').click();
  await expect(app.getByLabel('Schrijf de M')).toBeVisible();
});

test('Schrijven: the wrong way round does not count', async ({ app }) => {
  await open(app, 'Schrijven');
  await button(app, 'L').click();
  await drawLine(app, strokesFor('L')[0]!.points.toReversed());
  await expect.poll(() => app.evaluate(() => window.said.at(-1)?.text)).toBe('Begin bij de groene stip.');
  await expect(app.locator('.write-stars .on')).toHaveCount(0);
});

test('Tekenen: trace the sun, then draw your own', async ({ app }) => {
  await open(app, 'Tekenen');
  await button(app, 'zon').click();
  await traceDrawing(app, 'de zon');
  await expect(app.locator('.draw-example')).toBeVisible();
  await drawLine(app, [
    [20, 20],
    [50, 50],
    [80, 20],
  ]);
  await button(app, 'Klaar').click();
  await expect(app.locator('.write-stars .on')).toHaveCount(2);
});

test('Letters: tap a letter to see and hear it', async ({ app }) => {
  await open(app, 'Letters');
  await expect(app.locator('.letter-tile')).toHaveCount(26);
  await button(app, 'K').click();
  await expect(app.locator('.detail-word')).toHaveText(/^k/);
  const first = await app.locator('.detail-word').textContent();
  expect(await app.evaluate(() => window.said.at(-1)?.text)).toBe(`K. K van ${first}.`);
  await button(app, 'Nog een').click();
  await expect(app.locator('.detail-word')).not.toHaveText(first!);
  await button(app, 'Sluiten').click();
  await expect(app.locator('.overlay')).toHaveCount(0);
});

test('stopping halfway a round goes home without a star', async ({ app }) => {
  await open(app, 'Spelen');
  await button(app, 'Terug').click();
  await expect(app.getByLabel('0 sterren')).toBeVisible();
});
