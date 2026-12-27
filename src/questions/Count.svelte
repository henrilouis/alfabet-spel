<script lang="ts">
  // How many are there?
  import { onMount } from 'svelte';
  import { speak } from '../media/speech.ts';
  import { PRAISE } from '../rules/data.ts';
  import { phrases } from '../rules/phrases.ts';
  import { pick } from '../rules/random.ts';
  import type { CountQuestion } from '../rules/rounds.ts';
  import { progress } from '../rules/store.ts';
  import Choices from '../ui/Choices.svelte';
  import { Counter, preloadCount } from '../ui/counter.svelte.ts';
  import Icon from '../ui/Icon.svelte';
  import { whileShown } from '../ui/shown.ts';
  import TenFrame from '../ui/TenFrame.svelte';

  interface Props {
    question: CountQuestion;
    onright: () => void;
    onnext: () => void;
  }
  const { question, onright, onnext }: Props = $props();
  const { target, options, image } = $derived(question);
  const screen = whileShown();
  const counter = new Counter();

  const ask = () => speak(phrases.howMany());
  onMount(() => {
    void ask();
    void preloadCount(target);
  });

  async function right(atOnce: boolean) {
    progress.record(`getal:${target}`, atOnce);
    onright();
    await counter.count(target);
    if (!screen.shown) return;
    await speak(phrases.rightNumber(pick(PRAISE), target));
    screen.later(400, onnext);
  }

  async function wrong(n: number) {
    // Only count along if he didn't already choose again.
    if ((await speak(phrases.wrongNumber(n))) && screen.shown) await counter.count(target);
  }
</script>

<button class="q-prompt" onclick={ask}>Hoeveel?<Icon name="sound" /></button>
<TenFrame {image} cells={Array<string>(target).fill('')} lit={counter.lit} label="{target} dingen" />
<Choices {options} answer={target} onright={right} onwrong={wrong} />
