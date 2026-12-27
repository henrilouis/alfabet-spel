// Which letter comes next, and how hard he finds things.
import { shuffle, weightedPick } from './random.js';
import { settings, progress } from './store.js';

export function difficulty(key) {
  const e = progress.get()[key];
  if (!e) return 1.5; // new things come up fairly often
  return Math.max(0.4, 1 + e.fout * 1.5 - e.goed * 0.25);
}

// A deck of letters, kept between rounds, so every letter comes up before
// any letter repeats. Letters he gets wrong go back near the front.
const DECK_KEY = 'alfabet-spel:stapel';

function readDeck() {
  try { return JSON.parse(localStorage.getItem(DECK_KEY) || '[]'); } catch { return []; }
}

function saveDeck(deck) {
  localStorage.setItem(DECK_KEY, JSON.stringify(deck));
}

export function drawLetter(available) {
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

export function takeLetter(letter) {
  saveDeck(readDeck().filter((l) => l !== letter));
}

export function letterAgainSoon(letter) {
  const deck = readDeck().filter((l) => l !== letter);
  deck.splice(Math.min(3, deck.length), 0, letter);
  saveDeck(deck);
}
