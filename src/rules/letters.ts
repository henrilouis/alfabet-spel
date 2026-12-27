// Which letter comes next, and how hard he finds things.
import { ALPHABET } from './data.ts';
import { shuffle, weightedPick } from './random.ts';
import { load, progress, save, settings } from './store.ts';
import type { CharacterSet } from './types.ts';

// Letters are shown as capitals or not, whichever a parent chose.
export function showLetter(letter: string): string {
  return settings.get().uppercase ? letter.toUpperCase() : letter;
}

export function difficulty(key: string): number {
  const e = progress.get()[key];
  if (!e) return 1.5; // new things come up fairly often
  return Math.max(0.4, 1 + e.fout * 1.5 - e.goed * 0.25);
}

// A deck of letters, kept between rounds, so every letter comes up before
// any letter repeats. Letters he gets wrong go back near the front.
const DECK_KEY = 'alfabet-spel:stapel';

const readDeck = () => load<string[]>(DECK_KEY, []);
const saveDeck = (deck: string[]) => save(DECK_KEY, deck);

export function drawLetter(available: string[]): string {
  let deck = readDeck().filter((l) => available.includes(l));
  if (!deck.length) deck = shuffle(available);
  const nameLetters = settings.get().childName.toLowerCase();
  // Choose among the first few so hard letters and his name's letters come sooner.
  const front = deck.slice(0, 4);
  const letter = weightedPick(front, (l) => difficulty(`letter:${l}`) * (nameLetters.includes(l) ? 1.5 : 1));
  deck.splice(deck.indexOf(letter), 1);
  saveDeck(deck);
  return letter;
}

export function takeLetter(letter: string) {
  saveDeck(readDeck().filter((l) => l !== letter));
}

export function letterAgainSoon(letter: string) {
  const deck = readDeck().filter((l) => l !== letter);
  deck.splice(Math.min(3, deck.length), 0, letter);
  saveDeck(deck);
}

// ---------- letters and digits to write ----------

export const CHARACTERS: Record<CharacterSet, string[]> = {
  ABC: ALPHABET.map((l) => l.toUpperCase()),
  abc: ALPHABET,
  123: [...'0123456789'],
};

// The ones he hasn't written yet first, then the ones he wrote least.
export function pickCharacters(set: CharacterSet, n: number): string[] {
  const written = progress.get();
  const nameLetters = settings.get().childName.toLowerCase();
  return shuffle(CHARACTERS[set])
    .map((c) => ({
      c,
      score: (written[`schrijf:${c}`]?.goed ?? 0) - (nameLetters.includes(c.toLowerCase()) ? 0.5 : 0) + Math.random(),
    }))
    .sort((a, b) => a.score - b.score)
    .slice(0, n)
    .map((x) => x.c);
}
