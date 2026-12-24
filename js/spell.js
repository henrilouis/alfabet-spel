// Spelling whole words: see a picture, hear the word, type it letter by
// letter with the iPad's keyboard (or a real keyboard).
import { ALPHABET, STARTER_WORDS, PRAISE, firstLetter } from './data.js';
import { phrases } from './phrases.js';
import { speak } from './speech.js';
import { favourites, progress } from './store.js';
import {
  el, screen, backButton, picture, pick, shuffle, roundDots, rewardScreen, showLetter, icon, startBuild, buildPanel, correct,
} from './ui.js';

const ROUND_SIZE = 5;
const MAX_LENGTH = 5; // short words for now
const DECK_KEY = 'alfabet-spel:woorden';

// Words he can spell with the 26 letters: no accents (pinguïn) or spaces.
// One hidden text field, kept for the whole round, receives the iPad's own
// keyboard. It stays focused between words so the keyboard stays open.
let input = null;
let currentPress = null;

function typingField() {
  if (input) return input;
  input = document.createElement('input');
  Object.assign(input, { type: 'text', className: 'type-field', autocomplete: 'off', spellcheck: false });
  input.setAttribute('autocorrect', 'off');
  input.setAttribute('autocapitalize', 'none');
  input.setAttribute('enterkeyhint', 'done');
  input.setAttribute('aria-label', 'Typ het woord');
  input.addEventListener('input', () => {
    const typed = input.value;
    input.value = '';
    for (const ch of typed.toLowerCase()) if (ALPHABET.includes(ch)) currentPress?.(ch);
  });
  input.addEventListener('focus', () => document.body.classList.add('typing'));
  input.addEventListener('blur', () => document.body.classList.remove('typing'));
  // The field can have focus without a keyboard on screen. Then the button to
  // open it has to stay, so look at how much of the screen is covered.
  const viewport = window.visualViewport;
  viewport?.addEventListener('resize', () => {
    document.body.classList.toggle('keyboard-open', window.innerHeight - viewport.height > 120);
  });
  document.body.append(input);
  return input;
}

// The iPad only opens its keyboard while handling a tap. Call this directly in
// a tap handler (before any await) when a word comes next.
export function openKeyboard() {
  typingField().focus();
}

export function stopTyping() {
  currentPress = null;
  input?.blur();
}

const spellable = (name, max) => /^[a-z]+$/i.test(name) && name.length <= max;

async function wordPool() {
  const favs = (await favourites.all())
    .filter((f) => spellable(f.name, 8))
    .map((f) => ({ ...f, fav: true }));
  const starters = STARTER_WORDS
    .filter((w) => spellable(w.word, MAX_LENGTH))
    .map((w) => ({ name: w.word, letter: firstLetter(w.word), image: w.image }));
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

export async function pickWords(n) {
  return drawWords(await wordPool(), n);
}

export async function startSpellRound(goHome) {
  openKeyboard();
  const words = await pickWords(ROUND_SIZE);
  startBuild(words.length);
  let i = 0;
  const next = () => {
    if (i >= words.length) {
      stopTyping();
      return rewardScreen(() => startSpellRound(goHome), goHome);
    }
    spellWord(words[i], i + 1, words.length, next, goHome);
    i++;
  };
  next();
}

// `single`: a word between other kinds of questions, so the keyboard has to
// close again afterwards.
export function spellWord(item, n, total, next, goHome, { single = false } = {}) {
  const word = item.name.toLowerCase();
  let pos = 0;
  let wrongHere = 0;
  let finished = false;

  const field = typingField();
  const slots = [...word].map(() => el('span', { class: 'slot' }));
  const focusField = () => field.focus();
  // Leaving the field first makes the iPad open the keyboard again.
  const reopen = () => { field.blur(); field.focus(); };
  const typeButton = el('button', { class: 'pill type-button', onclick: reopen }, icon('keyboard'), 'Tik hier om te typen');

  function markCurrent() {
    slots.forEach((s, i) => s.classList.toggle('now', i === pos && !finished));
  }

  function press(l) {
    if (finished) return;
    if (l === word[pos]) {
      slots[pos].textContent = showLetter(l);
      slots[pos].classList.remove('ghost', 'wrong');
      slots[pos].classList.add('filled');
      pos++;
      wrongHere = 0;
      if (pos === word.length) return done();
      speak([`${l.toUpperCase()}.`]);
      markCurrent();
    } else {
      wrongHere++;
      const slot = slots[pos];
      slot.classList.remove('wrong');
      void slot.offsetWidth; // restart the shake animation
      slot.classList.add('wrong');
      setTimeout(() => slot.classList.remove('wrong'), 600);
      speak(phrases.wrongLetter(l, ''));
      // After two misses, show which letter comes next.
      if (wrongHere >= 2) {
        slots[pos].textContent = showLetter(word[pos]);
        slots[pos].classList.add('ghost');
      }
    }
  }

  async function done() {
    finished = true;
    markCurrent();
    progress.record(`woord:${word}`, true);
    correct();
    await speak(phrases.spellDone(pick(PRAISE), item));
    setTimeout(leave(next), 600);
  }

  currentPress = press;

  let left = false;
  const leave = (to) => () => {
    if (left) return;
    left = true;
    if (single || to !== next) stopTyping();
    to();
  };

  const prompt = phrases.spellPrompt(item);
  screen(el('main', { class: 'spell-screen' },
    backButton(leave(goHome)),
    roundDots(n, total),
    buildPanel(),
    el('button', { class: 'q-picture small', 'aria-label': 'Nog een keer horen', onclick: () => speak(prompt) }, picture(item)),
    el('div', { class: 'slots', onclick: focusField }, slots),
    typeButton,
  ));
  markCurrent();
  speak(prompt);
  // Usually it already has focus, from openKeyboard() or the previous word.
  focusField();
}
