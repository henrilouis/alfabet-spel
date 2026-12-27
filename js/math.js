// Simple sums up to 10, shown with pictures in rows of five (a ten-frame)
// so he can count them. Plus by default; minus when a parent turns it on.
import { COUNT_PICTURES, PRAISE } from './data.js';
import { phrases } from './phrases.js';
import { speak } from './speech.js';
import { pick, shuffle } from './random.js';
import { drawSums } from './sums.js';
import { progress } from './store.js';
import {
  el, screen, backButton, picture, roundDots, rewardScreen, startBuild, buildPanel, correct, countAlong,
  preloadCount,
} from './ui.js';

const ROUND_SIZE = 5;

export function startMathRound(goHome) {
  const sums = drawSums(ROUND_SIZE);
  startBuild(sums.length);
  let i = 0;
  const next = () => {
    if (i >= sums.length) return rewardScreen(() => startMathRound(goHome), goHome);
    sumQuestion(sums[i], i + 1, sums.length, next, goHome);
    i++;
  };
  next();
}

export function sumQuestion(sum, n, total, next, goHome, { onRight = undefined } = {}) {
  const { a, b, op, answer } = sum;
  const thing = { image: pick(COUNT_PICTURES) };
  let left = false;
  const leave = (to) => () => { if (!left) { left = true; to(); } };

  // Plus: a in one colour, then b in another. Minus: a things, b crossed out.
  // Hidden at first so he works it out in his head; the pictures are the hint,
  // shown only after a wrong answer.
  const frame = el('div', { class: 'ten-frame sum-frame hidden' });
  const cells = [];
  for (let i = 0; i < 10; i++) {
    const cell = el('div', { class: 'cell' });
    if (op === '+' && i < a + b) {
      cell.classList.add(i < a ? 'group-a' : 'group-b');
      cell.append(picture(thing, 'count-item'));
    } else if (op === '-' && i < a) {
      cell.classList.add('group-a');
      cell.append(picture(thing, 'count-item'));
      if (i >= a - b) cell.classList.add('taken');
    }
    cells.push(cell);
    frame.append(cell);
  }
  // The things that make up the answer, for counting along.
  const answerCells = op === '+' ? cells.slice(0, a + b) : cells.slice(0, a - b);
  preloadCount(answer);

  const opSign = op === '+' ? '+' : '−';
  const answerBox = el('span', { class: 'sum-answer' }, '?');
  const sumLine = el('button', { class: 'sum-line', onclick: () => speak(phrases.sumAsk(sum)) },
    el('span', { class: 'sum-num a' }, String(a)), el('span', { class: 'sum-op' }, opSign),
    el('span', { class: 'sum-num b' }, String(b)), el('span', { class: 'sum-op' }, '='), answerBox);

  const near = [answer - 1, answer + 1, answer - 2, answer + 2].filter((x) => x >= 0 && x <= 10);
  const options = shuffle([answer, ...shuffle(near).slice(0, 2)]);
  let wrongTries = 0;
  const buttons = options.map((x) => el('button', {
    class: 'choice number',
    onclick: async (e) => {
      const btn = e.currentTarget;
      if (x === answer) {
        onRight?.();
        progress.record(`som:${a}${op}${b}`, wrongTries === 0);
        buttons.forEach((bt) => { bt.disabled = true; });
        btn.classList.add('right');
        answerBox.textContent = String(answer);
        answerBox.classList.add('filled');
        correct();
        await speak(phrases.sumRight(pick(PRAISE), sum));
        setTimeout(leave(next), 500);
      } else {
        wrongTries++;
        btn.classList.add('wrong');
        btn.disabled = true;
        frame.classList.remove('hidden');
        await speak(phrases.wrongNumber(x));
        await countAlong(answerCells);
      }
    },
  }, String(x)));

  screen(el('main', { class: 'question number-question' },
    backButton(leave(goHome)),
    roundDots(n, total),
    buildPanel(),
    sumLine,
    frame,
    el('div', { class: 'choices' }, buttons),
  ));
  speak(phrases.sumAsk(sum));
}
