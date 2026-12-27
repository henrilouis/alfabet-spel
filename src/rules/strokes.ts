// How to write each letter: a list of strokes, each a list of points in the
// order the pen moves. Coordinates are in a 100 x 120 box: capitals run from
// y=10 to y=90, lowercase x-height is 40, the baseline 90, descenders reach 115.

import type { Point } from './types.ts';

export interface Stroke {
  dot: boolean;
  points: Point[];
}

type Character = (Point[] | Stroke)[];

const STEP = 2; // spacing between points

export function line(x1: number, y1: number, x2: number, y2: number): Point[] {
  const n = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / STEP));
  return Array.from({ length: n + 1 }, (_, i) => [x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n]);
}

// Angles in degrees: 0 = right, 90 = down. From a to b; b < a goes anticlockwise.
export function arc(cx: number, cy: number, rx: number, ry: number, a: number, b: number): Point[] {
  const len = (Math.abs(b - a) / 360) * Math.PI * (rx + ry);
  const n = Math.max(2, Math.round(len / STEP));
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = ((a + ((b - a) * i) / n) * Math.PI) / 180;
    return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)];
  });
}

export const join = (...parts: Point[][]): Point[] =>
  parts.flat().filter((p, i, all) => i === 0 || Math.hypot(p[0] - all[i - 1]![0], p[1] - all[i - 1]![1]) > 0.01);

// A dot (on i and j) is a stroke of one point: a tap is enough.
const dot = (x: number, y: number): Stroke => ({ dot: true, points: [[x, y]] });

const UPPER: Record<string, Character> = {
  A: [line(50, 10, 15, 90), line(50, 10, 85, 90), line(28, 62, 72, 62)],
  B: [
    line(25, 10, 25, 90),
    join(line(25, 10, 55, 10), arc(55, 30, 20, 20, -90, 90), line(55, 50, 25, 50)),
    join(line(25, 50, 58, 50), arc(58, 70, 22, 20, -90, 90), line(58, 90, 25, 90)),
  ],
  C: [arc(55, 50, 35, 40, -45, -315)],
  D: [line(25, 10, 25, 90), join(line(25, 10, 42, 10), arc(42, 50, 36, 40, -90, 90), line(42, 90, 25, 90))],
  E: [line(25, 10, 25, 90), line(25, 10, 75, 10), line(25, 50, 68, 50), line(25, 90, 75, 90)],
  F: [line(25, 10, 25, 90), line(25, 10, 75, 10), line(25, 50, 68, 50)],
  G: [join(arc(52, 50, 35, 40, -45, -360), line(87, 50, 62, 50))],
  H: [line(22, 10, 22, 90), line(78, 10, 78, 90), line(22, 50, 78, 50)],
  I: [line(50, 10, 50, 90)],
  J: [join(line(65, 10, 65, 65), arc(45, 65, 20, 25, 0, 180))],
  K: [line(25, 10, 25, 90), join(line(75, 10, 25, 55), line(25, 55, 78, 90))],
  L: [join(line(25, 10, 25, 90), line(25, 90, 75, 90))],
  M: [join(line(18, 90, 18, 10), line(18, 10, 50, 60), line(50, 60, 82, 10), line(82, 10, 82, 90))],
  N: [join(line(22, 90, 22, 10), line(22, 10, 78, 90), line(78, 90, 78, 10))],
  O: [arc(50, 50, 35, 40, -90, -450)],
  P: [line(25, 10, 25, 90), join(line(25, 10, 55, 10), arc(55, 30, 22, 20, -90, 90), line(55, 50, 25, 50))],
  Q: [arc(50, 50, 35, 40, -90, -450), line(58, 68, 85, 95)],
  R: [
    line(25, 10, 25, 90),
    join(line(25, 10, 55, 10), arc(55, 30, 22, 20, -90, 90), line(55, 50, 40, 50), line(40, 50, 78, 90)),
  ],
  S: [join(arc(50, 30, 26, 20, -30, -270), arc(50, 70, 28, 20, -90, 150))],
  T: [line(15, 10, 85, 10), line(50, 10, 50, 90)],
  U: [join(line(22, 10, 22, 60), arc(50, 60, 28, 30, 180, 0), line(78, 60, 78, 10))],
  V: [join(line(15, 10, 50, 90), line(50, 90, 85, 10))],
  W: [join(line(8, 10, 28, 90), line(28, 90, 50, 30), line(50, 30, 72, 90), line(72, 90, 92, 10))],
  X: [line(18, 10, 82, 90), line(82, 10, 18, 90)],
  Y: [line(18, 10, 50, 50), join(line(82, 10, 50, 50), line(50, 50, 50, 90))],
  Z: [join(line(18, 10, 82, 10), line(82, 10, 18, 90), line(18, 90, 82, 90))],
};

