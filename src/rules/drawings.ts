// How to draw each thing, step by step, in a 100 x 100 box. A step has a
// spoken line and one or more parts; within a step he may draw the parts in
// any order. Parts are coloured in when they are done, and later parts lie on
// top of earlier ones. To add a drawing: add it here, then record the new
// lines (see "Stem" in the README). Avoid "een" in the lines: the voice script
// reads it as the number one.
import { line, arc, join } from './strokes.ts';
import type { Point } from './types.ts';

export interface DrawPart {
  points: Point[];
  fill: string | null;
  closed?: boolean;
  dot?: boolean;
  size?: number;
}

export interface DrawStep {
  say: string;
  parts: DrawPart[];
}

export type Move = 'drive' | 'swim' | 'fly' | 'launch' | 'hop' | 'rock' | 'sail';

export interface Drawing {
  id: string;
  name: string;
  move: Move;
  steps: DrawStep[];
}

const RED = '#ff5c5c';
const BLUE = '#5cc8ff';
const SKY = '#cdeeff';
const YELLOW = '#ffd23f';
const GREEN = '#7ae582';
const ORANGE = '#ff9f1c';
const PINK = '#ff7eb6';
const PURPLE = '#b69cff';
const BROWN = '#c98a4b';
const SKIN = '#ffd9b8';
const WHITE = '#ffffff';
const GREY = '#8d8a99';
const SILVER = '#d3d1dc';
const SAND = '#f3cf98';
const INK = '#111111';

const path = (...pts: Point[]) => join(...pts.slice(1).map((p, i) => line(...pts[i]!, ...p)));
// A bend from a to b, pulled towards c.
const bend = ([ax, ay]: Point, [cx, cy]: Point, [bx, by]: Point): Point[] => {
  const n = Math.max(2, Math.round((Math.hypot(cx - ax, cy - ay) + Math.hypot(bx - cx, by - cy)) / 2));
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    return [u * u * ax + 2 * u * t * cx + t * t * bx, u * u * ay + 2 * u * t * cy + t * t * by];
  });
};

// The kinds of parts.
const open = (points: Point[], fill: string | null = null): DrawPart => ({ points, fill, closed: false });
const shape = (points: Point[], fill: string | null): DrawPart => ({ points, fill, closed: true });
const poly = (fill: string | null, ...pts: Point[]) => shape(path(...pts, pts[0]!), fill);
// Circles start at the top and go anticlockwise, like the letter o.
const circle = (fill: string | null, cx: number, cy: number, rx: number, ry = rx) =>
  shape(arc(cx, cy, rx, ry, -90, -450), fill);
const dot = (x: number, y: number, fill = INK, size = 2.6): DrawPart => ({ dot: true, points: [[x, y]], fill, size });

const around = <T>(n: number, fn: (angle: number) => T) =>
  Array.from({ length: n }, (_, i) => fn((i / n) * 2 * Math.PI - Math.PI / 2));

