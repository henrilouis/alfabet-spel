// The rules that decide what he gets to see.
import './storage.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { ALPHABET, firstLetter } from '../../js/data.js';
import { MIX, MIX_NO_NUMBERS, planRound } from '../../js/plan.js';
import { shuffle, weightedPick } from '../../js/random.js';
import { difficulty, drawLetter, takeLetter, letterAgainSoon } from '../../js/letters.js';
import { allSums, drawSums } from '../../js/sums.js';
import { drawWords, spellable } from '../../js/words.js';
import { progress, settings } from '../../js/store.js';

beforeEach(() => localStorage.clear());
const times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));

test('a round of Spelen follows the rules for its order', () => {
  for (const mix of [MIX, MIX_NO_NUMBERS]) {
    times(200, () => {
      const plan = planRound(mix);
      assert.equal(plan[0], 'letter');
      for (const [kind, n] of Object.entries(mix)) assert.equal(plan.filter((k) => k === kind).length, n);
      plan.forEach((kind, i) => {
        assert.notEqual(kind, plan[i - 1], `twice in a row: ${plan}`);
        if (kind === 'word') assert.ok(['letter', 'sum'].includes(plan[i - 1]), `keyboard can't open: ${plan}`);
      });
    });
  }
});

test('shuffle keeps everything and leaves the original alone', () => {
  const list = [1, 2, 3, 4, 5];
  assert.deepEqual(shuffle(list).sort(), list);
  assert.deepEqual(list, [1, 2, 3, 4, 5]);
});

test('weightedPick never picks something with weight 0', () => {
  times(200, () => assert.equal(weightedPick(['a', 'b', 'c'], (x) => (x === 'b' ? 1 : 0)), 'b'));
});

test('every letter comes by once before one comes back', () => {
  const drawn = times(ALPHABET.length, () => drawLetter(ALPHABET));
  assert.deepEqual(drawn.sort(), ALPHABET);
});

test('a letter he got wrong comes back soon', () => {
  const [wrong] = times(5, () => drawLetter(ALPHABET));
  letterAgainSoon(wrong);
  // It is fourth in the deck, and the next letter is one of the first four.
  const deck = JSON.parse(localStorage.getItem('alfabet-spel:stapel'));
  assert.equal(deck.indexOf(wrong), 3);
  assert.equal(deck.filter((l) => l === wrong).length, 1);
});

test('a letter that came by with a favourite leaves the deck', () => {
  const first = drawLetter(ALPHABET);
  const other = ALPHABET.find((l) => l !== first);
  takeLetter(other);
  const rest = times(ALPHABET.length - 2, () => drawLetter(ALPHABET));
  assert.ok(!rest.includes(other));
});

test('wrong answers make something harder, right answers easier', () => {
  const unknown = difficulty('letter:a');
  progress.record('letter:a', false);
  assert.ok(difficulty('letter:a') > unknown);
  times(20, () => progress.record('letter:b', true));
  assert.ok(difficulty('letter:b') < unknown);
  assert.ok(difficulty('letter:b') > 0, 'it can still come up');
});

test('sums stay within 1 to 10 and are right', () => {
  for (const { a, b, op, answer } of allSums(true)) {
    assert.equal(answer, op === '+' ? a + b : a - b);
    assert.ok(answer >= 1 && answer <= 10, `${a}${op}${b}`);
  }
  assert.ok(allSums(false).every((s) => s.op === '+'));
});

test('a round has no sum twice, and no minus when it is off', () => {
  drawSums(1); // the first time ever turns minus on
  settings.set({ minus: false });
  times(50, () => {
    const sums = drawSums(5);
    assert.equal(new Set(sums).size, 5);
    assert.ok(sums.every((s) => s.op === '+'));
  });
});

test('words can only have the 26 letters', () => {
  assert.ok(spellable('kat', 5));
  assert.ok(!spellable('pinguïn', 10));
  assert.ok(!spellable('Freek Vonk', 20));
  assert.ok(!spellable('olifant', 5));
});

test('every word comes by once before one comes back, also across rounds', () => {
  const pool = ['kat', 'vis', 'zon', 'bus', 'uil', 'ei'].map((name) => ({ name }));
  const drawn = [...drawWords(pool, 3), ...drawWords(pool, 3)].map((w) => w.name);
  assert.equal(new Set(drawn).size, 6);
  assert.equal(drawWords(pool.slice(0, 2), 5).length, 2, 'a small pool gives a short round');
});

test('the first letter of a name', () => {
  assert.equal(firstLetter('Élsa'), 'e');
  assert.equal(firstLetter('  Bluey'), 'b');
  assert.equal(firstLetter('3 biggetjes'), null);
  assert.equal(firstLetter(''), null);
});
