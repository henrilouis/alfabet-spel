import {
  ALPHABET, STARTER_WORDS, COUNT_PICTURES, PRAISE, RETRY, firstLetter,
} from './data.js';
import { speak, preload, canRecord, startRecording } from './speech.js';
import { phrases } from './phrases.js';
import {
  pick, shuffle, weightedPick, el, showLetter, picture, screen,
  backButton as back, icon, roundDots, rewardScreen, startBuild, buildPanel, correct,
} from './ui.js';
import { writeScreen, traceLetter, pickChars } from './write.js';
import { drawScreen, traceDrawing, pickDrawings } from './draw.js';
import { startSpellRound, spellWord, pickWords, openKeyboard, stopTyping } from './spell.js';
import { startMathRound, sumQuestion, drawSums } from './math.js';

const backButton = (to = home) => back(to);
import { favourites, settings, progress, resizeImage } from './store.js';

async function allItems() {
  const favs = (await favourites.all()).map((f) => ({ ...f, fav: true }));
  const starters = STARTER_WORDS.map((w) => ({ name: w.word, letter: firstLetter(w.word), image: w.image }));
  return { favs, starters, all: [...favs, ...starters] };
}

// ---------- home ----------

async function home() {
  const s = settings.get();
  const stars = progress.stars();
  screen(
    el('main', { class: 'home' },
      el('h1', { class: 'title' }, ...'ALFABET'.split('').map((c, i) => el('span', { style: `--i:${i}` }, c))),
      s.childName ? el('p', { class: 'hello' }, `Hoi ${s.childName}!`) : null,
      el('div', { class: 'home-buttons' },
        el('button', { class: 'big play', onclick: () => startRound() }, icon('play'), el('span', {}, 'Spelen')),
        el('button', { class: 'big letters', onclick: lettersScreen }, el('span', { class: 'glyph' }, 'Aa'), el('span', {}, 'Letters')),
        el('button', { class: 'big write', onclick: () => writeScreen(home) }, icon('pencil'), el('span', {}, 'Schrijven')),
        el('button', { class: 'big draw', onclick: () => drawScreen(home) }, icon('brush'), el('span', {}, 'Tekenen')),
        el('button', { class: 'big words', onclick: () => startSpellRound(home) }, icon('keyboard'), el('span', {}, 'Woorden')),
        el('button', { class: 'big math', onclick: () => startMathRound(home) }, icon('math'), el('span', {}, 'Rekenen')),
      ),
      el('p', { class: 'stars', 'aria-label': `${stars} sterren` }, `⭐ ${stars}`),
      parentGate(),
    ),
  );
}

// Hold for 2 seconds so a child doesn't wander into the settings.
function parentGate() {
  let timer;
  const btn = el('button', { class: 'parent-gate' }, 'Ouders (ingedrukt houden)');
  const start = (e) => {
    e.preventDefault();
    btn.classList.add('holding');
    timer = setTimeout(() => { btn.classList.remove('holding'); parentScreen(); }, 2000);
  };
  const stop = () => { clearTimeout(timer); btn.classList.remove('holding'); };
  btn.addEventListener('pointerdown', start);
  btn.addEventListener('pointerup', stop);
  btn.addEventListener('pointerleave', stop);
  btn.addEventListener('pointercancel', stop);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  return btn;
}

// ---------- letter overview ----------

async function lettersScreen() {
  const { all } = await allItems();
  const nameLetters = new Set(settings.get().childName.toLowerCase());
  const grid = el('div', { class: 'letter-grid' },
    ALPHABET.map((l) =>
      el('button', {
        class: `letter-tile${nameLetters.has(l) ? ' own' : ''}`,
        onclick: () => letterDetail(l, all),
      }, showLetter(l)),
    ),
  );
  screen(el('main', { class: 'letters-screen' }, backButton(), el('h2', {}, 'Letters'), grid));
}

