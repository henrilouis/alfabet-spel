// The brick build: every correct answer in a round snaps a few bricks onto
// a model. When the round is done, the model comes alive.
import { snap, whoosh, fanfare, pop, siren, toot, bark, roar, chop } from './sfx.js';
import { COLORS, MODELS } from './models.js';

const U = 20; // brick unit in SVG units
const NS = 'http://www.w3.org/2000/svg';

function svg(tag, attrs = {}) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
}

// Split each row into bricks of 1-3 units, staggered like real brickwork.
// A brick never crosses the edge of a moving part.
function toBricks({ rows, parts = [] }) {
  const partAt = (x, y) => parts.find((p) => p.boxes.some(([l, t, r, b]) => x >= l && x <= r && y >= t && y <= b));
  const bricks = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = row[x];
      if (c === '.') { x++; continue; }
      const part = partAt(x, y);
      let run = 1;
      while (x + run < row.length && row[x + run] === c && partAt(x + run, y) === part) run++;
      let pos = x;
      let first = true;
      while (pos < x + run) {
        const left = x + run - pos;
        let w = Math.min(left, first && y % 2 ? 2 : 3);
        if (left - w === 1 && w > 1) w--; // avoid a lonely 1-unit brick at the end
        bricks.push({ x: pos, y, w, color: c, part });
        pos += w;
        first = false;
      }
      x += run;
    }
  });
  // Studs on top where nothing sits above.
  bricks.forEach((b) => {
    b.studs = [];
    for (let i = 0; i < b.w; i++) {
      const above = rows[b.y - 1]?.[b.x + i];
      if (!above || above === '.') b.studs.push(b.x + i);
    }
  });
  return bricks;
}

function drawBrick(b) {
  const g = svg('g', { class: `brick c-${b.color}` });
  const fill = COLORS[b.color];
  b.studs.forEach((sx) => {
    g.append(svg('rect', {
      x: sx * U + 5, y: b.y * U - 4, width: U - 10, height: 6, rx: 1.5, fill, stroke: '#111', 'stroke-width': 2,
    }));
  });
  g.append(svg('rect', {
    x: b.x * U + 1, y: b.y * U + 1, width: b.w * U - 2, height: U - 2, rx: 2.5, fill, stroke: '#111', 'stroke-width': 2.4,
  }));
  return g;
}

function render(model) {
  const rows = model.rows;
  const w = rows[0].length * U;
  const h = rows.length * U;
  const root = svg('svg', { viewBox: `-4 -8 ${w + 8} ${h + 12}`, class: `build build-${model.name}` });
  const bricks = toBricks(model);
  // Each moving part gets its own group with the pivot as its origin, so CSS can turn it.
  const layers = new Map();
  const layerFor = (part) => {
    if (!part) return root;
    if (!layers.has(part)) {
      const [px, py] = part.pivot.map((n) => n * U);
      const outer = svg('g', { transform: `translate(${px} ${py})` });
      const turning = svg('g', { class: `part part-${part.name}` });
      const inner = svg('g', { transform: `translate(${-px} ${-py})` });
      turning.append(inner);
      outer.append(turning);
      root.append(outer);
      layers.set(part, inner);
    }
    return layers.get(part);
  };
  // Build from the bottom up.
  bricks.sort((a, b) => b.y - a.y || a.x - b.x);
  bricks.forEach((b) => {
    b.el = drawBrick(b);
    b.el.classList.add('ghost');
    layerFor(b.part).append(b.el);
  });
  return { root, bricks };
}

function nextModel() {
  const i = Number(localStorage.getItem('alfabet-spel:bouw') || 0);
  localStorage.setItem('alfabet-spel:bouw', String((i + 1) % MODELS.length));
  return MODELS[i % MODELS.length];
}

