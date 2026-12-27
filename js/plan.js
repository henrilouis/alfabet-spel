// The rules for a mixed round of Spelen: which kinds of questions, in which order.
import { shuffle } from './random.js';

// What a round is made of. Without numbers (a parent setting) there are more
// letters and words instead.
export const MIX = { letter: 3, count: 1, sum: 2, word: 2, write: 2, draw: 1 };
export const MIX_NO_NUMBERS = { letter: 5, word: 3, write: 2, draw: 1 };

// Starts with a letter as a warm-up, and never the same kind twice in a row.
// A word only comes after a letter or a sum: the tap on the right answer there
// opens the keyboard (see openKeyboard). Writing and drawing have no tap, and after counting
// the keyboard would cover the things being counted aloud.
export function planRound(mix) {
  const kinds = Object.entries(mix).flatMap(([kind, n]) => Array(n).fill(kind));
  let plan;
  do plan = shuffle(kinds);
  while (plan[0] !== 'letter' || plan.some((k, i) => k === plan[i - 1]
    || (k === 'word' && !['letter', 'sum'].includes(plan[i - 1]))));
  return plan;
}