// `name` is with its article, for the spoken lines. `move` is what it does
// when it is finished (see MOVES in draw.js).
export const DRAWINGS: Drawing[] = [
  {
    id: 'zon',
    name: 'de zon',
    move: 'rock',
    steps: [
      { say: 'Eerst het grote rondje.', parts: [circle(YELLOW, 50, 50, 22)] },
      {
        say: 'Nu de stralen.',
        parts: around(8, (a) =>
          open(line(50 + 29 * Math.cos(a), 50 + 29 * Math.sin(a), 50 + 43 * Math.cos(a), 50 + 43 * Math.sin(a))),
        ),
      },
      { say: 'Dan de ogen.', parts: [dot(42, 46), dot(58, 46)] },
      { say: 'En de mond.', parts: [open(arc(50, 51, 10, 9, 160, 20))] },
    ],
  },
  {
    id: 'huis',
    name: 'het huis',
    move: 'hop',
    steps: [
      { say: 'Eerst de muren.', parts: [poly(YELLOW, [22, 46], [22, 90], [78, 90], [78, 46])] },
      { say: 'Nu het dak.', parts: [poly(RED, [50, 12], [12, 46], [88, 46])] },
      { say: 'Dan de deur.', parts: [open(path([54, 90], [54, 62], [70, 62], [70, 90]), BROWN)] },
      { say: 'En het raam.', parts: [poly(SKY, [29, 57], [29, 73], [45, 73], [45, 57])] },
    ],
  },
  {
    id: 'auto',
    name: 'de auto',
    move: 'drive',
    steps: [
      { say: 'Eerst de onderkant.', parts: [poly(RED, [8, 48], [8, 72], [92, 72], [92, 48])] },
      { say: 'Nu het dak.', parts: [open(path([22, 48], [34, 24], [64, 24], [78, 48]), SKY)] },
      { say: 'Dan de wielen.', parts: [circle(GREY, 28, 73, 11), circle(GREY, 72, 73, 11)] },
      { say: 'En de streep tussen de ramen.', parts: [open(line(50, 24, 50, 48))] },
    ],
  },
  {
    id: 'boom',
    name: 'de boom',
    move: 'rock',
    steps: [
      { say: 'Eerst de stam.', parts: [poly(BROWN, [42, 58], [42, 92], [58, 92], [58, 58])] },
      { say: 'Nu de ronde bladeren.', parts: [circle(GREEN, 50, 37, 31, 27)] },
      {
        say: 'En de appels.',
        parts: [dot(36, 34, RED, 4), dot(54, 24, RED, 4), dot(64, 44, RED, 4), dot(46, 50, RED, 4)],
      },
    ],
  },
  {
    id: 'vis',
    name: 'de vis',
    move: 'swim',
    steps: [
      { say: 'Eerst het ronde lijf.', parts: [circle(ORANGE, 46, 56, 30, 21)] },
      { say: 'Nu de staart.', parts: [poly(YELLOW, [74, 56], [94, 38], [94, 74])] },
      { say: 'Dan het oog.', parts: [dot(30, 51)] },
      { say: 'En de belletjes.', parts: [dot(12, 40, SKY, 4.2), dot(20, 25, SKY, 4.2), dot(10, 11, SKY, 4.2)] },
    ],
  },
  {
    id: 'boot',
    name: 'de boot',
    move: 'sail',
    steps: [
      { say: 'Eerst de onderkant.', parts: [poly(RED, [12, 60], [28, 82], [72, 82], [88, 60])] },
      { say: 'Nu de mast.', parts: [open(line(46, 60, 46, 10))] },
      { say: 'Dan het zeil.', parts: [poly(WHITE, [46, 12], [46, 50], [80, 50])] },
      {
        say: 'En de golven.',
        parts: [open(join(...[8, 29, 50, 71].map((x) => bend([x, 91], [x + 10.5, 100], [x + 21, 91]))))],
      },
    ],
  },
  {
    id: 'bloem',
    name: 'de bloem',
    move: 'rock',
    steps: [
      { say: 'Eerst het rondje in het midden.', parts: [circle(YELLOW, 50, 34, 9)] },
      {
        say: 'Nu de blaadjes.',
        parts: around(5, (a) => circle(PINK, 50 + 20 * Math.cos(a), 34 + 20 * Math.sin(a), 10.5)),
      },
      { say: 'Dan de steel.', parts: [open(line(50, 62, 50, 94))] },
      {
        say: 'En het groene blad.',
        parts: [shape(join(bend([50, 86], [54, 66], [78, 66]), bend([78, 66], [74, 86], [50, 86])), GREEN)],
      },
    ],
  },
  {
    id: 'vliegtuig',
    name: 'het vliegtuig',
    move: 'fly',
    steps: [
      { say: 'Eerst het lange lijf.', parts: [circle(WHITE, 52, 46, 42, 14)] },
      { say: 'Nu de staart.', parts: [open(path([18, 38], [8, 16], [22, 16], [36, 33]), BLUE)] },
      { say: 'Dan de vleugel.', parts: [poly(BLUE, [44, 50], [26, 82], [42, 82], [66, 50])] },
      { say: 'En de raampjes.', parts: [dot(48, 41, SKY, 3.2), dot(61, 41, SKY, 3.2), dot(74, 41, SKY, 3.2)] },
    ],
  },
  {
    id: 'kat',
    name: 'de kat',
    move: 'hop',
    steps: [
      { say: 'Eerst het ronde hoofd.', parts: [circle(ORANGE, 50, 56, 30)] },
      {
        say: 'Nu de oren.',
        parts: [
          open(path([25, 39.4], [22, 10], [42, 27.1]), ORANGE),
          open(path([75, 39.4], [78, 10], [58, 27.1]), ORANGE),
        ],
      },
      { say: 'Dan de ogen.', parts: [dot(39, 50), dot(61, 50)] },
      { say: 'Nu de neus.', parts: [dot(50, 60, PINK, 3.4)] },
      {
        say: 'En de snorharen.',
        parts: [
          open(line(33, 62, 8, 57)),
          open(line(33, 71, 8, 76)),
          open(line(67, 62, 92, 57)),
          open(line(67, 71, 92, 76)),
        ],
      },
    ],
  },
  {
    id: 'raket',
    name: 'de raket',
    move: 'launch',
    steps: [
      {
        say: 'Eerst het lange lijf.',
        parts: [
          shape(
            join(
              bend([50, 6], [32, 20], [32, 44]),
              line(32, 44, 32, 72),
              line(32, 72, 68, 72),
              line(68, 72, 68, 44),
              bend([68, 44], [68, 20], [50, 6]),
            ),
            WHITE,
          ),
        ],
      },
      { say: 'Nu het ronde raam.', parts: [circle(BLUE, 50, 38, 9)] },
      {
        say: 'Dan de vleugels.',
        parts: [
          open(path([32, 46], [12, 64], [12, 82], [32, 70]), RED),
          open(path([68, 46], [88, 64], [88, 82], [68, 70]), RED),
        ],
      },
      { say: 'En het vuur.', parts: [open(path([36, 73], [42, 94], [50, 80], [58, 94], [64, 73]), ORANGE)] },
    ],
  },
  {
    id: 'poppetje',
    name: 'het poppetje',
    move: 'hop',
    steps: [
      { say: 'Eerst het hoofd.', parts: [circle(SKIN, 50, 22, 17)] },
      { say: 'Nu de ogen.', parts: [dot(43, 19), dot(57, 19)] },
      { say: 'Dan de mond.', parts: [open(arc(50, 23, 8, 8, 160, 20))] },
      { say: 'Nu de buik.', parts: [poly(PURPLE, [38, 39], [36, 66], [64, 66], [62, 39])] },
      { say: 'Dan de armen.', parts: [open(line(38, 45, 14, 58)), open(line(62, 45, 86, 58))] },
      { say: 'En de benen.', parts: [open(line(43, 66, 40, 94)), open(line(57, 66, 60, 94))] },
    ],
  },
  {
    id: 'sneeuwpop',
    name: 'de sneeuwpop',
    move: 'hop',
    steps: [
      { say: 'Eerst de grote bal.', parts: [circle(WHITE, 50, 70, 25)] },
      { say: 'Nu de kleine bal.', parts: [circle(WHITE, 50, 28, 18)] },
      { say: 'Dan de ogen.', parts: [dot(42, 23), dot(57, 23)] },
      { say: 'Nu de neus.', parts: [open(path([49, 28], [72, 33], [49, 37]), ORANGE)] },
      { say: 'En de knopen.', parts: [dot(50, 58), dot(50, 70), dot(50, 82)] },
    ],
  },
  {
    id: 'spook',
    name: 'het spook',
    move: 'rock',
    steps: [
      {
        say: 'Eerst het lange lijf.',
        parts: [
          shape(
            join(
              arc(50, 44, 30, 34, 0, -180),
              line(20, 44, 20, 88),
              ...[20, 40, 60].map((x) => bend([x, 88], [x + 10, 74], [x + 20, 88])),
              line(80, 88, 80, 44),
            ),
            SKY,
          ),
        ],
      },
      { say: 'Dan de ogen.', parts: [dot(39, 40, INK, 3.6), dot(61, 40, INK, 3.6)] },
      { say: 'En de open mond.', parts: [circle(RED, 50, 58, 8)] },
    ],
  },
  {
    id: 'robot',
    name: 'de robot',
    move: 'hop',
    steps: [
      { say: 'Eerst het vierkante hoofd.', parts: [poly(SILVER, [18, 32], [18, 90], [82, 90], [82, 32])] },
      { say: 'Nu de antenne.', parts: [open(line(50, 32, 50, 13))] },
      { say: 'Dan het lampje.', parts: [dot(50, 9, RED, 4.5)] },
      { say: 'Nu de ronde ogen.', parts: [circle(YELLOW, 36, 51, 9), circle(YELLOW, 64, 51, 9)] },
      { say: 'En de mond.', parts: [poly(WHITE, [32, 69], [32, 81], [68, 81], [68, 69])] },
    ],
  },
  {
    id: 'ninja',
    name: 'de ninja',
    move: 'hop',
    steps: [
      { say: 'Eerst het ronde hoofd.', parts: [circle(RED, 46, 54, 36)] },
      { say: 'Nu de strook voor de ogen.', parts: [poly(SKIN, [12, 42], [12, 62], [80, 62], [80, 42])] },
      { say: 'Dan de ogen.', parts: [dot(34, 52), dot(58, 52)] },
      { say: 'En de knoop.', parts: [poly(YELLOW, [81, 50], [97, 34], [97, 62])] },
    ],
  },
  {
    id: 'piraat',
    name: 'de piraat',
    move: 'rock',
    steps: [
      { say: 'Eerst het ronde hoofd.', parts: [circle(SKIN, 50, 58, 32)] },
      { say: 'Nu de hoofddoek.', parts: [shape(join(arc(50, 46, 35, 34, 0, -180), line(15, 46, 85, 46)), RED)] },
      { say: 'Dan het ooglapje.', parts: [circle(GREY, 63, 58, 9)] },
      { say: 'Nu het oog.', parts: [dot(38, 58)] },
      { say: 'En de mond.', parts: [open(arc(50, 70, 12, 9, 160, 20))] },
    ],
  },
  {
    id: 'monster',
    name: 'het monster',
    move: 'hop',
    steps: [
      { say: 'Eerst het dikke lijf.', parts: [circle(GREEN, 50, 58, 38, 34)] },
      {
        say: 'Nu de hoorns.',
        parts: [open(path([23, 34], [16, 8], [40, 25.2]), ORANGE), open(path([77, 34], [84, 8], [60, 25.2]), ORANGE)],
      },
      { say: 'Dan het grote oog.', parts: [circle(WHITE, 50, 45, 13)] },
      { say: 'Nu het zwarte puntje.', parts: [dot(50, 46, INK, 4.5)] },
      { say: 'Dan de grote mond.', parts: [shape(join(line(26, 66, 74, 66), arc(50, 66, 24, 17, 0, 180)), RED)] },
      {
        say: 'En de tanden.',
        parts: [open(path([33, 66], [39, 76], [45, 66]), WHITE), open(path([55, 66], [61, 76], [67, 66]), WHITE)],
      },
    ],
  },
  {
    id: 'hond',
    name: 'de hond',
    move: 'hop',
    steps: [
      { say: 'Eerst het ronde hoofd.', parts: [circle(SAND, 50, 50, 30, 34)] },
      { say: 'Nu de lange oren.', parts: [circle(BROWN, 17, 44, 11, 24), circle(BROWN, 83, 44, 11, 24)] },
      { say: 'Dan de ogen.', parts: [dot(39, 42), dot(61, 42)] },
      { say: 'Nu de neus.', parts: [dot(50, 56, INK, 5)] },
      { say: 'En de tong.', parts: [shape(join(line(41, 68, 59, 68), arc(50, 68, 9, 22, 0, 180)), PINK)] },
    ],
  },
  {
    id: 'leeuw',
    name: 'de leeuw',
    move: 'rock',
    steps: [
      { say: 'Eerst de grote manen.', parts: [circle(ORANGE, 50, 50, 43)] },
      { say: 'Nu het ronde hoofd.', parts: [circle(YELLOW, 50, 52, 28)] },
      { say: 'Dan de ogen.', parts: [dot(39, 46), dot(61, 46)] },
      { say: 'Nu de neus.', parts: [dot(50, 56, BROWN, 4)] },
      { say: 'En de mond.', parts: [open(join(arc(43, 64, 7, 7, 180, 0), arc(57, 64, 7, 7, 180, 0)))] },
    ],
  },
  {
    id: 'prinses',
    name: 'de prinses',
    move: 'rock',
    steps: [
      { say: 'Eerst het ronde hoofd.', parts: [circle(SKIN, 50, 62, 26)] },
      {
        say: 'Nu de kroon.',
        parts: [poly(YELLOW, [28, 42], [24, 14], [38, 27], [50, 8], [62, 27], [76, 14], [72, 42])],
      },
      { say: 'Dan de ogen.', parts: [dot(41, 59), dot(59, 59)] },
      { say: 'Nu de mond.', parts: [open(arc(50, 66, 10, 9, 160, 20))] },
      {
        say: 'En het lange haar.',
        parts: [
          shape(join(bend([26, 50], [-6, 74], [22, 94]), line(22, 94, 26, 50)), PURPLE),
          shape(join(bend([74, 50], [106, 74], [78, 94]), line(78, 94, 74, 50)), PURPLE),
        ],
      },
    ],
  },
];

