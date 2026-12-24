// Every sentence the app speaks is built here, so the recording generator
// (tools/generate-audio) can make an audio clip for each one.
// A "part" is either a string (played from a recording if there is one,
// otherwise spoken by the device voice) or an item's name.
import { ALPHABET, STARTER_WORDS, NUMBER_WORDS, PRAISE, RETRY, firstLetter } from './data.js';
import { DRAWINGS } from './drawings.js';

const L = (letter) => letter.toUpperCase();
const isDigit = (c) => /^[0-9]$/.test(c);

// Starter words get a whole sentence recorded; favourites get the sentence
// around their (recorded) name.
export const phrases = {
  letterIntro: (letter, item) => item && !item.fav
    ? [`${L(letter)}. ${L(letter)} van ${item.name}.`]
    : item ? [`${L(letter)}. ${L(letter)} van`, { name: item }] : [`${L(letter)}.`],
  whereStarts: (item) => item.fav
    ? ['Waar begint', { name: item }, 'mee?']
    : [`Waar begint ${item.name} mee?`],
  correct: (praise, item) => item.fav
    ? [praise, { name: item }, `begint met de ${L(item.letter)}.`]
    : [praise, `${item.name} begint met de ${L(item.letter)}.`],
  wrongLetter: (letter, retry) => [`Dat is de ${L(letter)}.`, retry],
  howMany: () => ['Hoeveel zie je er?'],
  count: (n) => [NUMBER_WORDS[n]],
  rightNumber: (praise, n) => [praise, `Het zijn er ${NUMBER_WORDS[n]}.`],
  wrongNumber: (n) => [`Dat is ${NUMBER_WORDS[n]}.`, 'Tel maar mee!'],
  roundDone: () => ['Hoera! Je hebt een ster verdiend!'],
  spellPrompt: (item) => item.fav
    ? ['Hoe schrijf je', { name: item }]
    : [`Hoe schrijf je ${item.name}?`],
  spellDone: (praise, item) => item.fav
    ? [praise, { name: item }]
    : [praise, `Je hebt ${item.name} geschreven!`],
  sumAsk: ({ a, b, op }) => [`Hoeveel is ${NUMBER_WORDS[a]} ${op === '+' ? 'plus' : 'min'} ${NUMBER_WORDS[b]}?`],
  sumRight: (praise, { a, b, op, answer }) =>
    [praise, `${NUMBER_WORDS[a]} ${op === '+' ? 'plus' : 'min'} ${NUMBER_WORDS[b]} is ${NUMBER_WORDS[answer]}.`],
  // For writing, `char` is a letter or a digit.
  writeStart: (char) => [isDigit(char) ? `${NUMBER_WORDS[char]}.` : `${L(char)}.`, 'Begin bij de groene stip.'],
  writeRetry: () => ['Begin bij de groene stip.'],
  writeMemory: (praise) => [praise, 'Nu uit je hoofd!'],
  writeDone: (praise, char) => [praise, `Je kunt de ${isDigit(char) ? NUMBER_WORDS[char] : L(char)} schrijven!`],
  drawStart: (d) => [`Teken ${d.name}.`, d.steps[0].say],
  drawStep: (step) => [step.say],
  drawFollow: () => ['Volg de stippeltjes.'],
  drawAlone: (praise) => [praise, 'Nu helemaal zelf!'],
  drawDone: (praise, d) => [praise, `Je hebt ${d.name} getekend!`],
};

// All fixed strings, for the generator.
export function allFixedPhrases() {
  const out = new Set();
  const add = (parts) => parts.forEach((p) => typeof p === 'string' && out.add(p));
  const fav = { fav: true, name: 'x' };
  for (const letter of ALPHABET) {
    add(phrases.letterIntro(letter, null));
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
    add(phrases.letterIntro(item.letter, item));
    add(phrases.whereStarts(item));
    add(phrases.correct('', item));
    add(phrases.spellPrompt(item));
    add(phrases.spellDone('', item));
  }
  add(phrases.spellPrompt(fav));
  add(phrases.whereStarts(fav));
  add(phrases.howMany());
  for (let n = 1; n <= 10; n++) {
    add(phrases.count(n));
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
  PRAISE.forEach((p) => out.add(p));
  RETRY.forEach((r) => out.add(r));
  out.delete('');
  return [...out];
}
