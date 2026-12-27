<script lang="ts">
  // Which letter does it start with?
  import { onMount } from 'svelte';
  import { speak } from '../media/speech.ts';
  import { PRAISE, RETRY } from '../rules/data.ts';
  import { letterAgainSoon, showLetter } from '../rules/letters.ts';
  import { phrases } from '../rules/phrases.ts';
  import { pick } from '../rules/random.ts';
  import type { LetterQuestion } from '../rules/rounds.ts';
  import { progress } from '../rules/store.ts';
  import Choices from '../ui/Choices.svelte';
  import Name from '../ui/Name.svelte';
  import Picture from '../ui/Picture.svelte';
  import { whileShown } from '../ui/shown.ts';

  interface Props {
    question: LetterQuestion;
    onright: () => void;
    onnext: () => void;
  }
  const { question, onright, onnext }: Props = $props();
  const { item, letter, options } = $derived(question);
  const screen = whileShown();
  let done = $state(false);

  const ask = () => speak(phrases.whereStarts(item));
  onMount(() => void ask());

  async function right(atOnce: boolean) {
    done = true;
    progress.record(`letter:${letter}`, atOnce);
    onright();
    await speak(phrases.correct(pick(PRAISE), item));
    screen.later(400, onnext);
  }

  function wrong(option: string, times: number) {
    if (times === 1) letterAgainSoon(letter);
    void speak(phrases.wrongLetter(option, pick(RETRY)));
  }
</script>

<button class="q-picture" aria-label="Nog een keer horen" onclick={ask}><Picture {item} /></button>
<p class={['q-name', { hidden: !done }]}><Name name={item.name} /></p>
<Choices {options} answer={letter} label={showLetter} onright={right} onwrong={wrong} />
