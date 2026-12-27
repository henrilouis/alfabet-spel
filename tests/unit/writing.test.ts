// Checking what he writes and draws.
import { describe, expect, test } from 'vitest';
import { DRAWINGS, StepCheck, type DrawStep } from '../../src/rules/drawings.ts';
import { CHARACTERS } from '../../src/rules/letters.ts';
import { checkMultiStroke, checkStroke, line, strokesFor } from '../../src/rules/strokes.ts';
import type { Point } from '../../src/rules/types.ts';

// A child's hand: the same line, a few units off.
const wobbly = (points: Point[]) =>
  points.map(([x, y], i): Point => [x + Math.sin(i / 3) * 4, y + Math.cos(i / 4) * 4]);

describe.each(Object.values(CHARACTERS).flat())('writing %s', (char) => {
  test('neatly or a bit wobbly is right', () => {
    const strokes = strokesFor(char);
    expect(strokes.filter((s) => !checkStroke(s, s.points))).toEqual([]);
    expect(strokes.filter((s) => !checkStroke(s, wobbly(s.points)))).toEqual([]);
  });
});

describe('a stroke of the L', () => {
  const stroke = strokesFor('L')[0]!;
  const { points } = stroke;

  test.each([
    ['the wrong way round', points.toReversed()],
    ['only halfway', points.slice(0, points.length / 2)],
    ['next to it', points.map(([x, y]): Point => [x + 30, y])],
    ['only a tap', points.slice(0, 1)],
    ['nothing', []],
  ])('%s is wrong', (_, drawn) => {
    expect(checkStroke(stroke, drawn)).toBe(false);
  });
});

test('the dot on the i is a tap in the right place', () => {
  const dot = strokesFor('i')[1]!;
  expect(checkStroke(dot, [[51, 25]])).toBe(true);
  expect(checkStroke(dot, [[50, 80]])).toBe(false);
});

test('several strokes in one go count, but only in the right order', () => {
  const strokes = strokesFor('T');
  const [across = [], down = []] = strokes.map((s) => s.points);
  const travel = line(...across.at(-1)!, ...down[0]!);
  expect(checkMultiStroke(strokes, 0, [...across, ...travel, ...down])).toBe(2);
  expect(checkMultiStroke(strokes, 0, [...down, ...across])).toBe(0);
});

const canTrace = (step: DrawStep, how: (points: Point[]) => Point[]) => {
  const check = new StepCheck(step);
  for (const part of step.parts) check.add(how(part.points));
  return check.done;
};

describe.each(DRAWINGS)('drawing $name', ({ steps }) => {
  test('works in both directions', () => {
    expect(steps.filter((s) => !canTrace(s, (p) => p))).toEqual([]);
    expect(steps.filter((s) => !canTrace(s, (p) => p.toReversed()))).toEqual([]);
  });
});

test('a scribble next to the drawing does not count', () => {
  const check = new StepCheck(DRAWINGS[0]!.steps[0]!);
  expect(check.add(line(2, 2, 20, 2))).toBeNull();
  expect(check.done).toBe(false);
});
