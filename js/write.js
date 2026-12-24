// Writing letters with a finger or Apple Pencil: first trace over a guide,
// then draw the letter from memory. Each stroke is checked for its start
// point, direction and shape.
import { ALPHABET, PRAISE, RETRY } from './data.js';
import { phrases } from './phrases.js';
import { speak } from './speech.js';
import { settings, progress } from './store.js';
import {
  el, screen, backButton, celebrate, pick, icon, shuffle, roundDots, rewardScreen, startBuild, buildPanel, correct,
} from './ui.js';
import { strokesFor, checkStroke, checkMultiStroke } from './strokes.js';

const INK = ['#ff4f9a', '#2fa8ef', '#2fbf55', '#8f6bff', '#ff8a00'];

const SETS = {
  ABC: ALPHABET.map((l) => l.toUpperCase()),
  abc: ALPHABET,
  123: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'],
};
let currentSet = null;

export function writeScreen(goHome) {
  currentSet ??= settings.get().uppercase ? 'ABC' : 'abc';
  const nameLetters = new Set(settings.get().childName.toLowerCase());
  const written = progress.get();
  const tabs = el('div', { class: 'tabs' }, ['ABC', 'abc', '123'].map((k) => el('button', {
    class: `tab${k === currentSet ? ' on' : ''}`,
    onclick: () => { currentSet = k; writeScreen(goHome); },
  }, k)));
  screen(el('main', { class: 'letters-screen' },
    backButton(goHome),
    el('h2', {}, 'Schrijven'),
    tabs,
    el('button', { class: 'pill round-start', onclick: () => startWriteRound(goHome) },
      icon('play'), `Speel een ronde (${ROUND_SIZE} ${currentSet === '123' ? 'cijfers' : 'letters'})`),
    el('div', { class: 'letter-grid' }, SETS[currentSet].map((c) => el('button', {
      class: `letter-tile${nameLetters.has(c.toLowerCase()) && currentSet !== '123' ? ' own' : ''}`,
      onclick: () => traceLetter(c, goHome),
    }, c, written[`schrijf:${c}`]?.goed ? el('span', { class: 'tile-star' }, '⭐') : null))),
  ));
}

// A round: a few letters in a row, traced once each, with a star at the end.
const ROUND_SIZE = 5;

// Pick n characters from a set ('ABC', 'abc' or '123').
export function pickChars(set, n) {
  const written = progress.get();
  const nameLetters = settings.get().childName.toLowerCase();
  // Letters he hasn't written yet first, then the ones he wrote least.
  return shuffle(SETS[set])
    .map((c) => ({ c, score: (written[`schrijf:${c}`]?.goed || 0) - (nameLetters.includes(c.toLowerCase()) ? 0.5 : 0) + Math.random() }))
    .sort((a, b) => a.score - b.score)
    .slice(0, n)
    .map((x) => x.c);
}

function startWriteRound(goHome) {
  const chars = pickChars(currentSet, ROUND_SIZE);
  const round = { chars, i: 0 };
  startBuild(chars.length);
  const next = () => {
    if (round.i >= chars.length) return rewardScreen(() => startWriteRound(goHome), goHome);
    const char = chars[round.i++];
    traceLetter(char, goHome, { n: round.i, total: chars.length, next });
  };
  next();
}

