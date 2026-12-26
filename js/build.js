// The brick build: every correct answer in a round snaps a few bricks onto
// a model. When the round is done, the model comes alive.
import { snap, whoosh, fanfare, pop, siren, toot, bark, roar, chop } from './sfx.js';
import { COLORS, MODELS } from './models.js';
import { Model, viewer, REDUCED_MOTION } from './bricks3d.js';

function nextModel() {
  const i = Number(localStorage.getItem('alfabet-spel:bouw') || 0);
  localStorage.setItem('alfabet-spel:bouw', String((i + 1) % MODELS.length));
  return MODELS[i % MODELS.length];
}

const TAU = Math.PI * 2;
const deg = (n) => (n * Math.PI) / 180;
const between = (t, from, to) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const smooth = (u) => u * u * (3 - 2 * u);
const speedUp = (u) => u ** 3;
const slowDown = (u) => 1 - (1 - u) ** 3;
// Swings from 0 to 1 and -1 and back to 0, `times` times between two moments.
const swing = (t, from, to, times) => Math.sin(between(t, from, to) * TAU * times);
// Jumps up `times` times between two moments.
const hops = (t, from, to, times) => Math.abs(Math.sin(between(t, from, to) * Math.PI * times));

const DROP = 0.5; // seconds a brick takes to fall into place

// One build per round, shown in a corner panel during the questions.
export class Build {
  // Where 3D doesn't work there is no build: rounds then end with a plain star.
  static start(steps) {
    return viewer() ? new Build(steps) : null;
  }

  constructor(steps) {
    this.model = new Model(nextModel());
    this.steps = steps;
    this.done = 0;
    this.falling = [];
    this.turned = 1; // 0 to 1: the turn the model makes after a correct answer
    this.model.bricks.forEach((b) => this.model.setBrick(b, { ghost: true }));
    this.panel = document.createElement('div');
    this.panel.className = 'build-panel';
    this.panel.setAttribute('aria-hidden', 'true');
    viewer().show(this.panel, this.model, { update: (dt) => this.update(dt) });
  }

  // The panel, for the next question's screen.
  mount() {
    this.panel.classList.remove('pop'); // or it would bounce again on the new screen
    viewer().wake();
    return this.panel;
  }

  // Snap on the next batch of bricks.
  step() {
    if (this.done >= this.steps) return;
    const { bricks } = this.model;
    const from = Math.round((this.done / this.steps) * bricks.length);
    this.done++;
    const to = Math.round((this.done / this.steps) * bricks.length);
    this.panel.classList.remove('pop');
    void this.panel.offsetWidth;
    this.panel.classList.add('pop');
    // However many bricks there are, the last one lands within a second.
    const gap = Math.min(0.07, 0.5 / (to - from));
    bricks.slice(from, to).forEach((brick, i) => {
      if (REDUCED_MOTION.matches) this.model.setBrick(brick);
      else this.falling.push({ brick, wait: i * gap });
    });
    const clicks = Math.min(8, to - from);
    for (let i = 0; i < clicks; i++) snap(0.28 + (i * (to - from) * gap) / clicks);
    this.turned = REDUCED_MOTION.matches ? 1 : 0;
    viewer().wake();
  }

  update(dt) {
    this.falling = this.falling.filter((f) => {
      f.wait -= dt;
      if (f.wait > 0) return true;
      const u = Math.min(1, -f.wait / DROP);
      this.model.setBrick(f.brick, { drop: 9 * (1 - u) ** 2 * (1 - u * 1.6) });
      return u < 1;
    });
    this.turned = Math.min(1, this.turned + dt / 1.6);
    viewer().table.rotation.y = this.model.def.yaw + smooth(this.turned) * TAU;
    return this.falling.length > 0 || this.turned < 1;
  }