function letterDetail(letter, all) {
  const matches = all.filter((i) => i.letter === letter);
  // Favourites first, so his own things show up.
  matches.sort((a, b) => (b.fav ? 1 : 0) - (a.fav ? 1 : 0));
  let idx = 0;
  const pic = el('div', { class: 'detail-picture' });
  const word = el('p', { class: 'detail-word' });

  const show = () => {
    const item = matches[idx % matches.length];
    pic.replaceChildren(item ? picture(item) : '');
    word.replaceChildren(item ? highlightFirst(item.name) : '');
    speak(phrases.letterIntro(letter, item));
  };

  const overlay = el('div', { class: 'overlay', onclick: (e) => { if (e.target === overlay) overlay.remove(); } },
    el('div', { class: 'detail' },
      el('button', { class: 'close', 'aria-label': 'Sluiten', onclick: () => overlay.remove() }, icon('close')),
      el('div', { class: 'detail-letter', onclick: show },
        el('span', {}, letter.toUpperCase()), el('span', { class: 'lower' }, letter)),
      pic, word,
      matches.length > 1 ? el('button', { class: 'next-word', onclick: () => { idx++; show(); } }, 'Nog een', icon('next')) : null,
    ),
  );
  document.body.append(overlay);
  show();
}

function highlightFirst(name) {
  return el('span', {}, el('b', {}, name.charAt(0)), name.slice(1));
}

// ---------- the game ----------

let round = null;

// What a round is made of. Without numbers (a parent setting) there are more
// letters and words instead.
const MIX = { letter: 3, count: 1, sum: 2, word: 2, write: 2, draw: 1 };
const MIX_NO_NUMBERS = { letter: 5, word: 3, write: 2, draw: 1 };

// Starts with a letter as a warm-up, and never the same kind twice in a row.
// A word only comes after a letter or a sum: the tap on the right answer there
// opens the keyboard (see openKeyboard). Writing and drawing have no tap, and after counting
// the keyboard would cover the things being counted aloud.
function planRound(mix) {
  const kinds = Object.entries(mix).flatMap(([kind, n]) => Array(n).fill(kind));
  let plan;
  do plan = shuffle(kinds);
  while (plan[0] !== 'letter' || plan.some((k, i) => k === plan[i - 1]
    || (k === 'word' && !['letter', 'sum'].includes(plan[i - 1]))));
  return plan;
}

async function startRound() {
  const s = settings.get();
  const mix = s.numberRounds ? MIX : MIX_NO_NUMBERS;
  const letterSet = s.uppercase ? 'ABC' : 'abc';
  const [items, words] = await Promise.all([allItems(), pickWords(mix.word)]);
  round = {
    n: 0,
    plan: planRound(mix),
    items,
    recent: [],
    words,
    wordNames: words.map((w) => w.name),
    sums: mix.sum ? drawSums(mix.sum) : [],
    // One letter and one digit, or only letters without numbers.
    chars: s.numberRounds
      ? shuffle([...pickChars(letterSet, 1), ...pickChars('123', 1)])
      : pickChars(letterSet, mix.write),
    drawings: pickDrawings(mix.draw),
  };
  startBuild(round.plan.length);
  preload([...PRAISE, ...RETRY]);
  nextQuestion();
}

function leaveRound() {
  round = null;
  stopTyping();
  home();
}

function keyboardIfWordNext() {
  if (round.plan[round.n] === 'word') openKeyboard();
}

// Go on after the praise, unless he left the round in the meantime.
function nextSoon(current) {
  setTimeout(() => { if (round === current) nextQuestion(); }, 400);
}

function nextQuestion() {
  const total = round.plan.length;
  if (round.n >= total) return roundDone();
  const kind = round.plan[round.n++];
  const { n } = round;
  if (kind === 'letter') letterQuestion();
  else if (kind === 'count') numberQuestion();
  else if (kind === 'sum') sumQuestion(round.sums.pop(), n, total, nextQuestion, leaveRound, { onRight: keyboardIfWordNext });
  else if (kind === 'word') spellWord(round.words.pop(), n, total, nextQuestion, leaveRound, { single: true });
  else if (kind === 'draw') traceDrawing(round.drawings.pop(), leaveRound, { n, total, next: nextQuestion, back: leaveRound });
  else traceLetter(round.chars.pop(), leaveRound, { n, total, next: nextQuestion, back: leaveRound });
}

