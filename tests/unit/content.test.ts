// The words, pictures, recordings and models have to fit together.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { ALPHABET, COUNT_PICTURES, firstLetter, STARTER_WORDS } from '../../src/rules/data.ts';
import { COLORS, MODELS } from '../../src/rules/models.ts';
import { allFixedPhrases } from '../../src/rules/phrases.ts';

const missing = (files: string[]) => files.filter((f) => !existsSync(`public/${f}`));

test('every picture exists', () => {
  expect(missing([...STARTER_WORDS.map((w) => w.image), ...COUNT_PICTURES])).toEqual([]);
});

test('every sentence has a recording', () => {
  const index = JSON.parse(readFileSync('public/audio/index.json', 'utf8')) as Record<string, string>;
  const silent = allFixedPhrases().filter((p) => !(p in index));
  expect(silent, 'record these, see "Stem" in the README').toEqual([]);
  expect(missing(Object.values(index).map((f) => `audio/${f}`))).toEqual([]);
});

test('every letter has a picture, and no word is listed twice', () => {
  const letters = new Set(STARTER_WORDS.map((w) => firstLetter(w.word)));
  expect(ALPHABET.filter((l) => !letters.has(l))).toEqual([]);
  const words = STARTER_WORDS.map((w) => w.word);
  expect(new Set(words).size).toBe(words.length);
});

describe.each(MODELS)('the brick $name', ({ shapes, scene, parts = {} }) => {
  test('only uses colours that exist', () => {
    const colours = [...shapes, ...scene].flatMap((s) => {
      if ('rows' in s) return s.rows.flatMap((row) => [...row]);
      return 'box' in s ? s.box : s.disc;
    });
    expect(colours.filter((c) => c !== '.' && !(c in COLORS))).toEqual([]);
  });

  test('knows how each of its moving parts turns', () => {
    expect(shapes.flatMap((s) => s.part ?? []).filter((p) => !(p in parts))).toEqual([]);
  });
});

test.each([
  ['Élsa', 'e'],
  ['  Bluey', 'b'],
  ['3 biggetjes', null],
  ['', null],
])('the first letter of "%s" is %s', (name, letter) => {
  expect(firstLetter(name)).toBe(letter);
});