// One build per round, shown in a corner panel during the questions.
export class Build {
  constructor(steps) {
    this.model = nextModel();
    this.steps = steps;
    this.done = 0;
    const { root, bricks } = render(this.model);
    this.bricks = bricks;
    this.panel = document.createElement('div');
    this.panel.className = 'build-panel';
    this.panel.setAttribute('aria-hidden', 'true');
    this.panel.append(root);
  }

  // Snap on the next batch of bricks.
  step() {
    if (this.done >= this.steps) return;
    const from = Math.round((this.done / this.steps) * this.bricks.length);
    this.done++;
    const to = Math.round((this.done / this.steps) * this.bricks.length);
    const batch = this.bricks.slice(from, to);
    this.panel.classList.remove('pop');
    void this.panel.offsetWidth;
    this.panel.classList.add('pop');
    batch.forEach((b, i) => {
      b.el.style.animationDelay = `${i * 0.07}s`;
      b.el.classList.remove('ghost');
      b.el.classList.add('placed');
      snap(i * 0.07 + 0.28);
    });
  }

  // The finished model, big, doing its thing.
  finale() {
    const { root, bricks } = render(this.model);
    bricks.forEach((b) => b.el.classList.remove('ghost'));
    const stage = document.createElement('div');
    stage.className = `finale finale-${this.model.finale}`;
    stage.setAttribute('aria-hidden', 'true');
    const mover = document.createElement('div');
    mover.className = 'finale-mover';
    mover.append(root);
    stage.append(mover);
    FINALES[this.model.finale]({ stage, mover, root });
    return stage;
  }
}

// Run something later, unless the reward screen has been left by then.
function at(stage, ms, fn) {
  setTimeout(() => { if (stage.isConnected) fn(); }, ms);
}

// What each finished model does, next to its .finale-* animation in style.css.
const FINALES = {
  launch({ stage, mover }) {
    const flame = document.createElement('div');
    flame.className = 'flame';
    mover.append(flame);
    at(stage, 700, () => { whoosh(2); smoke(stage); });
  },
  drive({ stage }) {
    at(stage, 500, () => whoosh(1.2));
    fanfare(2.6);
  },
  dance() {
    fanfare(0.2);
  },
  fireworks({ stage }) {
    [600, 1140, 1680, 2220].forEach((t) => at(stage, t, () => {
      burst(stage, 15 + Math.random() * 70, 5 + Math.random() * 25, 22);
      pop();
    }));
    fanfare(0.2);
  },
  // The dragon breathes fire, twice.
  fire({ stage, root }) {
    fanfare(0.1);
    [900, 2500].forEach((t) => at(stage, t, () => {
      roar(1);
      stream(stage, root, { from: [16, 4.5], angle: 8, spread: 26, reach: 7, ms: 1000, colors: 'RROOY' });
    }));
  },
  // The ladder goes up and the fire engine sprays water.
  spray({ stage, root }) {
    siren(0.2);
    at(stage, 1500, () => {
      whoosh(1.8);
      stream(stage, root, { from: [9.8, -2.7], angle: -28, spread: 14, reach: 9, fall: 8, ms: 2000, colors: 'BBLL' });
    });
    fanfare(3.6);
  },
  // Snap, snap, snap: the times match the jaw animation.
  snap({ stage }) {
    [800, 1500, 2200, 2900].forEach((t) => at(stage, t, () => chop()));
    fanfare(3.2);
  },
  steam({ stage, root }) {
    toot(0.2);
    stream(stage, root, { from: [13.5, -0.5], angle: -100, spread: 30, reach: 6, ms: 3400, every: 110, colors: 'WWS' });
    at(stage, 900, () => whoosh(1.4));
    at(stage, 3400, () => toot());
  },
  fly({ stage }) {
    at(stage, 200, () => whoosh(3.4));
    fanfare(3.9);
  },
  bark({ stage, root }) {
    [400, 750, 1700, 2050].forEach((t) => at(stage, t, () => bark()));
    at(stage, 400, () => stream(stage, root, { from: [10.5, -0.5], angle: -90, spread: 70, reach: 5, ms: 1900, every: 130, colors: 'MMR' }));
    fanfare(2.7);
  },
  // Rolling on the waves, with confetti from the cannons.
  sail({ stage, root }) {
    [700, 1500, 2300].forEach((t) => at(stage, t, () => {
      pop();
      stream(stage, root, { from: [15, 10], angle: -30, spread: 40, reach: 8, fall: 5, ms: 160, every: 12, colors: 'RYBGMO' });
    }));
    fanfare(2.9);
  },
  spin({ stage, root }) {
    at(stage, 200, () => whoosh(1.8));
    at(stage, 2300, () => {
      chop();
      stream(stage, root, { from: [13, 5], angle: 0, spread: 120, reach: 6, ms: 160, every: 12, colors: 'YYWS' });
    });
    fanfare(2.5);
  },
};

