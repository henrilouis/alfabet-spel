// Drawing simple things step by step: first trace each part over a guide,
// then draw the whole thing without help. The drawings are in drawings.js.
import { PRAISE, RETRY } from './data.js';
import { phrases } from './phrases.js';
import { speak } from './speech.js';
import { progress } from './store.js';
import {
  el, screen, backButton, celebrate, icon, roundDots, rewardScreen, startBuild, buildPanel, correct,
} from './ui.js';
import { pick, shuffle } from './random.js';
import { inkLine, startDot, demoLine, sizeCanvas, followPen } from './ink.js';
import { DRAWINGS, StepCheck } from './drawings.js';

const INK = '#111111';
const PEN = 2.6;
const ROUND_SIZE = 3;

const key = (d) => `teken:${d.id}`;
const allParts = (d) => d.steps.flatMap((s) => s.parts);

// The finished drawing, for the tiles and the example.
function sketch(d) {
  const shapes = allParts(d).map((p) => {
    if (p.dot) return `<circle cx="${p.points[0][0]}" cy="${p.points[0][1]}" r="${p.size}" fill="${p.fill}"${p.fill === INK ? '' : ' stroke-width="2"'}/>`;
    const points = p.points.map((pt) => pt.map((v) => v.toFixed(1)).join(',')).join(' ');
    return `<polyline points="${points}" fill="${p.fill ?? 'none'}"/>`;
  }).join('');
  const box = el('span', { class: 'sketch' });
  box.innerHTML = `<svg class="sketch" viewBox="0 0 100 100" aria-hidden="true" stroke="${INK}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${shapes}</svg>`;
  return box;
}

export function drawScreen(goHome) {
  const drawn = progress.get();
  screen(el('main', { class: 'letters-screen' },
    backButton(goHome),
    el('h2', {}, 'Tekenen'),
    el('button', { class: 'pill round-start', onclick: () => startDrawRound(goHome) },
      icon('play'), `Speel een ronde (${ROUND_SIZE} tekeningen)`),
    el('div', { class: 'letter-grid draw-grid' }, DRAWINGS.map((d) => el('button', {
      class: 'letter-tile draw-tile',
      'aria-label': d.id,
      onclick: () => traceDrawing(d, goHome),
    }, sketch(d), drawn[key(d)]?.goed ? el('span', { class: 'tile-star' }, '⭐') : null))),
  ));
}

// The drawings he made least often come first.
export function pickDrawings(n) {
  const drawn = progress.get();
  return shuffle(DRAWINGS)
    .sort((a, b) => (drawn[key(a)]?.goed || 0) - (drawn[key(b)]?.goed || 0))
    .slice(0, n);
}

function startDrawRound(goHome) {
  const drawings = pickDrawings(ROUND_SIZE);
  let n = 0;
  startBuild(drawings.length);
  const next = () => {
    if (n >= drawings.length) return rewardScreen(() => startDrawRound(goHome), goHome);
    traceDrawing(drawings[n++], goHome, { n, total: drawings.length, next });
  };
  next();
}

// What a finished drawing does. t runs from 0 to 1; the canvas is 100 x 100.
const MOVE_TIME = 1700;
const swing = (t, times) => Math.sin(t * Math.PI * 2 * times) * (1 - t);
// Leaves on one side and comes back in from the other.
const through = (t) => (t < 0.5 ? 480 * t * t : -120 * (2 - 2 * t) ** 2);
const turn = (ctx, x, y, angle) => { ctx.translate(x, y); ctx.rotate(angle); ctx.translate(-x, -y); };
const MOVES = {
  drive: (ctx, t) => ctx.translate(through(t), 0),
  swim: (ctx, t) => ctx.translate(-through(t), Math.sin(t * 25) * 3),
  fly: (ctx, t) => ctx.translate(through(t), -Math.abs(through(t)) * 0.4),
  launch: (ctx, t) => ctx.translate(0, -through(t)),
  hop: (ctx, t) => ctx.translate(0, -Math.abs(swing(t, 1.5)) * 16),
  rock: (ctx, t) => turn(ctx, 50, 92, swing(t, 2) * 0.16),
  sail: (ctx, t) => turn(ctx, 50, 85, swing(t, 2) * 0.2),
};