// ---------- checking ----------

const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

const centre = (values: number[]) => (Math.min(...values) + Math.max(...values)) / 2;

// The middle of a line, whichever way it was drawn.
export function middle(points: Point[]): Point {
  return [centre(points.map((p) => p[0])), centre(points.map((p) => p[1]))];
}

const length = (pts: Point[]) => pts.slice(1).reduce((s, p, i) => s + distance(p, pts[i]!), 0);

// How far from the line is still fine. Small shapes need more care, otherwise
// a dab in the middle would count as a whole circle.
function tolerance(part: DrawPart): number {
  if (part.dot) return 11;
  const xs = part.points.map((p) => p[0]);
  const ys = part.points.map((p) => p[1]);
  const half = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2;
  const room = part.closed || part.fill ? half * 0.7 : length(part.points) * 0.4;
  return Math.min(10, Math.max(5, room));
}

interface PartCheck {
  part: DrawPart;
  tol: number;
  hit: boolean[];
  done: boolean;
}

// The part that a drawn point is on, and the nearest point of its guide.
function nearest(parts: PartCheck[], drawn: Point) {
  let best: { p: PartCheck; d: number; at: Point } | null = null;
  for (const p of parts) {
    for (const at of p.part.points) {
      const d = distance(at, drawn);
      if (d < p.tol && (!best || d < best.d)) best = { p, d, at };
    }
  }
  return best;
}

