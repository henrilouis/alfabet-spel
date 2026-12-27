// Which sums he gets. The screen for them is in math.js.
import { weightedPick } from './random.ts';
import { settings, progress } from './store.ts';
import type { Sum } from './types.ts';

export function allSums(withMinus: boolean): Sum[] {
  const sums: Sum[] = [];
  for (let a = 1; a <= 9; a++) {
    for (let b = 1; a + b <= 10; b++) sums.push({ a, b, op: '+', answer: a + b });
  }
  if (withMinus) {
    for (let a = 2; a <= 10; a++) {
      for (let b = 1; b < a; b++) sums.push({ a, b, op: '-', answer: a - b });
    }
  }
  return sums;
}

function difficulty(sum: Sum): number {
  const e = progress.get()[`som:${sum.a}${sum.op}${sum.b}`];
  const base = e ? Math.max(0.4, 1 + e.fout * 1.5 - e.goed * 0.3) : 1.2;
  // 7, 8 and 9 are the tricky numbers: answers with them come up more often.
  return base * ([7, 8, 9].includes(sum.answer) ? 2 : 1);
}

// Minus used to be off by default; turn it on once for everyone (Harry's choice).
function migrateMinus() {
  if (localStorage.getItem('alfabet-spel:min-aan')) return;
  settings.set({ minus: true });
  localStorage.setItem('alfabet-spel:min-aan', '1');
}

// Pick n different sums, the ones he finds hard more often.
export function drawSums(n: number): Sum[] {
  migrateMinus();
  const pool = allSums(settings.get().minus);
  const sums: Sum[] = [];
  while (sums.length < n) {
    const s = weightedPick(
      pool.filter((x) => !sums.includes(x)),
      difficulty,
    );
    sums.push(s);
  }
  return sums;
}