// `round`: { n, total, next } inside a round, plus `back` when the back button
// should not go to the Tekenen screen.
export function traceDrawing(drawing, goHome, round = null) {
  const parts = allParts(drawing);
  let phase = 'trace'; // then 'pause', 'alone' and 'done'
  let step = 0;
  let check = null;
  let lines = new Map(); // his own lines, per part
  let ownLines = []; // the drawing without a guide
  let failed = null; // a rejected line, fading out
  let demo = null; // { t0 } while the demo dot runs
  let moving = null; // { t0 } while the finished drawing moves
  let raf = 0;
  let timer = 0;

  const canvas = el('canvas', { class: 'write-canvas', 'aria-label': `Teken ${drawing.name}` });
  const ctx = canvas.getContext('2d');
  const stars = el('div', { class: 'write-stars' });
  const example = el('div', { class: 'draw-example hidden' }, sketch(drawing));
  const doneBtn = el('button', { class: 'pill next hidden', onclick: finishAlone }, 'Klaar', icon('next'));
  const nextBtn = el('button', { class: 'pill next hidden', onclick: () => {
    leave(() => traceDrawing(DRAWINGS[(DRAWINGS.indexOf(drawing) + 1) % DRAWINGS.length], goHome))();
  } }, 'Volgende', icon('next'));

  function layout() {
    const maxW = Math.min(window.innerWidth - 32, 720);
    const maxH = window.innerHeight - (round ? 245 : 210); // the round dots need room too
    sizeCanvas(canvas, ctx, Math.max(200, Math.min(maxW, maxH)), 1);
    draw();
  }

  const isDone = (part) => {
    const s = drawing.steps.findIndex((x) => x.parts.includes(part));
    return s < step || (s === step && check.parts.find((p) => p.part === part).done);
  };

  // His own lines with the colour underneath. A shape drawn in one go is
  // coloured in just as he drew it.
  function drawPart(part) {
    const own = lines.get(part) || [];
    const done = isDone(part);
    if (part.dot) {
      if (!done) return;
      const [x, y] = middle(own[0]);
      if (part.fill !== INK) inkLine(ctx, [[x, y]], part.size * 2 + 2.4, INK);
      inkLine(ctx, [[x, y]], part.size * 2, part.fill);
      return;
    }
    if (done && part.fill) {
      ctx.fillStyle = part.fill;
      ctx.beginPath();
      (own.length === 1 ? own[0] : part.points).forEach((p) => ctx.lineTo(...p));
      ctx.fill();
    }
    own.forEach((p) => inkLine(ctx, p, PEN, INK));
  }

  function draw() {
    ctx.clearRect(0, 0, 100, 100);

    if (phase === 'alone' || phase === 'done') ownLines.forEach((p) => inkLine(ctx, p, PEN, INK));
    if (phase === 'trace') {
      parts.filter((p) => !isDone(p)).forEach((p) => inkLine(ctx, p.points, p.dot ? 6 : 3, '#efe9da'));
      check.parts.filter((p) => !p.done).forEach(({ part }) => inkLine(ctx, part.points, 9, '#efe9da'));
    }
    if (phase === 'trace' || phase === 'pause') {
      ctx.save();
      if (moving) {
        const t = Math.min(1, (performance.now() - moving.t0) / MOVE_TIME);
        if (t < 1) MOVES[drawing.move](ctx, t);
        else moving = null;
      }
      parts.forEach(drawPart);
      ctx.restore();
    }

    const next = phase === 'trace' && check.next;
    if (next) {
      ctx.setLineDash([2, 3]);
      check.parts.filter((p) => !p.done && !p.part.dot).forEach(({ part }) => inkLine(ctx, part.points, 1, INK));
      ctx.setLineDash([]);
      check.parts.filter((p) => !p.done && p.part.dot).forEach(({ part }) => {
        inkLine(ctx, part.points, 7, INK);
        inkLine(ctx, part.points, 5, '#efe9da');
      });
      const rest = next.part.points.slice(next.from);
      startDot(ctx, rest[0]);
      if (demo && (next.part.dot || demoLine(ctx, rest, demo.t0, 500 + rest.length * 14))) demo = null;
    }

    if (failed) {
      const a = 1 - (performance.now() - failed.t0) / 600;
      if (a > 0) inkLine(ctx, failed.points, PEN, '#ff5c5c', a);
      else failed = null;
    }
    if (pen.line) inkLine(ctx, pen.line, PEN, INK);
  }

  function loop() {
    draw();
    raf = requestAnimationFrame(loop);
  }

  const pen = followPen(canvas, {
    canDraw: () => phase === 'trace' || phase === 'alone',
    onStart: () => { demo = null; },
    onLine: (points) => {
      if (phase === 'alone') {
        ownLines.push(points);
        doneBtn.classList.remove('hidden');
      } else if (phase === 'trace') traced(points);
    },
  });

  function traced(points) {
    const part = check.add(points);
    if (!part) {
      failed = { points, t0: performance.now() };
      demo = { t0: performance.now() + 400 };
      speak(Math.random() < 0.5 ? phrases.drawFollow() : [pick(RETRY)]);
      return;
    }
    lines.set(part, [...(lines.get(part) || []), points]);
    if (!check.done) return;
    step++;
    if (step < drawing.steps.length) {
      startStep();
      speak(phrases.drawStep(drawing.steps[step]));
    } else tracingDone();
  }

  function startStep() {
    check = new StepCheck(drawing.steps[step]);
    demo = { t0: performance.now() + 500 };
  }

  function tracingDone() {
    phase = 'pause';
    moving = { t0: performance.now() + 250 };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) moving = null;
    progress.record(key(drawing), true);
    if (round) {
      // In a round, tracing once is enough; then on to the next one.
      setStars(2);
      correct();
      speak(phrases.drawDone(pick(PRAISE), drawing));
      timer = setTimeout(leave(round.next), 2800);
    } else {
      setStars(1);
      celebrate(10);
      speak(phrases.drawAlone(pick(PRAISE)));
      timer = setTimeout(startAlone, 2400);
    }
  }

  // Without a guide nothing is checked: it is his own drawing.
  function startAlone() {
    phase = 'alone';
    ownLines = [];
    example.classList.remove('hidden');
    doneBtn.classList.add('hidden');
    nextBtn.classList.add('hidden');
    setStars(1);
  }

  function finishAlone() {
    phase = 'done';
    setStars(2);
    celebrate(30);
    speak(phrases.drawDone(pick(PRAISE), drawing));
    doneBtn.classList.add('hidden');
    nextBtn.classList.remove('hidden');
  }

  function setStars(n) {
    stars.replaceChildren(...[0, 1].map((i) => el('span', { class: i < n ? 'on' : '' }, '⭐')));
  }

  function restart() {
    if (round && phase === 'pause') return; // already finished, the next one is coming
    if (phase === 'alone' || phase === 'done') { startAlone(); return; }
    clearTimeout(timer);
    phase = 'trace';
    step = 0;
    lines = new Map();
    moving = null;
    setStars(0);
    startStep();
    speak(phrases.drawStart(drawing));
  }

  function listen() {
    speak(phase === 'trace' && step > 0 ? phrases.drawStep(drawing.steps[step]) : phrases.drawStart(drawing).slice(0, phase === 'trace' ? 2 : 1));
  }

  let left = false;
  const leave = (to) => () => {
    if (left) return;
    left = true;
    clearTimeout(timer);
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', layout);
    to();
  };

  screen(el('main', { class: 'write-screen' },
    backButton(leave(round?.back ?? (() => drawScreen(goHome)))),
    round ? roundDots(round.n, round.total) : null,
    round ? buildPanel() : null,
    stars,
    el('div', { class: 'draw-board' }, canvas, example),
    el('div', { class: 'write-controls' },
      el('button', { class: 'pill', onclick: restart }, icon('replay'), 'Opnieuw'),
      el('button', { class: 'pill', 'aria-label': 'Luisteren', onclick: listen }, icon('sound')),
      round ? null : doneBtn,
      round ? null : nextBtn,
    ),
  ));
  window.addEventListener('resize', layout);
  restart();
  layout();
  loop();
}

function middle(points) {
  const mid = (k) => (Math.min(...points.map((p) => p[k])) + Math.max(...points.map((p) => p[k]))) / 2;
  return [mid(0), mid(1)];
}
