// The lists that are kept by hand have to match the files and the code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import vm from 'node:vm';
import { ALPHABET, STARTER_WORDS, COUNT_PICTURES, firstLetter } from '../../js/data.js';
import { allFixedPhrases } from '../../js/phrases.js';

const root = new URL('../../', import.meta.url);
const read = (f) => readFileSync(new URL(f, root), 'utf8');
const exists = (f) => existsSync(new URL(f, root));

// The list of files in sw.js, read by running it without a browser.
const offline = [...vm.runInNewContext(`${read('sw.js')}; FILES`, { self: { addEventListener() {} } })];

test('everything the offline version saves exists', () => {
  assert.deepEqual(offline.filter((f) => !exists(f)), []);
});

test('the offline version has every script, font and icon', () => {
  const files = ['js', 'js/vendor', 'css', 'fonts', 'icons'].flatMap((dir) => readdirSync(new URL(dir, root))
    .map((f) => `${dir}/${f}`)
    .filter((f) => /\.(js|css|woff2|png)$/.test(f) && statSync(new URL(f, root)).isFile()));
  assert.deepEqual(files.filter((f) => !offline.includes(f)), []);
});

test('every picture exists and is available offline', () => {
  const pictures = [...STARTER_WORDS.map((w) => w.image), ...COUNT_PICTURES];
  assert.deepEqual(pictures.filter((f) => !exists(f) || !offline.includes(f)), []);
});

test('every sentence has a recording', () => {
  const index = JSON.parse(read('audio/index.json'));
  assert.deepEqual(allFixedPhrases().filter((p) => !index[p]), [], 'record these, see "Stem" in the README');
  assert.deepEqual(Object.values(index).filter((f) => !exists(`audio/${f}`)), []);
});

test('every letter has a picture, and no word is listed twice', () => {
  const letters = new Set(STARTER_WORDS.map((w) => firstLetter(w.word)));
  assert.deepEqual(ALPHABET.filter((l) => !letters.has(l)), []);
  const words = STARTER_WORDS.map((w) => w.word);
  assert.equal(new Set(words).size, words.length);
});