function difficulty(key) {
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

function drawLetter(available) {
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

function takeLetter(letter) {
  saveDeck(readDeck().filter((l) => l !== letter));
}

function letterAgainSoon(letter) {
  const deck = readDeck().filter((l) => l !== letter);
  deck.splice(Math.min(3, deck.length), 0, letter);
  saveDeck(deck);
}

function letterQuestion() {
  const current = round;
  const { favs, all } = round.items;
  // Not a picture he just had, or one he has to spell in this round.
  const fresh = (list) => list.filter((i) => !round.recent.includes(i.name) && !round.wordNames.includes(i.name));
  let item;
  // About a third of the questions use one of his favourites, when there are any.
  const freshFavs = fresh(favs);
  if (freshFavs.length && Math.random() < 0.35) {
    item = pick(freshFavs);
    takeLetter(item.letter);
  } else {
    const available = [...new Set(all.map((i) => i.letter).filter(Boolean))];
    const letter = drawLetter(available);
    const forLetter = all.filter((i) => i.letter === letter);
    const options = fresh(forLetter).length ? fresh(forLetter) : forLetter;
    const favOptions = options.filter((i) => i.fav);
    item = favOptions.length && Math.random() < 0.6 ? pick(favOptions) : pick(options);
  }
  round.recent = [...round.recent.slice(-5), item.name];

  const others = shuffle(ALPHABET.filter((l) => l !== item.letter)).slice(0, 2);
  const options = shuffle([item.letter, ...others]);
  const prompt = phrases.whereStarts(item);

  const nameLine = el('p', { class: 'q-name hidden' }, highlightFirst(item.name));
  const pic = el('button', { class: 'q-picture', 'aria-label': 'Nog een keer horen', onclick: () => speak(prompt) }, picture(item));

  let wrongTries = 0;
  const buttons = options.map((l) => el('button', {
    class: 'choice',
    onclick: async (e) => {
      const btn = e.currentTarget;
      if (l === item.letter) {
        keyboardIfWordNext();
        progress.record(`letter:${l}`, wrongTries === 0);
        buttons.forEach((b) => { b.disabled = true; });
        btn.classList.add('right');
        nameLine.classList.remove('hidden');
        correct();
        await speak(phrases.correct(pick(PRAISE), item));
        nextSoon(current);
      } else {
        if (wrongTries === 0) letterAgainSoon(item.letter);
        wrongTries++;
        btn.classList.add('wrong');
        btn.disabled = true;
        speak(phrases.wrongLetter(l, pick(RETRY)));
      }
    },
  }, showLetter(l)));

  screen(el('main', { class: 'question' },
    backButton(leaveRound),
    roundDots(round.n, round.plan.length),
    buildPanel(),
    pic, nameLine,
    el('div', { class: 'choices' }, buttons),
  ));
  speak(prompt);
}

function numberQuestion() {
  const current = round;
  // 7, 8 and 9 are the tricky ones, so they come up much more often.
  const numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const target = weightedPick(numbers, (n) =>
    ([7, 8, 9].includes(n) ? 3 : 1) * difficulty(`getal:${n}`));
  const near = [target - 1, target + 1, 7, 8, 9].filter((n) => n >= 1 && n <= 10 && n !== target);
  const others = shuffle([...new Set(near)]).slice(0, 2);
  const options = shuffle([target, ...others]);

  const favWithImage = round.items.favs.filter((f) => f.image);
  const thing = favWithImage.length && Math.random() < 0.5
    ? { image: pick(favWithImage).image }
    : { image: pick(COUNT_PICTURES) };

  // Lay things out in rows of five, like a ten-frame, so counting is easier.
  const frame = el('div', { class: 'ten-frame', 'aria-label': `${target} dingen` });
  for (let i = 0; i < 10; i++) {
    const cell = el('div', { class: 'cell' });
    if (i < target) cell.append(picture(thing, 'count-item'));
    frame.append(cell);
  }

  const prompt = phrases.howMany();
  let wrongTries = 0;
  const buttons = options.map((n) => el('button', {
    class: 'choice number',
    onclick: async (e) => {
      const btn = e.currentTarget;
      if (n === target) {
        progress.record(`getal:${n}`, wrongTries === 0);
        buttons.forEach((b) => { b.disabled = true; });
        btn.classList.add('right');
        correct();
        await countAloud(frame, target);
        await speak(phrases.rightNumber(pick(PRAISE), n));
        nextSoon(current);
      } else {
        wrongTries++;
        btn.classList.add('wrong');
        btn.disabled = true;
        await speak(phrases.wrongNumber(n));
        countAloud(frame, target);
      }
    },
  }, String(n)));

  screen(el('main', { class: 'question number-question' },
    backButton(leaveRound),
    roundDots(round.n, round.plan.length),
    buildPanel(),
    el('button', { class: 'q-prompt', onclick: () => speak(prompt) }, 'Hoeveel?', icon('sound')),
    frame,
    el('div', { class: 'choices' }, buttons),
  ));
  speak(prompt);
}

// Light up each item while counting; optionally speak along.
async function countAloud(frame, target, speakAlong = true) {
  const cells = [...frame.querySelectorAll('.cell')].slice(0, target);
  for (let i = 0; i < cells.length; i++) {
    cells[i].classList.add('counted');
    if (speakAlong) await speak(phrases.count(i + 1));
    else await new Promise((r) => setTimeout(r, 450));
  }
  setTimeout(() => cells.forEach((c) => c.classList.remove('counted')), 800);
}

function roundDone() {
  rewardScreen(() => startRound(), home);
}

// ---------- parent screen ----------

async function parentScreen() {
  const s = settings.get();
  const favs = await favourites.all();

  const nameInput = el('input', { type: 'text', value: s.childName, placeholder: 'bijv. Max', autocomplete: 'off' });
  nameInput.addEventListener('change', () => settings.set({ childName: nameInput.value.trim() }));

  const caseToggle = el('input', { type: 'checkbox' });
  caseToggle.checked = s.uppercase;
  caseToggle.addEventListener('change', () => settings.set({ uppercase: caseToggle.checked }));

  const minusToggle = el('input', { type: 'checkbox' });
  minusToggle.checked = s.minus;
  minusToggle.addEventListener('change', () => settings.set({ minus: minusToggle.checked }));

  const numToggle = el('input', { type: 'checkbox' });
  numToggle.checked = s.numberRounds;
  numToggle.addEventListener('change', () => settings.set({ numberRounds: numToggle.checked }));

  // Add a favourite
  const favName = el('input', { type: 'text', placeholder: 'Naam, bijv. Bluey', autocomplete: 'off' });
  const favFile = el('input', { type: 'file', accept: 'image/*' });
  const favEmoji = el('input', { type: 'text', placeholder: 'of een emoji', class: 'emoji-input', maxlength: 4 });
  const preview = el('div', { class: 'fav-preview' });
  const status = el('p', { class: 'status' });
  let imageData = null;

  favFile.addEventListener('change', async () => {
    const f = favFile.files[0];
    if (!f) return;
    imageData = await resizeImage(f);
    preview.replaceChildren(el('img', { src: imageData, alt: '' }));
  });

  const addFav = async () => {
    const name = favName.value.trim();
    const letter = firstLetter(name);
    if (!name || !letter) { status.textContent = 'Vul een naam in die met een letter begint.'; return; }
    if (!imageData && !favEmoji.value.trim()) { status.textContent = 'Kies een plaatje of vul een emoji in.'; return; }
    await favourites.add({ name, letter, image: imageData, emoji: imageData ? null : favEmoji.value.trim() });
    parentScreen();
  };

  const progressEntries = Object.entries(progress.get())
    .map(([k, v]) => ({ k, ...v }))
    .sort((a, b) => b.fout - a.fout || a.k.localeCompare(b.k));

  screen(el('main', { class: 'parent' },
    backButton(),
    el('h2', {}, 'Voor ouders'),

    el('section', {},
      el('h3', {}, 'Instellingen'),
      el('label', {}, 'Naam van je kind ', nameInput),
      el('p', { class: 'small' }, 'De letters van zijn naam komen vaker voor en zijn gemarkeerd bij Letters.'),
      el('label', { class: 'check' }, caseToggle, ' Hoofdletters gebruiken (uit = kleine letters, zoals op school)'),
      el('label', { class: 'check' }, numToggle, ' Spelen: ook tellen, sommen en cijfers (uit = alleen letters en woorden)'),
      el('label', { class: 'check' }, minusToggle, ' Rekenen: ook minsommen (uit = alleen plus)'),
    ),

    el('section', {},
      el('h3', {}, 'Favorieten'),
      el('p', { class: 'small' }, 'Voeg dingen toe die hij leuk vindt: Bluey, Kai uit Ninjago, Chase, Elsa, zijn eigen Lego-poppetje. Maak een foto of kies een plaatje uit je fotobibliotheek. De eerste letter wordt vanzelf bepaald. Spreek daarna de naam in, dan zegt het spel hem met jouw stem.'),
      el('div', { class: 'fav-form' },
        favName,
        el('label', { class: 'file' }, icon('camera'), 'Plaatje kiezen', favFile),
        favEmoji,
        preview,
        el('button', { class: 'add', onclick: addFav }, 'Toevoegen'),
      ),
      status,
      el('div', { class: 'fav-list' },
        favs.length ? favs.map((f) => el('div', { class: 'fav' },
          picture(f, 'fav-pic'),
          el('span', { class: 'fav-name' }, highlightFirst(f.name)),
          el('div', { class: 'fav-audio' },
            f.audio ? el('button', { class: 'play-name', 'aria-label': 'Afspelen', onclick: () => speak([{ name: f }]) }, icon('sound')) : null,
            canRecord() ? recordButton(f) : null,
          ),
          el('button', {
            class: 'remove', 'aria-label': `${f.name} verwijderen`,
            onclick: async () => { await favourites.remove(f.id); parentScreen(); },
          }, icon('trash')),
        )) : el('p', { class: 'small' }, 'Nog geen favorieten.'),
      ),
    ),

    el('section', {},
      el('h3', {}, 'Voortgang'),
      el('p', {}, `Verdiende sterren: ${progress.stars()}`),
      progressEntries.length
        ? el('table', { class: 'progress' },
          el('tr', {}, el('th', {}, ''), el('th', {}, 'goed'), el('th', {}, 'fout')),
          progressEntries.map((e) => el('tr', {},
            el('td', {}, progressLabel(e.k)),
            el('td', {}, String(e.goed)), el('td', {}, String(e.fout)))))
        : el('p', { class: 'small' }, 'Nog niet gespeeld.'),
      el('button', {
        class: 'reset',
        onclick: () => { if (confirm('Voortgang en sterren wissen?')) { progress.reset(); parentScreen(); } },
      }, 'Voortgang wissen'),
    ),
  ));
}

// Record a favourite's name in a parent's own voice, so the game can say it.
function recordButton(fav) {
  let stopRec = null;
  let autoStop = 0;
  const btn = el('button', { class: 'record' }, icon('mic'), fav.audio ? 'Opnieuw' : 'Inspreken');
  btn.addEventListener('click', async () => {
    if (!stopRec) {
      try {
        stopRec = await startRecording();
      } catch {
        btn.replaceChildren('Geen microfoon');
        return;
      }
      btn.classList.add('recording');
      btn.replaceChildren(icon('stop'), 'Stop');
      // Names are short; stop by itself after 4 seconds.
      autoStop = setTimeout(() => { if (stopRec) btn.click(); }, 4000);
    } else {
      // Without this, the timer could start a new, hidden recording later,
      // which keeps the microphone on and silences playback on the iPad.
      clearTimeout(autoStop);
      const finish = stopRec;
      stopRec = null;
      const audio = await finish();
      await favourites.put({ ...fav, audio });
      await parentScreen();
      speak([{ name: { ...fav, audio } }]);
    }
  });
  return btn;
}

function progressLabel(key) {
  const [kind, value] = key.split(':');
  if (kind === 'letter') return `letter ${value.toUpperCase()}`;
  if (kind === 'schrijf') return `schrijven ${value}`;
  if (kind === 'teken') return `tekenen ${value}`;
  if (kind === 'woord') return `woord ${value}`;
  if (kind === 'som') return `som ${value.replace('-', ' − ').replace('+', ' + ')}`;
  return `getal ${value}`;
}

// ---------- start ----------

home();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
