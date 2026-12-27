// Checking what he writes and draws.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALPHABET } from '../../js/data.js';
import { strokesFor, checkStroke, checkMultiStroke, line } from '../../js/strokes.js';
import { DRAWINGS, StepCheck } from '../../js/drawings.js';

const CHARACTERS = [...ALPHABET.map((l) => l.toUpperCase()), ...ALPHABET, ...'0123456789'];
// A child's hand: the same line, a few units off.
const wobbly = (points) => points.map(([x, y], i) => [x + Math.sin(i / 3) * 4, y + Math.cos(i / 4) * 4]);

test('tracing any letter or digit neatly or a bit wobbly is right', () => {
  for (const char of CHARACTERS) {
    strokesFor(char).forEach((stroke, i) => {
      assert.ok(checkStroke(stroke, stroke.points), `${char}, stroke ${i + 1}`);
      assert.ok(checkStroke(stroke, wobbly(stroke.points)), `${char}, stroke ${i + 1}, wobbly`);
    });
  }
});

test('writing a stroke the wrong way round, halfway or somewhere else is wrong', () => {
  const [down] = strokesFor('L');
  assert.ok(!checkStroke(down, [...down.points].reverse()));
  assert.ok(!checkStroke(down, down.points.slice(0, down.points.length / 2)));
  assert.ok(!checkStroke(down, down.points.map(([x, y]) => [x + 30, y])));
  assert.ok(!checkStroke(down, [down.points[0]]), 'only a tap');
});

test('the dot on the i is a tap in the right place', () => {
  const dot = strokesFor('i')[1];
  assert.ok(checkStroke(dot, [[51, 25]]));
  assert.ok(!checkStroke(dot, [[50, 80]]));
});

test('several strokes in one go count, but only in the right order', () => {
  const strokes = strokesFor('T');
  const [across, down] = strokes.map((s) => s.points);
  const travel = line(...across.at(-1), ...down[0]);
  assert.equal(checkMultiStroke(strokes, 0, [...across, ...travel, ...down]), 2);
  assert.equal(checkMultiStroke(strokes, 0, [...down, ...across]), 0);
});

test('every drawing can be traced, in any direction', () => {
  for (const drawing of DRAWINGS) {
    for (const reverse of [false, true]) {
      drawing.steps.forEach((step, i) => {
        const check = new StepCheck(step);
        for (const part of step.parts) if (!check.done) check.add(reverse ? [...part.points].reverse() : part.points);
        assert.ok(check.done, `${drawing.id}, step ${i + 1}${reverse ? ', backwards' : ''}`);
      });
    }
  }
});

test('a scribble next to the drawing does not count', () => {
  const check = new StepCheck(DRAWINGS.find((d) => d.id === 'zon').steps[0]);
  assert.equal(check.add(line(2, 2, 20, 2)), null);
  assert.ok(!check.done);
});
