<script lang="ts">
  // Spelling a whole word: see a picture, hear the word, type it letter by letter.
  import { onMount } from 'svelte';
  import { speak } from '../media/speech.ts';
  import { PRAISE } from '../rules/data.ts';
  import { showLetter } from '../rules/letters.ts';
  import { phrases } from '../rules/phrases.ts';
  import { pick } from '../rules/random.ts';
  import type { WordQuestion } from '../rules/rounds.ts';
  import { progress } from '../rules/store.ts';
  import Icon from '../ui/Icon.svelte';
  import Picture from '../ui/Picture.svelte';
  import { whileShown } from '../ui/shown.ts';
  import { listenToTyping, openKeyboard, reopenKeyboard } from '../ui/typing.ts';

  interface Props {
    question: WordQuestion;
    onright: () => void;
    onnext: () => void;
  }
  const { question, onright, onnext }: Props = $props();
  const { item } = $derived(question);
  const word = $derived(item.name.toLowerCase());
  const screen = whileShown();

  let pos = $state(0);
  let misses = $state(0); // at this letter
  let shaking = $state(false);

  const ask = () => speak(phrases.spellPrompt(item));
  onMount(() => {
    void ask();
    // Usually it already has focus, from the tap before this or the previous word.
    openKeyboard();
    return listenToTyping(press);
  });

  function press(letter: string) {
    if (pos === word.length) return;
    if (letter === word[pos]) {
      pos++;
      misses = 0;
      shaking = false;
      if (pos === word.length) void done();
      else void speak([`${letter.toUpperCase()}.`]);
      return;
    }
    const miss = ++misses;
    shaking = true;
    screen.later(600, () => {
      if (misses === miss) shaking = false;
    });
    void speak(phrases.wrongLetter(letter, ''));
  }

  async function done() {
    progress.record(`woord:${word}`, true);
    onright();
    await speak(phrases.spellDone(pick(PRAISE), item));
    screen.later(600, onnext);
  }
</script>

<button class="q-picture small" aria-label="Nog een keer horen" onclick={ask}><Picture {item} /></button>
<button class="slots" aria-label="Typen" onclick={openKeyboard}>
  {#each word as letter, i (i)}
    <!-- After two misses, show which letter comes next. -->
    {const ghost = $derived(i === pos && misses >= 2)}
    <!-- A new element for each miss, so that it shakes again. -->
    {#key i === pos && misses}
      <span class={['slot', { now: i === pos, filled: i < pos, ghost, wrong: i === pos && shaking }]}>
        {i < pos || ghost ? showLetter(letter) : ''}
      </span>
    {/key}
  {/each}
</button>
<button class="pill type-button" onclick={reopenKeyboard}><Icon name="keyboard" />Tik hier om te typen</button>
