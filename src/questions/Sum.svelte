<script lang="ts">
  // A sum up to 10. The pictures are hidden at first so he works it out in his
  // head; they are the hint, shown only after a wrong answer.
  import { onMount } from 'svelte';
  import { speak } from '../media/speech.ts';
  import { PRAISE } from '../rules/data.ts';
  import { phrases } from '../rules/phrases.ts';
  import { pick } from '../rules/random.ts';
  import type { SumQuestion } from '../rules/rounds.ts';
  import { progress } from '../rules/store.ts';
  import Choices from '../ui/Choices.svelte';
  import { Counter, preloadCount } from '../ui/counter.svelte.ts';
  import { whileShown } from '../ui/shown.ts';
  import TenFrame from '../ui/TenFrame.svelte';

  interface Props {
    question: SumQuestion;
    onright: () => void;
    onnext: () => void;
  }
  const { question, onright, onnext }: Props = $props();
  const { sum, options, image } = $derived(question);
  const { a, b, op, answer } = $derived(sum);
  const screen = whileShown();
  const counter = new Counter();
  let done = $state(false);
  let hint = $state(false);

  // Plus: a in one colour, then b in another. Minus: a things, b crossed out.
  // Either way the first ones make up the answer, for counting along.
  const cells = $derived(
    op === '+'
      ? Array.from({ length: a + b }, (_, i) => (i < a ? 'group-a' : 'group-b'))
      : Array.from({ length: a }, (_, i) => (i < answer ? 'group-a' : 'group-a taken')),
  );

  const ask = () => speak(phrases.sumAsk(sum));
  onMount(() => {
    void ask();
    void preloadCount(answer);
  });

  async function right(atOnce: boolean) {
    done = true;
    progress.record(`som:${a}${op}${b}`, atOnce);
    onright();
    await speak(phrases.sumRight(pick(PRAISE), sum));
    screen.later(500, onnext);
  }

  async function wrong(n: number) {
    hint = true;
    // Only count along if he didn't already choose again.
    if ((await speak(phrases.wrongNumber(n))) && screen.shown) await counter.count(answer);
  }
</script>

<button class="sum-line" onclick={ask}>
  <span class="sum-num a">{a}</span><span class="sum-op">{op === '+' ? '+' : '−'}</span><span class="sum-num b">
    {b}
  </span><span class="sum-op">=</span><span class={['sum-answer', { filled: done }]}>{done ? answer : '?'}</span>
</button>
<TenFrame {image} {cells} lit={counter.lit} class={hint ? 'sum-frame' : 'sum-frame hidden'} />
<Choices {options} {answer} onright={right} onwrong={wrong} />