// Keeps track of which parts of the current step are done. Unlike with
// letters, the direction and starting point don't matter, and a line may be
// drawn in several goes.
export class StepCheck {
  readonly parts: PartCheck[];

  constructor(step: DrawStep) {
    this.parts = step.parts.map((part) => ({
      part,
      tol: tolerance(part),
      hit: part.points.map(() => false),
      done: false,
    }));
  }

  get done() {
    return this.parts.every((p) => p.done);
  }

  // The next bit to draw: the part and the point to start from.
  get next() {
    const p = this.parts.find((x) => !x.done);
    if (!p) return null;
    return { part: p.part, from: Math.max(0, p.hit.indexOf(false)) };
  }

  // Returns the part this line belongs to, or null when it is off.
  add(drawn: Point[]): DrawPart | null {
    const todo = this.parts.filter((p) => !p.done);
    const dots = todo.filter((p) => p.part.dot);
    if (dots.length) return this.tap(dots, drawn);

    const pts = spread(drawn);
    if (length(pts) < 4) return null;
    const hits = pts.map((at) => nearest(todo, at)).filter((hit) => hit !== null);
    if (hits.length / pts.length < 0.7) return null;
    // Only the nearest bit of the guide counts, so half a circle is not a whole one.
    for (const { p, at } of hits) {
      p.part.points.forEach((q, i) => {
        if (distance(at, q) < 4.5) p.hit[i] = true;
      });
    }
    for (const p of todo) p.done = p.hit.filter(Boolean).length / p.hit.length > 0.85;
    const score = (p: PartCheck) => hits.filter((hit) => hit.p === p).length;
    return todo.reduce((a, b) => (score(b) > score(a) ? b : a)).part;
  }

  // A tap, or a tiny circle or scribble, on a dot.
  tap(dots: PartCheck[], drawn: Point[]): DrawPart | null {
    const mid = middle(drawn);
    if (drawn.some((p) => distance(p, mid) > 10)) return null;
    const near = dots.map((p) => ({ p, d: distance(p.part.points[0]!, mid) })).sort((a, b) => a.d - b.d)[0];
    if (!near || near.d > near.p.tol) return null;
    near.p.done = true;
    near.p.hit[0] = true;
    return near.p.part;
  }
}

// Points at most 2 apart, so a quick line counts as much as a slow one.
function spread(points: Point[]): Point[] {
  return points.length < 2 ? points : join(...points.slice(1).map((p, i) => line(...points[i]!, ...p)));
}
