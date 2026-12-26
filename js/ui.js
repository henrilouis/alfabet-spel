// Small UI helpers shared by the screens.
import { settings, progress } from './store.js';
import { speak, countTo, preload } from './speech.js';
import { phrases } from './phrases.js';
import { Build, burst } from './build.js';


export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function weightedPick(items, weightOf) {
  const weights = items.map(weightOf);
  let r = Math.random() * weights.reduce((s, w) => s + w, 0);
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) node.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c != null) node.append(c.nodeType ? c : document.createTextNode(c));
  }
  return node;
}

export function showLetter(letter) {
  return settings.get().uppercase ? letter.toUpperCase() : letter;
}

export function picture(item, cls = 'picture') {
  if (item.image) return el('img', { class: cls, src: item.image, alt: '' });
  return el('span', { class: `${cls} emoji`, 'aria-hidden': 'true' }, item.emoji);
}

// Simple line icons, drawn with the same thick black stroke as the borders.
const ICONS = {
  back: '<path d="M20 12H5M11 5l-7 7 7 7"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>',
  next: '<path d="M4 12h15M13 5l7 7-7 7"/>',
  replay: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 3v5h5"/>',
  sound: '<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  home: '<path d="M3 11l9-7 9 7"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-6h4v6"/>',
  pencil: '<path d="M4 20l1-5L16 4l4 4L9 19z"/><path d="M13.5 6.5l4 4"/>',
  brush: '<path d="M20.5 3.5L12 12"/><path d="M12 11.5c-3.5-1.5-6 .5-6 3.5 0 2.5-1.5 3.5-3 4 3.5 2.5 9.5 2 10.5-2.5.4-2-.1-4-1.5-5z" fill="currentColor"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>',
  stop: '<rect x="6" y="6" width="12" height="12" fill="currentColor"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
  keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="1.5"/><path d="M6 10h1M10 10h1M14 10h1M18 10h0M7 14h10"/>',
  math: '<path d="M7 3.5v7M3.5 7h7M13.5 7h7M5 15.5l4 4M9 15.5l-4 4M13.5 15.5h7M13.5 19.5h7"/>',
  camera: '<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.5"/>',
};

export function icon(name) {
  const span = document.createElement('span');
  span.className = 'icon';
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="square" stroke-linejoin="miter">${ICONS[name]}</svg>`;
  return span;
}

export function backButton(to) {
  return el('button', { class: 'back', 'aria-label': 'Terug', onclick: to }, icon('back'));
}

export function screen(...children) {
  document.getElementById('app').replaceChildren(...children);
  window.scrollTo(0, 0);
}

// A burst of little bricks from the middle of the screen.
export function celebrate(count = 14) {
  const layer = el('div', { class: 'confetti', 'aria-hidden': 'true' });
  document.body.append(layer);
  burst(layer, 50, 42, count);
  setTimeout(() => layer.remove(), 1800);
}

// ---------- the brick build that goes with a round ----------

let activeBuild = null;

export function startBuild(steps) {
  activeBuild = Build.start(steps);
}

export function buildPanel() {
  return activeBuild?.mount() ?? null;
}

// A correct answer: bricks in a round, a brick burst otherwise.
export function correct() {
  if (activeBuild) activeBuild.step();
  else celebrate();
}


const countWords = (n) => Array.from({ length: n }, (_, i) => phrases.count(i + 1)[0]);

// Fetch the numbers while he is still thinking, so counting doesn't wait on the network.
export const preloadCount = (n) => preload(countWords(n));

// Count the cells out loud, lighting up each one as its number sounds.
export async function countAlong(cells) {
  const clear = () => cells.forEach((c) => c.classList.remove('counted'));
  const finished = await countTo(countWords(cells.length), (i) => cells[i].classList.add('counted'));
  if (finished) setTimeout(clear, 800);
  else clear();
}

// Progress squares at the top of a round; n is the current question (1-based).
export function roundDots(n, total) {
  return el('div', { class: 'dots', 'aria-label': `${n} van ${total}` },
    Array.from({ length: total }, (_, i) =>
      el('span', { class: i < n - 1 ? 'done' : i === n - 1 ? 'now' : '' })));
}

// End of any round: earn a star.
export function rewardScreen(again, goHome) {
  progress.addStar();
  const build = activeBuild;
  activeBuild = null;
  speak(phrases.roundDone());
  const show = build ? build.finale() : el('div', { class: 'big-star' }, '⭐');
  if (!build) celebrate(30);
  screen(el('main', { class: 'done-screen' },
    show,
    el('h2', {}, 'Hoera!'),
    el('p', { class: 'stars' }, `⭐ ${progress.stars()}`),
    el('div', { class: 'home-buttons' },
      el('button', { class: 'big play', onclick: again }, icon('replay'), el('span', {}, 'Nog een keer')),
      el('button', { class: 'big letters', onclick: goHome }, icon('home'), el('span', {}, 'Klaar')),
    ),
  ));
}
