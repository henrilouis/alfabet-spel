// The brick build: every correct answer in a round snaps a few bricks onto
// a model. When the round is done, the model comes alive.
import { snap, whoosh, fanfare, pop } from './sfx.js';

const COLORS = {
  R: '#ff5c5c', Y: '#ffd23f', B: '#5cc8ff', G: '#7ae582', W: '#ffffff', K: '#3a3a3a',
  O: '#ff9f1c', P: '#b69cff', L: '#bfefff', S: '#c9c9d1', N: '#a86b3c', M: '#ff7eb6',
};

// Drawn as pixel art: every letter is one brick unit of that colour.
const MODELS = [
  {
    name: 'raket',
    finale: 'launch',
    rows: [
      '.....RR.....',
      '....RRRR....',
      '...RRRRRR...',
      '...WWWWWW...',
      '..WWWLLWWW..',
      '..WWLLLLWW..',
      '..WWWLLWWW..',
      '..WWWWWWWW..',
      '..WWBBBBWW..',
      '..WWWWWWWW..',
      '.RWWWWWWWWR.',
      'RRWWWWWWWWRR',
      'RR.SSSSSS.RR',
      '...SSSSSS...',
    ],
  },
  {
    name: 'robot',
    finale: 'dance',
    rows: [
      '.....YY.....',
      '.....SS.....',
      '...SSSSSS...',
      '...SLSSLS...',
      '...SSSSSS...',
      '...SSRRSS...',
      '.....SS.....',
      '.BBBBBBBBBB.',
      '.BB.BYYB.BB.',
      '.BB.BBBB.BB.',
      '.SS.BBBB.SS.',
      '....BBBB....',
      '....B..B....',
      '...KK..KK...',
    ],
  },
  {
    name: 'raceauto',
    finale: 'drive',
    rows: [
      'RR..........',
      'RR...BBB....',
      '.R..BLLLB...',
      'RRRRRRRRRRRY',
      'RRRRWWRRRRRR',
      'RRRRRRRRRRRR',
      '.KKK....KKK.',
      '.KKK....KKK.',
    ],
  },
  {
    name: 'kasteel',
    finale: 'fireworks',
    rows: [
      '.....MMM....',
      '.....K......',
      '.....K......',
      'S.S..K...S.S',
      'SSS.SSSS.SSS',
      'SLS.SSSS.SLS',
      'SSSSSSSSSSSS',
      'SSSLSSSSLSSS',
      'SSSSSNNSSSSS',
      'SSSSNNNNSSSS',
      'SSSSNNNNSSSS',
      'GGGGGGGGGGGG',
    ],
  },
];

const U = 20; // brick unit in SVG units
const NS = 'http://www.w3.org/2000/svg';

function svg(tag, attrs = {}) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
}

// Split each row into bricks of 1-3 units, staggered like real brickwork.
function toBricks(rows) {
  const bricks = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = row[x];
      if (c === '.') { x++; continue; }
      let run = 1;
      while (x + run < row.length && row[x + run] === c) run++;
      let pos = x;
      let first = true;
      while (pos < x + run) {
        const left = x + run - pos;
        let w = Math.min(left, first && y % 2 ? 2 : 3);
        if (left - w === 1 && w > 1) w--; // avoid a lonely 1-unit brick at the end
        bricks.push({ x: pos, y, w, color: c });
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
  const bricks = toBricks(rows);
  // Build from the bottom up.
  bricks.sort((a, b) => b.y - a.y || a.x - b.x);
  bricks.forEach((b) => {
    b.el = drawBrick(b);
    b.el.classList.add('ghost');
    root.append(b.el);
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
    if (this.model.finale === 'launch') {
      const flame = document.createElement('div');
      flame.className = 'flame';
      mover.append(flame);
      setTimeout(() => whoosh(2), 700);
      setTimeout(() => smoke(stage), 700);
    } else if (this.model.finale === 'drive') {
      setTimeout(() => whoosh(1.2), 500);
      fanfare(2.6);
    } else if (this.model.finale === 'fireworks') {
      [600, 1100, 1600, 2100].forEach((t, i) => setTimeout(() => {
        burst(stage, 15 + Math.random() * 70, 5 + Math.random() * 25, 22);
        pop();
      }, t + i * 40));
      fanfare(0.2);
    } else {
      fanfare(0.2);
    }
    return stage;
  }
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