const LOWER: Record<string, Character> = {
  a: [arc(47, 65, 25, 25, -30, -390), line(72, 40, 72, 90)],
  b: [line(25, 10, 25, 90), arc(50, 65, 25, 25, 180, 540)],
  c: [arc(52, 65, 25, 25, -45, -315)],
  d: [arc(48, 65, 25, 25, -30, -390), line(73, 10, 73, 90)],
  e: [join(line(25, 65, 75, 65), arc(50, 65, 25, 25, 0, -315))],
  f: [join(arc(60, 25, 15, 15, -20, -180), line(45, 25, 45, 90)), line(30, 45, 65, 45)],
  g: [arc(48, 65, 25, 25, -30, -390), join(line(73, 40, 73, 100), arc(50, 100, 23, 15, 0, 160))],
  h: [line(25, 10, 25, 90), join(arc(50, 62, 25, 22, 180, 360), line(75, 62, 75, 90))],
  i: [line(50, 40, 50, 90), dot(50, 24)],
  j: [join(line(57, 40, 57, 100), arc(42, 100, 15, 15, 0, 160)), dot(57, 24)],
  k: [line(25, 10, 25, 90), join(line(70, 40, 25, 68), line(25, 68, 72, 90))],
  l: [line(50, 10, 50, 90)],
  m: [
    line(18, 40, 18, 90),
    join(arc(34, 58, 16, 18, 180, 360), line(50, 58, 50, 90)),
    join(arc(66, 58, 16, 18, 180, 360), line(82, 58, 82, 90)),
  ],
  n: [line(25, 40, 25, 90), join(arc(50, 62, 25, 22, 180, 360), line(75, 62, 75, 90))],
  o: [arc(50, 65, 25, 25, -90, -450)],
  p: [line(25, 40, 25, 115), arc(50, 65, 25, 25, 180, 540)],
  q: [arc(48, 65, 25, 25, -30, -390), line(73, 40, 73, 115)],
  r: [line(30, 40, 30, 90), arc(52, 62, 22, 22, 180, 300)],
  s: [join(arc(50, 52, 20, 12, -30, -270), arc(50, 77, 22, 13, -90, 150))],
  t: [join(line(45, 18, 45, 80), arc(58, 80, 13, 10, 180, 90)), line(30, 40, 65, 40)],
  u: [join(line(25, 40, 25, 68), arc(48, 68, 23, 22, 180, 0)), line(71, 40, 71, 90)],
  v: [join(line(25, 40, 50, 90), line(50, 90, 75, 40))],
  w: [join(line(12, 40, 30, 90), line(30, 90, 50, 50), line(50, 50, 70, 90), line(70, 90, 88, 40))],
  x: [line(25, 40, 75, 90), line(75, 40, 25, 90)],
  y: [line(25, 40, 50, 88), line(75, 40, 40, 115)],
  z: [join(line(25, 40, 75, 40), line(75, 40, 25, 90), line(25, 90, 75, 90))],
};

const DIGITS: Record<string, Character> = {
  0: [arc(50, 50, 30, 40, -90, -450)],
  1: [join(line(35, 28, 58, 10), line(58, 10, 58, 90))],
  2: [join(arc(50, 32, 26, 22, -160, 20), line(74.4, 39.5, 22, 90), line(22, 90, 80, 90))],
  3: [join(arc(48, 30, 24, 20, -150, 90), arc(48, 70, 28, 20, -90, 150))],
  4: [join(line(55, 10, 20, 65), line(20, 65, 82, 65)), line(62, 30, 62, 90)],
  5: [join(line(30, 10, 27, 49), arc(48, 65, 27, 25, -140, 150)), line(30, 10, 75, 10)],
  6: [join(arc(70, 60, 45, 50, -100, -180), arc(50, 67, 25, 23, 180, -180))],
  7: [join(line(20, 10, 80, 10), line(80, 10, 40, 90))],
  8: [join(arc(50, 30, 22, 20, -20, -270), arc(50, 70, 26, 20, -90, 270), arc(50, 30, 22, 20, 90, -20))],
  9: [join(arc(50, 32, 25, 22, 0, -360), line(75, 32, 72, 90))],
};

