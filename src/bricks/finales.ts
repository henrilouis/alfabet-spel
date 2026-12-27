// What each finished model does.
import { bark, chop, fanfare, pop, roar, siren, toot, whoosh } from '../media/sfx.ts';
import type { Finale } from '../rules/models.ts';
import type { Model, Spray, Viewer } from './viewer.ts';

interface Stage {
  show: Viewer;
  model: Model;
  // Keep spraying bricks for some seconds, one every so many.
  stream: (seconds: number, every: number, spray: Spray) => void;
}

type Cue = [at: number, run: (stage: Stage) => void];

interface Act {
  length: number;
  away?: number;
  move: (t: number, model: Model, show: Viewer) => void;
  cues: Cue[];
}

export const TAU = Math.PI * 2;
const deg = (n: number) => (n * Math.PI) / 180;
const between = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
export const smooth = (u: number) => u * u * (3 - 2 * u);
const speedUp = (u: number) => u ** 3;
const slowDown = (u: number) => 1 - (1 - u) ** 3;
// Swings from 0 to 1 and -1 and back to 0, `times` times between two moments.
const swing = (t: number, from: number, to: number, times: number) => Math.sin(between(t, from, to) * TAU * times);
// Jumps up `times` times between two moments.
const hops = (t: number, from: number, to: number, times: number) =>
  Math.abs(Math.sin(between(t, from, to) * Math.PI * times));

// Off the screen on one side and back in from the other. Coming in it is further
// from the camera, so it has to start further away.
function driveRound(t: number, model: Model, show: Viewer, off: [number, number], back: [number, number]) {
  const far = show.away('side') * 1.2;
  if (t < off[1]) model.group.position.x = speedUp(between(t, ...off)) * far;
  else model.group.position.x = -(1 - slowDown(between(t, ...back))) * far * 1.6;
  // Down off the scene and back up onto it.
  const x = Math.abs(model.group.position.x);
  model.group.position.y = -smooth(between(x, model.edge, model.edge + 5)) * (model.def.step ?? 0);
  for (const p of model.parts) if (p.name === 'wheel') p.group.rotation.z = -model.group.position.x / 1.4;
}

