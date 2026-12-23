// Spelling whole words: see a picture, hear the word, type it letter by
// letter on the on-screen keyboard (or a real keyboard).
import { ALPHABET, STARTER_WORDS, PRAISE, firstLetter } from './data.js';
import { phrases } from './phrases.js';
import { speak } from './speech.js';
import { favourites, progress } from './store.js';
import {
  el, screen, backButton, picture, celebrate, pick, shuffle, roundDots, rewardScreen, showLetter,
} from './ui.js';

const ROUND_SIZE = 5;
const MAX_LENGTH = 5; // short words for now
const DECK_KEY = 'alfabet-spel:woorden';

// Words he can spell with the 26 letters: no accents (pinguïn) or spaces.
const spellable = (name, max) => /^[a-z]+$/i.test(name) && name.length <= max;

async function wordPool() {
  const favs = (await favourites.all())
    .filter((f) => spellable(f.name, 8))
    .map((f) => ({ ...f, fav: true }));
  const starters = STARTER_WORDS
    .filter((w) => spellable(w.word, MAX_LENGTH))
    .map((w) => ({ name: w.word, letter: firstLetter(w.word), emoji: w.emoji, image: w.image }));
  return [...favs, ...starters];
}

// Like a deck of cards, kept between rounds, so words don't repeat too soon.
function drawWords(pool, n) {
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

export async function startSpellRound(goHome) {
  const pool = await wordPool();
  const words = drawWords(pool, ROUND_SIZE);
  let i = 0;
  const next = () => {
    if (i >= words.length) return rewardScreen(() => startSpellRound(goHome), goHome);
    spellWord(words[i], i + 1, words.length, next, goHome);
    i++;
  };
  next();
}

function spellWord(item, n, total, next, goHome) {
  const word = item.name.toLowerCase();
  let pos = 0;
  let wrongHere = 0;
  let finished = false;

  const slots = [...word].map(() => el('span', { class: 'slot' }));
  const keys = new Map();
  const keyboard = el('div', { class: 'keyboard' }, ALPHABET.map((l) => {
    const k = el('button', { class: 'key', onclick: () => press(l) }, showLetter(l));
    keys.set(l, k);
    return k;
  }));

  function markCurrent() {
    slots.forEach((s, i) => s.classList.toggle('now', i === pos && !finished));
  }

  function press(l) {
    if (finished) return;
    const key = keys.get(l);
    if (l === word[pos]) {
      slots[pos].textContent = showLetter(l);
      slots[pos].classList.remove('ghost');
      slots[pos].classList.add('filled');
      keys.forEach((k) => k.classList.remove('hint'));
      pos++;
      wrongHere = 0;
      if (pos === word.length) return done();
      speak([`${l.toUpperCase()}.`]);
      markCurrent();
    } else {
      wrongHere++;
      key.classList.remove('wrong');
      void key.offsetWidth; // restart the shake animation
      key.classList.add('wrong');
      setTimeout(() => key.classList.remove('wrong'), 700);
      speak(phrases.wrongLetter(l, ''));
      // After two misses, show which letter comes next.
      if (wrongHere >= 2) {
        slots[pos].textContent = showLetter(word[pos]);
        slots[pos].classList.add('ghost');
        keys.get(word[pos]).classList.add('hint');
      }
    }
  }

  async function done() {
    finished = true;
    markCurrent();
    progress.record(`woord:${word}`, true);
    celebrate(20);
    await speak(phrases.spellDone(pick(PRAISE), item));
    setTimeout(leave(next), 600);
  }

  const onKey = (e) => {
    const l = e.key?.toLowerCase();
    if (l && l.length === 1 && ALPHABET.includes(l)) press(l);
  };
  document.addEventListener('keydown', onKey);

  let left = false;
  const leave = (to) => () => {
    if (left) return;
    left = true;
    document.removeEventListener('keydown', onKey);
    to();
  };

  const prompt = phrases.spellPrompt(item);
  screen(el('main', { class: 'spell-screen' },
    backButton(leave(goHome)),
    roundDots(n, total),
    el('button', { class: 'q-picture small', 'aria-label': 'Nog een keer horen', onclick: () => speak(prompt) }, picture(item)),
    el('div', { class: 'slots' }, slots),
    keyboard,
  ));
  markCurrent();
  speak(prompt);
}
