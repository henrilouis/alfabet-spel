// Which words he gets to spell. The screen for them is in spell.js.
import { STARTER_WORDS, firstLetter } from './data.js';
import { shuffle } from './random.js';
import { favourites } from './store.js';

const MAX_LENGTH = 5; // short words for now
const DECK_KEY = 'alfabet-spel:woorden';

// Words he can spell with the 26 letters: no accents (pinguïn) or spaces.
export const spellable = (name, max) => /^[a-z]+$/i.test(name) && name.length <= max;

export async function wordPool() {
  const favs = (await favourites.all())
    .filter((f) => spellable(f.name, 8))
    .map((f) => ({ ...f, fav: true }));
  const starters = STARTER_WORDS
    .filter((w) => spellable(w.word, MAX_LENGTH))
    .map((w) => ({ name: w.word, letter: firstLetter(w.word), image: w.image }));
  return [...favs, ...starters];
}

// Like a deck of cards, kept between rounds, so words don't repeat too soon.
export function drawWords(pool, n) {
  let deck;
  try { deck = JSON.parse(localStorage.getItem(DECK_KEY) || '[]'); } catch { deck = []; }
  const names = pool.map((w) => w.name);
  deck = deck.filter((d) => names.includes(d));
  const out = [];
  while (out.length < n) {
    if (!deck.length) deck = shuffle(names).filter((d) => !out.includes(d));
    if (!deck.length) break;
    out.push(deck.shift());
  }
  localStorage.setItem(DECK_KEY, JSON.stringify(deck));
  return out.map((name) => pool.find((w) => w.name === name));
}

export async function pickWords(n) {
  return drawWords(await wordPool(), n);
}