// What each finished model does. `move` poses the model for a moment in time (in
// seconds), `cues` start sounds and streams of bricks, in order of time. `away`:
// until then the model may be off the screen. After `length` it turns slowly.
// Points are [x, y, z] in the drawing in models.ts; an angle of 0 is forwards.
export const FINALES: Record<Finale, Act> = {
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
      [
        0.7,
        ({ stream }) => {
          void whoosh(2);
          stream(2.4, 0.014, {
            from: [0.5, 14, 0],
            angle: -90,
            spread: 36,
            reach: 6,
            life: 0.5,
            size: 1.5,
            colors: 'YYOOR',
          });
          stream(1.3, 0.03, {
            from: [0.5, 15, 0],
            angle: 0,
            spread: 360,
            reach: 9,
            size: 2.2,
            life: 1.3,
            colors: 'WWS',
          });
        },
      ],
      [
        3.6,
        ({ stream }) => {
          void whoosh(1.1);
          stream(1.1, 0.02, {
            from: [0.5, 14, 0],
            angle: -90,
            spread: 36,
            reach: 5,
            life: 0.4,
            size: 1.3,
            colors: 'YYOOR',
          });
        },
      ],
      [4.7, () => void fanfare()],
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
      [0.5, () => void whoosh(1.2)],
      [2.6, () => void fanfare()],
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
    cues: [[0.2, () => void fanfare()]],
  },
  fireworks: {
    length: 3.2,
    move(t, model) {
      const s = 0.8 + 0.2 * slowDown(between(t, 0, 0.4)) + hops(t, 0, 0.5, 1) * 0.08;
      model.group.scale.set(s, s, s);
      model.turn('flag', 'y', Math.sin(t * 7) * 0.4);
    },
    cues: [
      [0.2, () => void fanfare()],
      ...[0.6, 1.15, 1.7, 2.25, 2.8].map((at, i): Cue => [
        at,
        ({ show, model }) => {
          void pop();
          const side = i % 2 ? 1 : -1;
          show.firework(model.point([model.center + side * (3 + Math.random() * 6), -1 - Math.random() * 3, 3]));
        },
      ]),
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
      [0.1, () => void fanfare()],
      ...[0.9, 2.5].map((at): Cue => [
        at,
        ({ stream }) => {
          void roar(1);
          stream(1, 0.016, { from: [15.5, 4.5, 0], angle: -8, spread: 28, reach: 8, size: 1.3, colors: 'RROOY' });
        },
      ]),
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
      [0.2, () => void siren()],
      [
        1.5,
        ({ stream }) => {
          void whoosh(1.8);
          stream(2, 0.016, {
            part: 'ladder',
            from: [11, 1.5, 0],
            angle: 12,
            spread: 14,
            reach: 9,
            fall: 9,
            colors: 'BBLL',
          });
        },
      ],
      [3.6, () => void fanfare()],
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
    cues: [...[0.8, 1.5, 2.2, 2.9].map((at): Cue => [at, () => void chop()]), [3.2, () => void fanfare()]],
  },
  steam: {
    length: 3.8,
    away: 3.5,
    move(t, model, show) {
      driveRound(t, model, show, [1, 2.1], [2.2, 3.5]);
      if (t < 1) model.group.position.y = hops(t, 0.2, 1, 5) * 0.15;
    },
    cues: [
      [
        0.2,
        ({ stream }) => {
          void toot();
          stream(3.4, 0.05, {
            from: [13.5, 1, 0],
            angle: 100,
            spread: 30,
            reach: 6,
            size: 1.7,
            life: 1.2,
            colors: 'WWS',
          });
        },
      ],
      [0.9, () => void whoosh(1.4)],
      [3.4, () => void toot()],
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
    cues: [
      [0.2, () => void whoosh(3.4)],
      [3.9, () => void fanfare()],
    ],
  },
  bark: {
    length: 3.2,
    move(t, model) {
      model.group.position.y = (hops(t, 0.35, 1.05, 2) + hops(t, 1.65, 2.35, 2)) * 1.6;
      model.group.rotation.z = (hops(t, 0.35, 1.05, 2) + hops(t, 1.65, 2.35, 2)) * 0.1;
      model.turn('tail', 'x', Math.sin(t * 20) * 0.5 * (1 - between(t, 2.8, 3.2)));
    },
    cues: [
      [
        0.4,
        ({ stream }) => {
          void bark();
          stream(1.9, 0.09, { from: [11, 1, 0], angle: 90, spread: 80, reach: 5, colors: 'MMR' });
        },
      ],
      ...[0.75, 1.7, 2.05].map((at): Cue => [at, () => void bark()]),
      [2.7, () => void fanfare()],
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
      for (const p of model.parts)
        if (p.name === 'ship') p.group.position.y += (0.3 + Math.sin(t * 4 + 1) * 0.3) * calm;
      for (const p of model.parts) if (p.name === 'sea') p.group.position.x += Math.sin(t * 4) * 0.3 * calm;
    },
    cues: [
      ...[
        { at: 0.7, x: 10 },
        { at: 1.5, x: 7 },
        { at: 2.3, x: 4 },
      ].map(({ at, x }): Cue => [
        at,
        ({ show, model }) => {
          void pop();
          show.firework(model.point([x + 0.5, 9, 5]), { reach: 7, count: 24 });
        },
      ]),
      [2.9, () => void fanfare()],
    ],
  },
  spin: {
    length: 3.2,
    move(t, model) {
      model.group.rotation.y = -smooth(between(t, 0.3, 2.1)) * TAU * 4;
      model.group.position.y = hops(t, 0.3, 2.1, 1) * 2.5;
      const cut =
        smooth(between(t, 2.15, 2.3)) * 35 - smooth(between(t, 2.3, 2.45)) * 130 + smooth(between(t, 2.6, 2.9)) * 95;
      model.turn('sword', 'z', deg(cut));
    },
    cues: [
      [0.2, () => void whoosh(1.8)],
      [
        2.4,
        ({ show }) => {
          void chop();
          show.spray({ from: [15, 8, 0], angle: 0, spread: 140, reach: 6, count: 24, size: 1.2, colors: 'YYWS' });
        },
      ],
      [2.6, () => void fanfare()],
    ],
  },
};
