<script lang="ts">
  // One letter, big, with the things that start with it.
  import { onMount } from 'svelte';
  import { speak } from '../media/speech.ts';
  import { allItems } from '../rules/items.ts';
  import { phrases } from '../rules/phrases.ts';
  import type { Item } from '../rules/types.ts';
  import Icon from './Icon.svelte';
  import Name from './Name.svelte';
  import Picture from './Picture.svelte';

  const { letter, onclose }: { letter: string; onclose: () => void } = $props();

  let items = $state.raw<Item[]>([]); // his favourites first, so his own things show up
  let idx = $state(0);
  const item = $derived(items[idx % items.length]);

  const say = () => speak(phrases.letterIntro(letter, item));

  onMount(async () => {
    items = (await allItems()).filter((i) => i.letter === letter);
    void say();
  });

  function another() {
    idx++;
    void say();
  }
</script>

<div class="overlay" role="presentation" onclick={(e) => e.target === e.currentTarget && onclose()}>
  <div class="detail">
    <button class="close" aria-label="Sluiten" onclick={onclose}><Icon name="close" /></button>
    <button class="detail-letter" onclick={say}>
      <span>{letter.toUpperCase()}</span><span class="lower">{letter}</span>
    </button>
    <div class="detail-picture">
      {#if item}<Picture {item} />{/if}
    </div>
    <p class="detail-word">
      {#if item}<Name name={item.name} />{/if}
    </p>
    {#if items.length > 1}
      <button class="next-word" onclick={another}>Nog een<Icon name="next" /></button>
    {/if}
  </div>
</div>
