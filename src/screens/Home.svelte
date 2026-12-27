<script lang="ts">
  import { progress, settings } from '../rules/store.ts';
  import Icon from '../ui/Icon.svelte';
  import ParentGate from '../ui/ParentGate.svelte';

  interface Props {
    onplay: () => void;
    onletters: () => void;
    onwrite: () => void;
    ondraw: () => void;
    onwords: () => void;
    onsums: () => void;
    onparents: () => void;
  }
  const { onplay, onletters, onwrite, ondraw, onwords, onsums, onparents }: Props = $props();
  const { childName } = settings.get();
  const stars = progress.stars();
</script>

<main class="home">
  <h1 class="title">
    {#each 'ALFABET' as letter, i (i)}<span style:--i={i}>{letter}</span>{/each}
  </h1>
  {#if childName}<p class="hello">Hoi {childName}!</p>{/if}
  <div class="home-buttons">
    <button class="big play" onclick={onplay}><Icon name="play" /><span>Spelen</span></button>
    <button class="big letters" onclick={onletters}>
      <span class="glyph" aria-hidden="true">Aa</span><span>Letters</span>
    </button>
    <button class="big write" onclick={onwrite}><Icon name="pencil" /><span>Schrijven</span></button>
    <button class="big draw" onclick={ondraw}><Icon name="brush" /><span>Tekenen</span></button>
    <button class="big words" onclick={onwords}><Icon name="keyboard" /><span>Woorden</span></button>
    <button class="big math" onclick={onsums}><Icon name="math" /><span>Rekenen</span></button>
  </div>
  <p class="stars" aria-label="{stars} sterren">⭐ {stars}</p>
  <ParentGate onopen={onparents} />
</main>
