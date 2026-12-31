import { shuffle } from './random.ts';

export type Kind = 'letter' | 'count' | 'sum' | 'word' | 'write' | 'draw';
type Mix = Record<Kind, number>;

export const MIX: Mix = { letter: 3, count: 1, sum: 2, word: 2, write: 2, draw: 1 };
export const MIX_NO_NUMBERS: Mix = { letter: 5, count: 0, sum: 0, word: 3, write: 2, draw: 1 };

const canOpenKeyboard = (before: Kind | undefined) => before === 'letter' || before === 'sum';

export function planRound(mix: Mix): Kind[] {
  const kinds = (Object.entries(mix) as [Kind, number][]).flatMap(([kind, n]) => Array.from({ length: n }, () => kind));
  let plan: Kind[];
  do plan = shuffle(kinds);
  while (
    plan[0] !== 'letter' ||
    plan.some((k, i) => k === plan[i - 1] || (k === 'word' && !canOpenKeyboard(plan[i - 1])))
  );
  return plan;
}