  // The finished model, big, doing its thing. Afterwards it turns slowly, and a
  // finger can turn it too.
  finale() {
    const { model } = this;
    model.bricks.forEach((b) => model.setBrick(b));
    const stage = document.createElement('div');
    stage.className = 'finale';
    stage.setAttribute('aria-hidden', 'true');
    const show = viewer();
    const act = FINALES[model.def.finale];
    const cues = act.cues.map(([at, run]) => ({ at, run }));
    const streams = [];
    const stream = (seconds, every, options) => streams.push({ left: seconds, every, wait: 0, options });
    const hand = turnByHand(stage, show, () => t >= (act.away || 0));
    let t = 0;
    show.show(stage, model, {
      full: true,
      update(dt) {
        t += dt;
        while (cues.length && cues[0].at <= t) cues.shift().run({ show, model, stream });
        if (!REDUCED_MOTION.matches) {
          model.rest();
          act.move(t, model, show);
          for (const s of streams) {
            s.left -= dt;
            for (s.wait -= dt; s.left > 0 && s.wait <= 0; s.wait += s.every) show.spray(s.options);
          }
        }
        hand(dt, t > act.length && !REDUCED_MOTION.matches);
      },
    });
    return stage;
  }
}

// Turn the model by dragging. While it is `away` (driving off, say) it can't be
// turned, or it would drive the wrong way.
function turnByHand(stage, show, ready) {
  let speed = 0;
  let held = null;
  stage.addEventListener('pointerdown', (e) => {
    if (held || !ready()) return;
    held = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 };
    speed = 0;
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', (e) => {
    if (held?.id !== e.pointerId) return;
    const dx = (e.clientX - held.x) * 0.011;
    show.table.rotation.y += dx;
    show.pitch = Math.min(1.2, Math.max(0.02, show.pitch + (e.clientY - held.y) * 0.006));
    held.x = e.clientX;
    held.y = e.clientY;
    held.moved += dx;
  });
  const letGo = (e) => { if (held?.id === e.pointerId) held = null; };
  stage.addEventListener('pointerup', letGo);
  stage.addEventListener('pointercancel', letGo);

  return (dt, idle) => {
    if (held) {
      if (dt) speed = speed * 0.7 + (held.moved / dt) * 0.3;
      held.moved = 0;
      return;
    }
    // Spin on after a flick, then settle into the slow turn.
    speed += ((idle ? 0.45 : 0) - speed) * Math.min(1, dt * 1.8);
    show.table.rotation.y += speed * dt;
  };
}

// Off the screen on one side and back in from the other. Coming in it is further
// from the camera, so it has to start further away.
function driveRound(t, model, show, off, back) {
  const far = show.away('side') * 1.2;
  if (t < off[1]) model.group.position.x = speedUp(between(t, ...off)) * far;
  else model.group.position.x = -(1 - slowDown(between(t, ...back))) * far * 1.6;
  // Down off the scene and back up onto it.
  const x = Math.abs(model.group.position.x);
  model.group.position.y = -smooth(between(x, model.edge, model.edge + 5)) * model.def.step;
  for (const p of model.parts) if (p.name === 'wheel') p.group.rotation.z = -model.group.position.x / 1.4;
}

