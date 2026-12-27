// What a round asks, question by question. The screens for the questions are in
// src/questions.
import { ALPHABET, COUNT_PICTURES } from './data.ts';
import { DRAWINGS, type Drawing } from './drawings.ts';
import { allItems } from './items.ts';
import { difficulty, drawLetter, pickCharacters, takeLetter } from './letters.ts';
import { MIX, MIX_NO_NUMBERS, planRound, type Kind } from './plan.ts';
import { pick, shuffle, weightedPick } from './random.ts';
import { progress, settings } from './store.ts';
import { drawSums } from './sums.ts';
import type { CharacterSet, Item, Sum } from './types.ts';
import { pickWords } from './words.ts';

export interface LetterQuestion {
  kind: 'letter';
  item: Item;
  letter: string;
  options: string[];
}
export interface CountQuestion {
  kind: 'count';
  target: number;
  options: number[];
  image: string;
}
export interface SumQuestion {
  kind: 'sum';
  sum: Sum;
  options: number[];
  image: string;
}
export interface WordQuestion {
  kind: 'word';
  item: Item;
}
interface WriteQuestion {
  kind: 'write';
  char: string;
}
interface DrawQuestion {
  kind: 'draw';
  drawing: Drawing;
}
export type Question = LetterQuestion | CountQuestion | SumQuestion | WordQuestion | WriteQuestion | DrawQuestion;

// A question is only made up when it is asked, because a letter he gets wrong
// changes which letters come next.
export interface Step {
  kind: Kind;
  ask: () => Question;
}

const WORDS_PER_ROUND = 5;
const SUMS_PER_ROUND = 5;
export const CHARACTERS_PER_ROUND = 5;
export const DRAWINGS_PER_ROUND = 3;

const step = (question: Question): Step => ({ kind: question.kind, ask: () => question });
const wordStep = (item: Item) => step({ kind: 'word', item });
const writeStep = (char: string) => step({ kind: 'write', char });
const drawStep = (drawing: Drawing) => step({ kind: 'draw', drawing });

export const wordRound = async (): Promise<Step[]> => (await pickWords(WORDS_PER_ROUND)).map(wordStep);
export const writeRound = (set: CharacterSet): Step[] => pickCharacters(set, CHARACTERS_PER_ROUND).map(writeStep);
export const drawRound = (): Step[] => pickDrawings(DRAWINGS_PER_ROUND).map(drawStep);
export const sumRound = (): Step[] => drawSums(SUMS_PER_ROUND).map((sum) => step(sumQuestion(sum)));

// Spelen: everything mixed.
export async function mixedRound(): Promise<Step[]> {
  const { numberRounds, uppercase } = settings.get();
  const mix = numberRounds ? MIX : MIX_NO_NUMBERS;
  const letters = uppercase ? 'ABC' : 'abc';
  const [items, words] = await Promise.all([allItems(), pickWords(mix.word)]);
  // One letter and one digit, or only letters without numbers.
  const characters = numberRounds
    ? shuffle([...pickCharacters(letters, 1), ...pickCharacters('123', 1)])
    : pickCharacters(letters, mix.write);
  const recent = words.map((w) => w.name);
  const waiting: Record<Kind, Step[]> = {
    letter: Array.from({ length: mix.letter }, () => ({ kind: 'letter', ask: () => letterQuestion(items, recent) })),
    count: Array.from({ length: mix.count }, () => step(countQuestion(items))),
    sum: drawSums(mix.sum).map((sum) => step(sumQuestion(sum))),
    word: words.map(wordStep),
    write: characters.map(writeStep),
    draw: pickDrawings(mix.draw).map(drawStep),
  };
  return planRound(mix).flatMap((kind) => waiting[kind].pop() ?? []);
}

// `recent` has the names not to use: words he has to spell in this round and
// pictures he already had. The new one is added.
export function letterQuestion(items: Item[], recent: string[]): LetterQuestion {
  const { item, letter } = pickPicture(
    items.filter((i) => i.letter),
    recent,
  );
  recent.push(item.name);
  const others = shuffle(ALPHABET.filter((l) => l !== letter)).slice(0, 2);
  return { kind: 'letter', item, letter, options: shuffle([letter, ...others]) };
}

function pickPicture(items: Item[], recent: string[]): { item: Item; letter: string } {
  const fresh = (list: Item[]) => list.filter((i) => !recent.includes(i.name));
  // About a third of the questions use one of his favourites, when there are any.
  const favs = fresh(items.filter((i) => i.fav));
  if (favs.length && Math.random() < 0.35) {
    const item = pick(favs);
    const letter = item.letter ?? '';
    takeLetter(letter);
    return { item, letter };
  }
  const letter = drawLetter([...new Set(items.flatMap((i) => i.letter ?? []))]);
  const forLetter = items.filter((i) => i.letter === letter);
  const options = fresh(forLetter).length ? fresh(forLetter) : forLetter;
  const favOptions = options.filter((i) => i.fav);
  return { item: pick(favOptions.length && Math.random() < 0.6 ? favOptions : options), letter };
}

export function countQuestion(items: Item[]): CountQuestion {
  // 7, 8 and 9 are the tricky ones, so they come up much more often.
  const target = weightedPick(
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    (n) => ([7, 8, 9].includes(n) ? 3 : 1) * difficulty(`getal:${n}`),
  );
  const near = [target - 1, target + 1, 7, 8, 9].filter((n) => n >= 1 && n <= 10 && n !== target);
  const photos = items.filter((i) => i.fav).flatMap((i) => i.image ?? []);
  return {
    kind: 'count',
    target,
    options: shuffle([target, ...shuffle([...new Set(near)]).slice(0, 2)]),
    image: pick(photos.length && Math.random() < 0.5 ? photos : COUNT_PICTURES),
  };
}

function sumQuestion(sum: Sum): SumQuestion {
  const { answer } = sum;
  const near = [answer - 1, answer + 1, answer - 2, answer + 2].filter((x) => x >= 0 && x <= 10);
  return {
    kind: 'sum',
    sum,
    options: shuffle([answer, ...shuffle(near).slice(0, 2)]),
    image: pick(COUNT_PICTURES),
  };
}

// The drawings he made least often come first.
function pickDrawings(n: number): Drawing[] {
  const drawn = progress.get();
  const made = (d: Drawing) => drawn[`teken:${d.id}`]?.goed ?? 0;
  return shuffle(DRAWINGS)
    .sort((a, b) => made(a) - made(b))
    .slice(0, n);
}
