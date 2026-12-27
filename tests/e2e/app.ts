// Opens the app for a test, and plays it like a child would.
import { test as base, expect, type Page } from '@playwright/test';
import { STARTER_WORDS, firstLetter } from '../../src/rules/data.ts';
import { DRAWINGS } from '../../src/rules/drawings.ts';
import type { Kind } from '../../src/rules/plan.ts';
import type { Settings } from '../../src/rules/store.ts';
import { strokesFor } from '../../src/rules/strokes.ts';
import type { Point } from '../../src/rules/types.ts';

export { expect };

interface Said {
  text: string;
  finished: boolean;
}

declare global {
  interface Window {
    speechTime: number;
    said: Said[];
  }
}

// A voice that takes `window.speechTime` ms per sentence and keeps a list of
// what it said, instead of real recordings. That makes tests quick and lets them
// check what he hears.
function fakeVoice() {
  interface Utterance {
    text: string;
    onend?: () => void;
  }
  window.speechTime = 0;
  window.said = [];
  let end = () => {
    // nothing is being said
  };
  const speechSynthesis = {
    getVoices: () => [],
    addEventListener: () => undefined,
    speak(sentence: Utterance) {
      const entry = { text: sentence.text, finished: false };
      window.said.push(entry);
      const timer = setTimeout(() => {
        entry.finished = true;
        sentence.onend?.();
      }, window.speechTime);
      end = () => {
        clearTimeout(timer);
        sentence.onend?.();
      };
    },
    cancel: () => end(),
  };
  function SpeechSynthesisUtterance(this: Utterance, text: string) {
    this.text = text;
  }
  Object.defineProperties(window, {
    speechSynthesis: { value: speechSynthesis },
    SpeechSynthesisUtterance: { value: SpeechSynthesisUtterance },
  });
}

// Drawing in 3D is slow without a graphics card, so only the tests about it do.
function no3D() {
  // eslint-disable-next-line typescript/unbound-method -- called with the right `this` below
  const original = HTMLCanvasElement.prototype.getContext as (...args: unknown[]) => unknown;
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    value(this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type.startsWith('webgl') ? null : Reflect.apply(original, this, [type, ...rest]);
    },
  });
}

interface Fixtures {
  with3D: boolean;
  app: Page; // the page with the app open, and the fake voice
}

export const test = base.extend<Fixtures>({
  with3D: [false, { option: true }],
  // Any error on the page fails the test.
  page: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await use(page);
    expect(errors).toEqual([]);
  },
  app: async ({ page, with3D }, use) => {
    if (!with3D) await page.addInitScript(no3D);
    await page.addInitScript(fakeVoice);
    await page.route('**/audio/index.json', (route) => route.fulfill({ json: {} }));
    await page.goto('./');
    await use(page);
  },
});

// On the home screen. Some of these names have a picture made of letters in front.
export const open = (page: Page, name: string) =>
  page
    .locator('.home')
    .getByRole('button', { name: new RegExp(`${name}$`) })
    .click();
export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
export const saved = (page: Page, key: string): Promise<unknown> =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(`alfabet-spel:${k}`) ?? 'null') as unknown, key);
export const setSettings = (page: Page, settings: Partial<Settings>) =>
  page.evaluate((s) => {
    localStorage.setItem('alfabet-spel:min-aan', '1');
    localStorage.setItem('alfabet-spel:instellingen', JSON.stringify(s));
  }, settings);

// Draw a line on the canvas. Points are in its own units, where the width is 100.
export async function drawLine(page: Page, points: Point[]) {
  const { x, y, unit } = await page.locator('canvas.write-canvas').evaluate((c) => {
    const r = c.getBoundingClientRect();
    return { x: r.left + c.clientLeft, y: r.top + c.clientTop, unit: c.clientWidth / 100 };
  });
  const at = ([px, py]: Point): Point => [x + px * unit, y + py * unit];
  await page.mouse.move(...at(points[0]!));
  await page.mouse.down();
  for (const p of points.slice(1).filter((_, i, all) => i % 3 === 0 || i === all.length - 1))
    await page.mouse.move(...at(p));
  await page.mouse.up();
}

export async function writeCharacter(page: Page, char: string) {
  for (const stroke of strokesFor(char)) await drawLine(page, stroke.points);
}

export async function traceDrawing(page: Page, name: string) {
  const drawing = DRAWINGS.find((d) => d.name === name)!;
  for (const part of drawing.steps.flatMap((s) => s.parts)) await drawLine(page, part.points);
}

// The sum on the screen and its answer.
export async function readSum(page: Page) {
  await expect(page.locator('.sum-line')).toBeVisible();
  const [a = 0, b = 0] = (await page.locator('.sum-num').allTextContents()).map(Number);
  const plus = (await page.locator('.sum-op').first().textContent()) === '+';
  return { a, b, answer: plus ? a + b : a - b };
}

const wordFor = async (page: Page) => {
  const src = await page.locator('.q-picture img').getAttribute('src');
  return STARTER_WORDS.find((w) => src?.endsWith(w.image))!.word;
};

// Give the right answer to whatever is asked. Returns what kind of question it was.
async function answer(page: Page): Promise<Kind> {
  const main = page.locator('main');
  const canvas = page.locator('canvas.write-canvas');
  if (await canvas.count()) {
    const label = await canvas.getAttribute('aria-label');
    const [, verb, what = ''] = /^(Schrijf de|Teken) (.+)$/.exec(label ?? '') ?? [];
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
  await main
    .locator('.choice')
    .getByText(firstLetter(await wordFor(page))!, { exact: false })
    .click();
  return 'letter';
}

// Play until the star. Returns the kinds of questions that came by.
export async function playRound(page: Page): Promise<Kind[]> {
  const kinds: Kind[] = [];
  await expect(page.locator('.dots')).toBeVisible(); // count() doesn't wait for the round to open
  const total = await page.locator('.dots span').count();
  for (let n = 1; n <= total; n++) {
    await expect(page.locator('.dots')).toHaveAttribute('aria-label', `${n} van ${total}`, { timeout: 10_000 });
    kinds.push(await answer(page));
  }
  await expect(page.getByRole('heading', { name: 'Hoera!' })).toBeVisible({ timeout: 10_000 });
  return kinds;
}