// What each finished model does. `move` poses the model for a moment in time (in
// seconds), `cues` start sounds and streams of bricks, in order of time. `away`:
// until then the model may be off the screen. After `length` it turns slowly.
// Points are [x, y, z] in the drawing in models.js; an angle of 0 is forwards.
const FINALES = {
  launch: {
    length: 5,
    away: 4.8,
    move(t, model, show) {
      const { position, rotation } = model.group;
      const shake = t > 0.7 && t < 1.8 ? 0.12 : 0;
      position.x = Math.sin(t * 90) * shake;
      if (t < 3.6) {
        position.y = speedUp(between(t, 1.7, 3.2)) * show.away('up');
        rotation.y = speedUp(between(t, 1.7, 3.2)) * 4;
      } else {
        position.y = (1 - slowDown(between(t, 3.6, 4.8))) * show.away('up');
      }
    },
    cues: [
      [0.7, ({ stream }) => {
        whoosh(2);
        stream(2.4, 0.014, { from: [0.5, 14, 0], angle: -90, spread: 36, reach: 6, life: 0.5, size: 1.5, colors: 'YYOOR' });
        stream(1.3, 0.03, { from: [0.5, 15, 0], angle: 0, spread: 360, reach: 9, size: 2.2, life: 1.3, colors: 'WWS' });
      }],
      [3.6, ({ stream }) => {
        whoosh(1.1);
        stream(1.1, 0.02, { from: [0.5, 14, 0], angle: -90, spread: 36, reach: 5, life: 0.4, size: 1.3, colors: 'YYOOR' });
      }],
      [4.7, () => fanfare()],
    ],
  },
  drive: {
    length: 3.4,
    away: 3.2,
    move(t, model, show) {
      driveRound(t, model, show, [0.8, 1.8], [2, 3.2]);
      if (t > 0.3 && t < 0.8) model.group.position.y = hops(t, 0.3, 0.8, 6) * 0.15;
    },
    cues: [
      [0.3, ({ stream }) => stream(1.2, 0.04, { from: [-1, 4.5, 0], angle: 180, spread: 40, reach: 4, colors: 'WS' })],
      [0.5, () => whoosh(1.2)],
      [2.6, () => fanfare()],
    ],
  },
  dance: {
    length: 3.6,
    move(t, model) {
      const { position, rotation } = model.group;
      position.y = hops(t, 0.3, 3.3, 12) * 1.6;
      rotation.z = swing(t, 0.3, 3.3, 6) * 0.14;
      rotation.y = smooth(between(t, 1.8, 3.3)) * TAU;
      const wave = between(t, 0.3, 0.6) * (1 - between(t, 3.1, 3.4));
      model.turn('armleft', 'z', -(1.6 + Math.sin(t * 12) * 0.7) * wave);
      model.turn('armright', 'z', (1.6 + Math.sin(t * 12) * 0.7) * wave);
      model.light('LY', t > 0.3 && t < 3.3 && t % 0.5 > 0.25);
    },
    cues: [[0.2, () => fanfare()]],
  },
  fireworks: {
    length: 3.2,
    move(t, model) {
      const s = 0.8 + 0.2 * slowDown(between(t, 0, 0.4)) + hops(t, 0, 0.5, 1) * 0.08;
      model.group.scale.set(s, s, s);
      model.turn('flag', 'y', Math.sin(t * 7) * 0.4);
    },
    cues: [
      [0.2, () => fanfare()],
      ...[0.6, 1.15, 1.7, 2.25, 2.8].map((at, i) => [at, ({ show, model }) => {
        pop();
        const side = i % 2 ? 1 : -1;
        show.firework(model.point([model.center + side * (3 + Math.random() * 6), -1 - Math.random() * 3, 3]));
      }]),
    ],
  },
  // The dragon breathes fire, twice.
  fire: {
    length: 4.2,
    move(t, model) {
      model.group.position.y = hops(t, 0.2, 1.1, 2) * 1.6;
      model.turn('wing', 'x', -(swing(t, 0.2, 3.8, 6) * 0.45));
      model.turn('tail', 'y', swing(t, 0.2, 3.8, 5) * 0.4);
      // Leaning into it.
      model.group.rotation.z = -0.1 * (hops(t, 0.9, 1.9, 1) + hops(t, 2.5, 3.5, 1));
    },
    cues: [
      [0.1, () => fanfare()],
      ...[0.9, 2.5].map((at) => [at, ({ stream }) => {
        roar(1);
        stream(1, 0.016, { from: [15.5, 4.5, 0], angle: -8, spread: 28, reach: 8, size: 1.3, colors: 'RROOY' });
      }]),
    ],
  },
  // The ladder goes up and turns, and the fire engine sprays water.
  spray: {
    length: 4.4,
    move(t, model) {
      const up = smooth(between(t, 0.3, 1.4)) * (1 - smooth(between(t, 3.6, 4.3)));
      model.turn('ladder', 'z', deg(28) * up);
      model.turn('ladder', 'y', swing(t, 1.5, 3.5, 1) * 0.35);
      model.light('B', t < 3.8 && t % 0.3 > 0.15);
    },
    cues: [
      [0.2, () => siren()],
      [1.5, ({ stream }) => {
        whoosh(1.8);
        stream(2, 0.016, { part: 'ladder', from: [11, 1.5, 0], angle: 12, spread: 14, reach: 9, fall: 9, colors: 'BBLL' });
      }],
      [3.6, () => fanfare()],
    ],
  },
  snap: {
    length: 3.8,
    move(t, model) {
      const { position, rotation } = model.group;
      position.x = swing(t, 0.3, 3.1, 4) * 0.6;
      rotation.y = swing(t, 0.3, 3.1, 4) * 0.12;
      model.turn('tail', 'y', swing(t, 0.2, 3.3, 5) * 0.4);
      // Slowly open, and shut at once.
      const u = between(t, 0.1, 2.9) * 4;
      const bite = u % 1;
      model.turn('jaw', 'z', u < 4 ? deg(38) * (bite < 0.75 ? smooth(bite / 0.75) : 1 - (bite - 0.75) / 0.25) : 0);
    },
    // Snap, snap, snap: when the jaw shuts.
    cues: [...[0.8, 1.5, 2.2, 2.9].map((at) => [at, () => chop()]), [3.2, () => fanfare()]],
  },
  steam: {
    length: 3.8,
    away: 3.5,
    move(t, model, show) {
      driveRound(t, model, show, [1, 2.1], [2.2, 3.5]);
      if (t < 1) model.group.position.y = hops(t, 0.2, 1, 5) * 0.15;
    },
    cues: [
      [0.2, ({ stream }) => {
        toot();
        stream(3.4, 0.05, { from: [13.5, 1, 0], angle: 100, spread: 30, reach: 6, size: 1.7, life: 1.2, colors: 'WWS' });
      }],
      [0.9, () => whoosh(1.4)],
      [3.4, () => toot()],
    ],
  },
  fly: {
    length: 4.6,
    move(t, model) {
      const { position, rotation } = model.group;
      const u = smooth(between(t, 0.6, 4.1));
      const up = Math.sin(u * Math.PI);
      // One round through the air, nose first.
      position.set(Math.sin(u * TAU) * 4, up * 7, (Math.cos(u * TAU) - 1) * 3);
      rotation.y = u * TAU;
      rotation.z = -0.18 * Math.sin(u * TAU);
      const spin = 26 * (between(t, 0.1, 0.8) * t - smooth(between(t, 4.1, 4.6)) * (t - 4.1));
      model.turn('rotor', 'y', spin);
      model.turn('tailrotor', 'z', spin);
    },
    cues: [[0.2, () => whoosh(3.4)], [3.9, () => fanfare()]],
  },
  bark: {
    length: 3.2,
    move(t, model) {
      model.group.position.y = (hops(t, 0.35, 1.05, 2) + hops(t, 1.65, 2.35, 2)) * 1.6;
      model.group.rotation.z = (hops(t, 0.35, 1.05, 2) + hops(t, 1.65, 2.35, 2)) * 0.1;
      model.turn('tail', 'x', Math.sin(t * 20) * 0.5 * (1 - between(t, 2.8, 3.2)));
    },
    cues: [
      [0.4, ({ stream }) => {
        bark();
        stream(1.9, 0.09, { from: [11, 1, 0], angle: 90, spread: 80, reach: 5, colors: 'MMR' });
      }],
      ...[0.75, 1.7, 2.05].map((at) => [at, () => bark()]),
      [2.7, () => fanfare()],
    ],
  },
  // Rolling on the waves, with confetti from the cannons.
  sail: {
    length: 3.8,
    move(t, model) {
      const calm = 1 - between(t, 3, 3.8);
      model.turn('ship', 'z', Math.sin(t * 4) * 0.08 * calm);
      model.turn('ship', 'x', Math.sin(t * 2.6) * 0.09 * calm);
      model.turn('flag', 'y', Math.sin(t * 7) * 0.4);
      for (const p of model.parts) if (p.name === 'ship') p.group.position.y += (0.3 + Math.sin(t * 4 + 1) * 0.3) * calm;
      for (const p of model.parts) if (p.name === 'sea') p.group.position.x += Math.sin(t * 4) * 0.3 * calm;
    },
    cues: [
      ...[[0.7, 10], [1.5, 7], [2.3, 4]].map(([at, x]) => [at, ({ show, model }) => {
        pop();
        show.firework(model.point([x + 0.5, 9, 5]), { reach: 7, count: 24 });
      }]),
      [2.9, () => fanfare()],
    ],
  },
  spin: {
    length: 3.2,
    move(t, model) {
      model.group.rotation.y = -smooth(between(t, 0.3, 2.1)) * TAU * 4;
      model.group.position.y = hops(t, 0.3, 2.1, 1) * 2.5;
      const cut = smooth(between(t, 2.15, 2.3)) * 35 - smooth(between(t, 2.3, 2.45)) * 130 + smooth(between(t, 2.6, 2.9)) * 95;
      model.turn('sword', 'z', deg(cut));
    },
    cues: [
      [0.2, () => whoosh(1.8)],
      [2.4, ({ show }) => {
        chop();
        show.spray({ from: [15, 8, 0], angle: 0, spread: 140, reach: 6, count: 24, size: 1.2, colors: 'YYWS' });
      }],
      [2.6, () => fanfare()],
    ],
  },
};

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