export function strokesFor(char: string): Stroke[] {
  const raw = UPPER[char] ?? LOWER[char] ?? DIGITS[char];
  if (!raw) throw new Error(`No strokes for ${char}`);
  return raw.map((s) => (Array.isArray(s) ? { dot: false, points: s } : s));
}

// ---------- checking a drawn stroke ----------

const TOLERANCE = 13; // how far from the line is still fine (box units)

function resample(points: Point[], step = STEP): Point[] {
  const [first, ...rest] = points;
  if (!first || !rest.length) return points;
  const out = [first];
  let [px, py] = first;
  for (const [x, y] of rest) {
    let d = Math.hypot(x - px, y - py);
    while (d >= step) {
      px += ((x - px) * step) / d;
      py += ((y - py) * step) / d;
      out.push([px, py]);
      d = Math.hypot(x - px, y - py);
    }
  }
  return out;
}

// Follows the guide in order, so drawing it backwards or skipping parts fails.
// Returns how far along the guide it came and how much of the drawing was on the
// line, or null when it started in the wrong place.
function follow(guide: Point[], pts: Point[]) {
  const [sx, sy] = guide[0]!;
  const [px, py] = pts[0]!;
  if (Math.hypot(px - sx, py - sy) > TOLERANCE * 1.5) return null;

  let reached = 0;
  let onLine = 0;
  for (const [x, y] of pts) {
    let best = Infinity;
    let bestIdx = reached;
    // Look only a little further, so he can't jump ahead.
    const from = Math.max(0, reached - 3);
    guide.slice(from, reached + 13).forEach(([gx, gy], i) => {
      const d = Math.hypot(x - gx, y - gy);
      if (d < best) {
        best = d;
        bestIdx = from + i;
      }
    });
    if (best < TOLERANCE) {
      onLine++;
      reached = Math.max(reached, bestIdx);
    }
  }
  return { reached, covered: reached / (guide.length - 1), accuracy: onLine / pts.length };
}

export function checkStroke(stroke: Stroke, drawn: Point[]): boolean {
  const guide = stroke.points;
  if (stroke.dot) {
    const [gx, gy] = guide[0]!;
    return drawn.some(([x, y]) => Math.hypot(x - gx, y - gy) < TOLERANCE * 1.4);
  }
  const pts = resample(drawn);
  if (pts.length < 3) return false;
  const followed = follow(guide, pts);
  return !!followed && followed.covered > 0.88 && followed.accuracy > 0.75;
}

// Writing several strokes without lifting the pen: the strokes are joined by
// straight "travel" lines that may be drawn or not. Returns how many strokes,
// starting at `from`, the drawing covers (0 if it doesn't match).
export function checkMultiStroke(strokes: Stroke[], from: number, drawn: Point[]): number {
  let last = from;
  while (last + 1 < strokes.length && !strokes[last + 1]!.dot) last++;
  for (let to = last; to > from; to--) {
    if (matchJoined(strokes.slice(from, to + 1), drawn)) return to - from + 1;
  }
  return 0;
}

function matchJoined(parts: Stroke[], drawn: Point[]): boolean {
  const guide: Point[] = [];
  const required: boolean[] = [];
  parts.forEach((s, i) => {
    if (i > 0) {
      const travel = resample([parts[i - 1]!.points.at(-1)!, s.points[0]!]).slice(1, -1);
      travel.forEach((p) => {
        guide.push(p);
        required.push(false);
      });
    }
    s.points.forEach((p) => {
      guide.push(p);
      required.push(true);
    });
  });

  const pts = resample(drawn);
  if (pts.length < 6) return false;
  const followed = follow(guide, pts);
  if (!followed) return false;
  // Every stroke must be drawn (travel lines are optional), in order.
  let need = 0;
  let got = 0;
  guide.forEach((p, i) => {
    if (!required[i]) return;
    need++;
    if (i <= followed.reached && pts.some(([x, y]) => Math.hypot(x - p[0], y - p[1]) < TOLERANCE)) got++;
  });
  return followed.covered > 0.9 && got / need > 0.85 && followed.accuracy > 0.7;
}
