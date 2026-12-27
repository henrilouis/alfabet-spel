<script lang="ts">
  import { ALPHABET } from '../rules/data.ts';
  import { showLetter } from '../rules/letters.ts';
  import { settings } from '../rules/store.ts';
  import BackButton from '../ui/BackButton.svelte';
  import LetterDetail from '../ui/LetterDetail.svelte';

  const { onback }: { onback: () => void } = $props();
  const nameLetters = settings.get().childName.toLowerCase();
  let chosen = $state<string | null>(null);
</script>

<main class="letters-screen">
  <BackButton onclick={onback} />
  <h2>Letters</h2>
  <div class="letter-grid">
    {#each ALPHABET as letter (letter)}
      <button class={['letter-tile', { own: nameLetters.includes(letter) }]} onclick={() => (chosen = letter)}>
        {showLetter(letter)}
      </button>
    {/each}
  </div>
  {#if chosen}<LetterDetail letter={chosen} onclose={() => (chosen = null)} />{/if}
</main>