// `round`: { n, total, next } inside a round, plus `back` when the back button
// should not go to the Schrijven screen.
export function traceLetter(char, goHome, round = null) {
  const strokes = strokesFor(char);
  let phase = 'trace'; // then 'memory', then 'done'
  let idx = 0;
  let doneInk = []; // the child's own accepted strokes
  let drawing = null; // points of the stroke being drawn
  let failed = null; // a rejected stroke, fading out
  let demo = null; // { t0 } while the demo dot runs
  let fails = 0;
  let penSeen = false;
  let raf = 0;

  const canvas = el('canvas', { class: 'write-canvas', 'aria-label': `Schrijf de ${char}` });
  const ctx = canvas.getContext('2d');
  const stars = el('div', { class: 'write-stars' });
  const nextBtn = el('button', { class: 'pill next hidden', onclick: () => {
    const set = SETS[currentSet];
    const i = set.indexOf(char);
    leave(() => traceLetter(set[(i + 1) % set.length], goHome))();
  } }, 'Volgende', icon('next'));

  let scale = 1;
  function layout() {
    const maxW = Math.min(window.innerWidth - 32, 640);
    const maxH = window.innerHeight - (round ? 245 : 200); // the round dots need room too
    const w = Math.max(200, Math.min(maxW, (maxH * 100) / 120));
    scale = w / 100;
    const dpr = window.devicePixelRatio || 1;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${w * 1.2}px`;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(w * 1.2 * dpr);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    draw();
  }

  function path(points, width, color, alpha = 1) {
    if (!points.length) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (points.length === 1) {
      ctx.beginPath();
      ctx.arc(points[0][0], points[0][1], width / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(...points[0]);
      for (const p of points.slice(1)) ctx.lineTo(...p);
      ctx.stroke();
    }
    ctx.restore();
  }

  function arrowAt(points) {
    // Small arrow a little way along the stroke, pointing the way to go.
    if (points.length < 8) return;
    const [x1, y1] = points[4];
    const [x2, y2] = points[7];
    const a = Math.atan2(y2 - y1, x2 - x1);
    ctx.save();
    ctx.translate(x2, y2);
    ctx.rotate(a);
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.moveTo(4, 0);
    ctx.lineTo(-3, -3.5);
    ctx.lineTo(-3, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function draw() {
    ctx.clearRect(0, 0, 100, 120);
    // Notebook lines: top, middle (x-height) and baseline.
    for (const [y, c] of [[10, '#dbe9f6'], [40, '#dbe9f6'], [90, '#9cc6ea']]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = y === 90 ? 0.8 : 0.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(100, y);
      ctx.stroke();
    }

    const showGuide = phase === 'trace' || (phase === 'memory' && fails >= 2);
    if (phase === 'trace') strokes.forEach((s) => path(s.points, 15, '#efe9da'));
    else if (showGuide && strokes[idx]) path(strokes[idx].points, 15, '#efe9da');

    doneInk.forEach((p, i) => path(p, 6, INK[i % INK.length]));

    const cur = strokes[idx];
    if (cur && phase !== 'done' && showGuide) {
      if (!cur.dot) {
        ctx.setLineDash([2, 3]);
        path(cur.points, 1.2, '#111111');
        ctx.setLineDash([]);
        arrowAt(cur.points);
      }
      const [sx, sy] = cur.points[0];
      const pulse = 4.5 + Math.sin(performance.now() / 250) * 0.8;
      ctx.fillStyle = '#7ae582';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(sx, sy, pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (demo && cur && performance.now() >= demo.t0) {
      const t = Math.min(1, (performance.now() - demo.t0) / (cur.dot ? 400 : 1400));
      const i = Math.floor(t * (cur.points.length - 1));
      path(cur.points.slice(0, i + 1), 3, '#ff9f43', 0.8);
      const [dx, dy] = cur.points[i];
      ctx.fillStyle = '#ff9f43';
      ctx.beginPath();
      ctx.arc(dx, dy, 3.5, 0, Math.PI * 2);
      ctx.fill();
      if (t >= 1) demo = null;
    }

    if (failed) {
      const a = 1 - (performance.now() - failed.t0) / 600;
      if (a > 0) path(failed.points, 6, '#ff5c5c', a);
      else failed = null;
    }
    if (drawing) path(drawing, 6, INK[doneInk.length % INK.length]);
  }

  function loop() {
    draw();
    raf = requestAnimationFrame(loop);
  }

  function toBox(e) {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) / scale, (e.clientY - r.top) / scale];
  }

  // Once a Pencil is used, ignore touches so a resting hand doesn't draw.
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'pen') penSeen = true;
    if (penSeen && e.pointerType === 'touch') return;
    if (phase === 'done' || phase === 'pause' || !strokes[idx] || drawing) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    demo = null;
    drawing = [toBox(e)];
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drawing || (penSeen && e.pointerType === 'touch')) return;
    const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of events.length ? events : [e]) drawing.push(toBox(ev));
  });
  const finish = (e) => {
    if (!drawing || (penSeen && e.pointerType === 'touch')) return;
    const pts = drawing;
    drawing = null;
    // The whole letter (or several strokes) in one go counts too.
    const many = checkMultiStroke(strokes, idx, pts);
    if (many) strokeOk(pts, many);
    else if (checkStroke(strokes[idx], pts)) strokeOk(pts);
    else strokeWrong(pts);
  };
  canvas.addEventListener('pointerup', finish);
  canvas.addEventListener('pointercancel', () => { drawing = null; });

  function strokeOk(pts, count = 1) {
    doneInk.push(pts);
    idx += count;
    fails = 0;
    if (idx < strokes.length) {
      if (phase === 'trace') demo = { t0: performance.now() + 300 };
      return;
    }
    if (phase === 'trace' && round) {
      // In a round, tracing once is enough; then on to the next letter.
      phase = 'done';
      setStars(2);
      correct();
      progress.record(`schrijf:${char}`, true);
      speak(phrases.writeDone(pick(PRAISE), char));
      setTimeout(leave(round.next), 2200);
    } else if (phase === 'trace') {
      setStars(1);
      celebrate(10);
      speak(phrases.writeMemory(pick(PRAISE)));
      phase = 'pause';
      setTimeout(() => {
        phase = 'memory';
        idx = 0;
        doneInk = [];
      }, 1600);
    } else {
      phase = 'done';
      setStars(2);
      celebrate(30);
      progress.record(`schrijf:${char}`, true);
      speak(phrases.writeDone(pick(PRAISE), char));
      nextBtn.classList.remove('hidden');
    }
  }

  function strokeWrong(pts) {
    fails++;
    failed = { points: pts, t0: performance.now() };
    const [sx, sy] = strokes[idx].points[0];
    const startedWrong = Math.hypot(pts[0][0] - sx, pts[0][1] - sy) > 20;
    speak(startedWrong && (phase === 'trace' || fails >= 2) ? phrases.writeRetry() : [pick(RETRY)]);
    if (phase === 'trace' || fails >= 2) demo = { t0: performance.now() + 400 };
  }

  function setStars(n) {
    stars.replaceChildren(...[0, 1].map((i) => el('span', { class: i < n ? 'on' : '' }, '⭐')));
  }

  function restart() {
    phase = 'trace';
    idx = 0;
    doneInk = [];
    fails = 0;
    setStars(0);
    nextBtn.classList.add('hidden');
    demo = { t0: performance.now() + 600 };
    speak(phrases.writeStart(char));
  }

  let left = false;
  const leave = (to) => () => {
    if (left) return;
    left = true;
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', layout);
    to();
  };

  screen(el('main', { class: 'write-screen' },
    backButton(leave(round?.back ?? (() => writeScreen(goHome)))),
    round ? roundDots(round.n, round.total) : null,
    round ? buildPanel() : null,
    stars,
    canvas,
    el('div', { class: 'write-controls' },
      el('button', { class: 'pill', onclick: restart }, icon('replay'), 'Opnieuw'),
      el('button', { class: 'pill', 'aria-label': 'Luisteren', onclick: () => speak(phrases.writeStart(char)) }, icon('sound')),
      round ? null : nextBtn,
    ),
  ));
  window.addEventListener('resize', layout);
  layout();
  restart();
  loop();
}
