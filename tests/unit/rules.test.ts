// The rules that decide what he gets to see.
import './storage.ts';
import { beforeEach, describe, expect, test } from 'vitest';
import { ALPHABET } from '../../src/rules/data.ts';
import { difficulty, drawLetter, letterAgainSoon, pickCharacters, takeLetter } from '../../src/rules/letters.ts';
import { MIX, MIX_NO_NUMBERS, planRound } from '../../src/rules/plan.ts';
import { shuffle, weightedPick } from '../../src/rules/random.ts';
import { countQuestion, drawRound, letterQuestion, sumRound, writeRound } from '../../src/rules/rounds.ts';
import { progress, settings } from '../../src/rules/store.ts';
import { allSums, drawSums } from '../../src/rules/sums.ts';
import type { Item } from '../../src/rules/types.ts';
import { drawWords, spellable } from '../../src/rules/words.ts';

beforeEach(() => {
  localStorage.clear();
});

const times = <T>(n: number, make: () => T): T[] => Array.from({ length: n }, make);

describe('choosing at random', () => {
  test('shuffle keeps everything and leaves the original alone', () => {
    const list = ['a', 'b', 'c', 'd', 'e'];
    expect(shuffle(list).toSorted()).toEqual(list);
    expect(list).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  test('weightedPick never picks something with weight 0', () => {
    const picked = times(200, () => weightedPick(['a', 'b', 'c'], (x) => (x === 'b' ? 1 : 0)));
    expect(new Set(picked)).toEqual(new Set(['b']));
  });
});

describe.each([
  ['with numbers', MIX],
  ['without numbers', MIX_NO_NUMBERS],
])('a round of Spelen %s', (_, mix) => {
  const plans = times(200, () => planRound(mix));

  test('has the right number of each kind', () => {
    const size = Object.values(mix).reduce((a, b) => a + b);
    for (const plan of plans) {
      expect(plan).toHaveLength(size);
      expect(plan.filter((k) => k === 'word')).toHaveLength(mix.word);
    }
  });

  test('starts with a letter and never has the same kind twice in a row', () => {
    expect(plans.filter((plan) => plan[0] !== 'letter')).toEqual([]);
    expect(plans.filter((plan) => plan.some((k, i) => k === plan[i - 1]))).toEqual([]);
  });

  test('only has a word after a tap that can open the keyboard', () => {
    const before = plans.flatMap((plan) => plan.filter((_kind, i) => plan[i + 1] === 'word'));
    expect(before.filter((k) => k !== 'letter' && k !== 'sum')).toEqual([]);
  });
});

describe('letters', () => {
  test('every letter comes by once before one comes back', () => {
    const drawn = times(ALPHABET.length, () => drawLetter(ALPHABET));
    expect(drawn.toSorted()).toEqual(ALPHABET);
  });

  test('a letter he got wrong comes back soon', () => {
    const wrong = drawLetter(ALPHABET);
    letterAgainSoon(wrong);
    // It is fourth in the deck, and the next letter is one of the first four.
    const deck = JSON.parse(localStorage.getItem('alfabet-spel:stapel') ?? '[]') as string[];
    expect(deck.indexOf(wrong)).toBe(3);
    expect(deck.filter((l) => l === wrong)).toHaveLength(1);
  });

  test('a letter that came by with a favourite leaves the deck', () => {
    const first = drawLetter(ALPHABET);
    const other = first === 'a' ? 'b' : 'a';
    takeLetter(other);
    expect(times(ALPHABET.length - 2, () => drawLetter(ALPHABET))).not.toContain(other);
  });

  test('wrong answers make something harder, right answers easier', () => {
    const unknown = difficulty('letter:a');
    progress.record('letter:a', false);
    times(20, () => progress.record('letter:b', true));
    expect(difficulty('letter:a')).toBeGreaterThan(unknown);
    expect(difficulty('letter:b')).toBeLessThan(unknown);
    expect(difficulty('letter:b'), 'it can still come up').toBeGreaterThan(0);
  });

  test('characters he has not written yet come first', () => {
    for (const c of '0123456') progress.record(`schrijf:${c}`, true);
    for (const c of '0123456') progress.record(`schrijf:${c}`, true);
    expect(pickCharacters('123', 3).toSorted()).toEqual(['7', '8', '9']);
  });
});

describe('sums', () => {
  test('stay within 10 and are right', () => {
    const wrong = allSums(true).filter(
      ({ a, b, op, answer }) => answer !== (op === '+' ? a + b : a - b) || answer < 1 || a > 10 || answer > 10,
    );
    expect(wrong).toEqual([]);
  });

  test('are all different within a round', () => {
    for (const sums of times(50, () => drawSums(5))) expect(new Set(sums).size).toBe(5);
  });

  test('have no minus when a parent turned it off', () => {
    drawSums(1); // the first time ever turns minus on
    settings.set({ minus: false });
    expect(
      times(50, () => drawSums(5))
        .flat()
        .filter((s) => s.op === '-'),
    ).toEqual([]);
  });
});

describe('words', () => {
  test.each([
    ['kat', 5, true],
    ['pinguïn', 10, false],
    ['Freek Vonk', 20, false],
    ['olifant', 5, false],
  ])('%s, at most %i letters: %s', (name, max, can) => {
    expect(spellable(name, max)).toBe(can);
  });

  test('every word comes by once before one comes back, also across rounds', () => {
    const pool = ['kat', 'vis', 'zon', 'bus', 'uil', 'ei'].map((name) => ({ name }));
    const drawn = [...drawWords(pool, 3), ...drawWords(pool, 3)];
    expect(new Set(drawn).size).toBe(6);
  });

  test('a small pool gives a short round', () => {
    expect(drawWords([{ name: 'kat' }, { name: 'vis' }], 5)).toHaveLength(2);
  });
});

describe('questions', () => {
  const items: Item[] = [
    { name: 'aap', letter: 'a', image: 'aap.svg' },
    { name: 'appel', letter: 'a', image: 'appel.svg' },
    { name: 'Bluey', letter: 'b', image: 'bluey.jpg', fav: true },
  ];

  test('a letter question has the right letter and two others to choose from', () => {
    for (const { item, letter, options } of times(100, () => letterQuestion(items, []))) {
      expect(letter).toBe(item.letter);
      expect(options).toContain(letter);
      expect(new Set(options).size).toBe(3);
    }
  });

  test('a letter question avoids pictures he just had', () => {
    const recent = ['aap', 'Bluey'];
    settings.set({ childName: 'A' });
    const names = times(20, () => letterQuestion(items.slice(0, 2), [...recent]).item.name);
    expect(new Set(names)).toEqual(new Set(['appel']));
  });

  test('counting and sums have the answer once among three choices from 0 to 10', () => {
    const counts = times(200, () => countQuestion(items)).map((q) => ({ answer: q.target, options: q.options }));
    const sums = times(40, sumRound)
      .flat()
      .map((s) => s.ask())
      .flatMap((q) => (q.kind === 'sum' ? { answer: q.sum.answer, options: q.options } : []));
    expect(sums).toHaveLength(200);
    for (const { answer, options } of [...counts, ...sums]) {
      expect(options).toContain(answer);
      expect(new Set(options).size).toBe(3);
      expect(options.filter((n) => n < 0 || n > 10)).toEqual([]);
    }
  });

  test('rounds of writing and drawing have no repeats', () => {
    expect(new Set(writeRound('abc').map((s) => JSON.stringify(s.ask()))).size).toBe(5);
    expect(new Set(drawRound().map((s) => JSON.stringify(s.ask()))).size).toBe(3);
  });
});
