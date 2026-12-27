// Opens the app for a test, and plays it like a child would.
import { test as base, expect } from '@playwright/test';
import { STARTER_WORDS, firstLetter } from '../../js/data.js';
import { strokesFor } from '../../js/strokes.js';
import { DRAWINGS } from '../../js/drawings.js';

export { expect };

// A voice that takes `window.speechTime` ms per sentence and keeps a list of
// what it said, instead of real recordings. That makes tests quick and lets them
// check what he hears.
function fakeVoice() {
  window.speechTime = 0;
  window.said = [];
  let end = null;
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  Object.defineProperty(window, 'speechSynthesis', {
    value: {
      getVoices: () => [],
      addEventListener() {},
      speak(u) {
        const entry = { text: u.text, finished: false };
        window.said.push(entry);
        const timer = setTimeout(() => { entry.finished = true; end = null; u.onend?.(); }, window.speechTime);
        end = () => { clearTimeout(timer); end = null; u.onend?.(); };
      },
      cancel() { end?.(); },
    },
  });
}

// Drawing in 3D is slow without a graphics card, so only the tests about it do.
function no3D() {
  const { getContext } = HTMLCanvasElement.prototype;
  HTMLCanvasElement.prototype.getContext = function get(type, ...rest) {
    return type.startsWith('webgl') ? null : getContext.call(this, type, ...rest);
  };
}

export const test = base.extend({
  with3D: [false, { option: true }],
  // Any error on the page fails the test.
  page: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await use(page);
    expect(errors).toEqual([]);
  },
  // The app with the fake voice.
  app: async ({ page, with3D }, use) => {
    if (!with3D) await page.addInitScript(no3D);
    await page.addInitScript(fakeVoice);
    await page.route('**/audio/index.json', (route) => route.fulfill({ json: {} }));
    await page.goto('./');
    await use(page);
  },
});

// On the home screen. Some of these names have a picture made of letters in front.
export const open = (page, name) => page.locator('.home').getByRole('button', { name: new RegExp(`${name}$`) }).click();
export const button = (page, name) => page.getByRole('button', { name, exact: true });
export const saved = (page, key) => page.evaluate((k) => JSON.parse(localStorage.getItem(`alfabet-spel:${k}`)), key);
export const setSettings = (page, settings) => page.evaluate((s) => {
  localStorage.setItem('alfabet-spel:min-aan', '1');
  localStorage.setItem('alfabet-spel:instellingen', JSON.stringify(s));
}, settings);

// Draw a line on the canvas. Points are in its own units, where the width is 100.
export async function drawLine(page, points) {
  const { x, y, unit } = await page.locator('canvas.write-canvas').evaluate((c) => {
    const r = c.getBoundingClientRect();
    return { x: r.left + c.clientLeft, y: r.top + c.clientTop, unit: c.clientWidth / 100 };
  });
  const at = ([px, py]) => [x + px * unit, y + py * unit];
  await page.mouse.move(...at(points[0]));
  await page.mouse.down();
  for (const p of points.slice(1).filter((_, i, all) => i % 3 === 0 || i === all.length - 1)) await page.mouse.move(...at(p));
  await page.mouse.up();
}

export async function writeCharacter(page, char) {
  for (const stroke of strokesFor(char)) await drawLine(page, stroke.points);
}

export async function traceDrawing(page, name) {
  const drawing = DRAWINGS.find((d) => d.name === name);
  for (const part of drawing.steps.flatMap((s) => s.parts)) await drawLine(page, part.points);
}

// The sum on the screen and its answer.
export async function readSum(page) {
  const [a, b] = (await page.locator('.sum-num').allTextContents()).map(Number);
  const plus = (await page.locator('.sum-op').first().textContent()) === '+';
  return { a, b, answer: plus ? a + b : a - b };
}

const wordFor = async (page) => {
  const src = await page.locator('.q-picture img').getAttribute('src');
  return STARTER_WORDS.find((w) => src.endsWith(w.image)).word;
};

// Give the right answer to whatever is asked. Returns what kind of question it was.
export async function answer(page) {
  const main = page.locator('main');
  const canvas = page.locator('canvas.write-canvas');
  if (await canvas.count()) {
    const [, verb, what] = (await canvas.getAttribute('aria-label')).match(/^(Schrijf de|Teken) (.+)$/);
    if (verb === 'Teken') await traceDrawing(page, what);
    else await writeCharacter(page, what);
    return verb === 'Teken' ? 'draw' : 'write';
  }
  if (await main.locator('.slots').count()) {
    await page.keyboard.type(await wordFor(page));
    return 'word';
  }
  if (await main.locator('.sum-line').count()) {
    await button(page, String((await readSum(page)).answer)).click();
    return 'sum';
  }
  if (await main.locator('.q-prompt').count()) {
    await button(page, String(await main.locator('.count-item').count())).click();
    return 'count';
  }
  await main.locator('.choice').getByText(firstLetter(await wordFor(page)), { exact: false }).click();
  return 'letter';
}

// Play until the star. Returns the kinds of questions that came by.
export async function playRound(page) {
  const kinds = [];
  const total = await page.locator('.dots span').count();
  for (let n = 1; n <= total; n++) {
    await expect(page.locator('.dots')).toHaveAttribute('aria-label', `${n} van ${total}`, { timeout: 10_000 });
    kinds.push(await answer(page));
  }
  await expect(page.getByRole('heading', { name: 'Hoera!' })).toBeVisible({ timeout: 10_000 });
  return kinds;
}