const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');

// A stream of little bricks out of the model: fire, water, steam. Distances are
// in brick units and angles in degrees (0 is to the right, -90 straight up).
function stream(stage, root, { from, angle, spread, reach, fall = 0, ms, every = 35, colors }) {
  if (REDUCED_MOTION.matches) return;
  const layer = svg('g', { transform: `translate(${from[0] * U} ${from[1] * U})` });
  root.append(layer);
  const shoot = () => {
    const b = svg('rect', {
      x: -8, y: -5, width: 16, height: 10, rx: 2, fill: COLORS[colors[Math.floor(Math.random() * colors.length)]], stroke: '#111', 'stroke-width': 2,
    });
    layer.append(b);
    const a = ((angle + (Math.random() - 0.5) * spread) * Math.PI) / 180;
    const dist = reach * U * (0.7 + Math.random() * 0.5);
    const dx = Math.cos(a) * dist;
    const dy = Math.sin(a) * dist;
    const rot = (Math.random() - 0.5) * 360;
    const drop = fall * U;
    b.animate([
      { transform: 'translate(0px, 0px) rotate(0deg) scale(.6)', opacity: 1 },
      { transform: `translate(${dx * 0.6}px, ${dy * 0.6 + drop * 0.25}px) rotate(${rot * 0.6}deg) scale(1.1)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${dx}px, ${dy + drop}px) rotate(${rot}deg) scale(1.3)`, opacity: 0 },
    ], { duration: 900, easing: 'ease-out', fill: 'forwards' }).onfinish = () => b.remove();
  };
  const timer = setInterval(shoot, every);
  setTimeout(() => clearInterval(timer), ms);
}

function smoke(stage) {
  for (let i = 0; i < 14; i++) {
    const s = document.createElement('span');
    s.className = 'smoke';
    s.style.left = `${40 + Math.random() * 20}%`;
    s.style.setProperty('--dx', `${(Math.random() - 0.5) * 220}px`);
    s.style.animationDelay = `${Math.random() * 0.8}s`;
    stage.append(s);
  }
}

// Little bricks flying out from a point (percent of the container).
export function burst(container, xPct, yPct, count = 18) {
  const colors = Object.values(COLORS).filter((c) => c !== '#3a3a3a');
  for (let i = 0; i < count; i++) {
    const b = document.createElement('span');
    b.className = 'mini-brick';
    b.style.left = `${xPct}%`;
    b.style.top = `${yPct}%`;
    b.style.background = colors[Math.floor(Math.random() * colors.length)];
    container.append(b);
    const angle = Math.random() * Math.PI * 2;
    const dist = 60 + Math.random() * 140;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist;
    const rot = (Math.random() - 0.5) * 720;
    b.animate([
      { transform: 'translate(0, 0) rotate(0deg)', opacity: 1 },
      { transform: `translate(${dx * 0.7}px, ${dy * 0.7}px) rotate(${rot * 0.6}deg)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy + 160}px) rotate(${rot}deg)`, opacity: 0 },
    ], { duration: 1100 + Math.random() * 400, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' });
    setTimeout(() => b.remove(), 1700);
  }
}
