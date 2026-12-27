// Every sentence the app speaks is built here, so the recording generator
// (tools/generate_audio_google.py) can make an audio clip for each one.
// A "part" is either a string (played from a recording if there is one,
// otherwise spoken by the device voice) or an item's name.
import { ALPHABET, STARTER_WORDS, NUMBER_WORDS, PRAISE, RETRY, firstLetter } from './data.ts';
import { DRAWINGS, type Drawing, type DrawStep } from './drawings.ts';
import type { Item, Part, Sum } from './types.ts';

// The word for 0 to 10.
const word = (n: number | string) => NUMBER_WORDS[Number(n)]!;

const L = (letter: string | null) => (letter ?? '').toUpperCase();
const isDigit = (c: string) => /^[0-9]$/.test(c);

// Starter words get a whole sentence recorded; favourites get the sentence
// around their (recorded) name.
export const phrases = {
  letterIntro: (letter: string, item?: Item): Part[] =>
    item && !item.fav
      ? [`${L(letter)}. ${L(letter)} van ${item.name}.`]
      : item
        ? [`${L(letter)}. ${L(letter)} van`, { name: item }]
        : [`${L(letter)}.`],
  whereStarts: (item: Item): Part[] =>
    item.fav ? ['Waar begint', { name: item }, 'mee?'] : [`Waar begint ${item.name} mee?`],
  correct: (praise: string, item: Item): Part[] =>
    item.fav
      ? [praise, { name: item }, `begint met de ${L(item.letter)}.`]
      : [praise, `${item.name} begint met de ${L(item.letter)}.`],
  wrongLetter: (letter: string, retry: string): Part[] => [`Dat is de ${L(letter)}.`, retry],
  howMany: (): Part[] => ['Hoeveel zie je er?'],
  count: (n: number): string => word(n),
  rightNumber: (praise: string, n: number): Part[] => [praise, `Het zijn er ${word(n)}.`],
  wrongNumber: (n: number): Part[] => [`Dat is ${word(n)}.`, 'Tel maar mee!'],
  roundDone: (): Part[] => ['Hoera! Je hebt een ster verdiend!'],
  spellPrompt: (item: Item): Part[] =>
    item.fav ? ['Hoe schrijf je', { name: item }] : [`Hoe schrijf je ${item.name}?`],
  spellDone: (praise: string, item: Item): Part[] =>
    item.fav ? [praise, { name: item }] : [praise, `Je hebt ${item.name} geschreven!`],
  sumAsk: ({ a, b, op }: Omit<Sum, 'answer'>): Part[] => [
    `Hoeveel is ${word(a)} ${op === '+' ? 'plus' : 'min'} ${word(b)}?`,
  ],
  sumRight: (praise: string, { a, b, op, answer }: Sum): Part[] => [
    praise,
    `${word(a)} ${op === '+' ? 'plus' : 'min'} ${word(b)} is ${word(answer)}.`,
  ],
  // For writing, `char` is a letter or a digit.
  writeStart: (char: string): Part[] => [isDigit(char) ? `${word(char)}.` : `${L(char)}.`, 'Begin bij de groene stip.'],
  writeRetry: (): Part[] => ['Begin bij de groene stip.'],
  writeMemory: (praise: string): Part[] => [praise, 'Nu uit je hoofd!'],
  writeDone: (praise: string, char: string): Part[] => [
    praise,
    `Je kunt de ${isDigit(char) ? word(char) : L(char)} schrijven!`,
  ],
  drawStart: (d: Drawing): Part[] => [`Teken ${d.name}.`, d.steps[0]!.say],
  drawStep: (step: DrawStep): Part[] => [step.say],
  drawFollow: (): Part[] => ['Volg de stippeltjes.'],
  drawAlone: (praise: string): Part[] => [praise, 'Nu helemaal zelf!'],
  drawDone: (praise: string, d: Drawing): Part[] => [praise, `Je hebt ${d.name} getekend!`],
};

// All fixed strings, for the generator.
export function allFixedPhrases(): string[] {
  const out = new Set<string>();
  const add = (parts: Part[]) =>
    parts.forEach((p) => {
      if (typeof p === 'string') out.add(p);
    });
  const fav: Item = { fav: true, name: 'x', letter: 'x' };
  for (const letter of ALPHABET) {
    add(phrases.letterIntro(letter));
    add(phrases.letterIntro(letter, fav));
    add(phrases.correct('', { ...fav, letter }));
    add(phrases.wrongLetter(letter, ''));
    add(phrases.writeStart(letter));
    add(phrases.writeDone('', letter));
  }
  for (let d = 0; d <= 9; d++) {
    add(phrases.writeStart(String(d)));
    add(phrases.writeDone('', String(d)));
  }
  add(phrases.writeRetry());
  add(phrases.writeMemory(''));
  for (const d of DRAWINGS) {
    add(phrases.drawStart(d));
    d.steps.forEach((step) => add(phrases.drawStep(step)));
    add(phrases.drawDone('', d));
  }
  add(phrases.drawFollow());
  add(phrases.drawAlone(''));
  for (const w of STARTER_WORDS) {
    const item = { name: w.word, letter: firstLetter(w.word) };
    add(phrases.letterIntro(item.letter!, item));
    add(phrases.whereStarts(item));
    add(phrases.correct('', item));
    add(phrases.spellPrompt(item));
    add(phrases.spellDone('', item));
  }
  add(phrases.spellPrompt(fav));
  add(phrases.whereStarts(fav));
  add(phrases.howMany());
  for (let n = 1; n <= 10; n++) {
    add([phrases.count(n)]);
    add(phrases.rightNumber('', n));
    add(phrases.wrongNumber(n));
  }
  add(phrases.roundDone());
  for (let a = 1; a <= 10; a++) {
    for (let b = 1; b <= 10; b++) {
      if (a + b <= 10) {
        add(phrases.sumAsk({ a, b, op: '+' }));
        add(phrases.sumRight('', { a, b, op: '+', answer: a + b }));
      }
      if (b < a) {
        add(phrases.sumAsk({ a, b, op: '-' }));
        add(phrases.sumRight('', { a, b, op: '-', answer: a - b }));
      }
    }
  }
  add([...PRAISE, ...RETRY]);
  out.delete('');
  return [...out];
}
