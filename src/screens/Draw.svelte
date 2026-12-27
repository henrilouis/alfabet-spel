<script lang="ts">
  import Draw from '../questions/Draw.svelte';
  import { DRAWINGS, type Drawing } from '../rules/drawings.ts';
  import { DRAWINGS_PER_ROUND } from '../rules/rounds.ts';
  import { progress } from '../rules/store.ts';
  import BackButton from '../ui/BackButton.svelte';
  import Icon from '../ui/Icon.svelte';
  import Sketch from '../ui/Sketch.svelte';

  interface Props {
    onback: () => void;
    onround: () => void;
  }
  const { onback, onround }: Props = $props();

  let drawing = $state.raw<Drawing | null>(null);

  function next() {
    const i = DRAWINGS.findIndex((d) => d === drawing);
    drawing = DRAWINGS[(i + 1) % DRAWINGS.length] ?? null;
  }
</script>

{#if drawing}
  <main class="write-screen">
    <BackButton onclick={() => (drawing = null)} />
    {#key drawing}<Draw {drawing} inRound={false} onnext={next} />{/key}
  </main>
{:else}
  {const drawn = $derived(progress.get())}
  <main class="letters-screen">
    <BackButton onclick={onback} />
    <h2>Tekenen</h2>
    <button class="pill round-start" onclick={onround}>
      <Icon name="play" />Speel een ronde ({DRAWINGS_PER_ROUND} tekeningen)
    </button>
    <div class="letter-grid draw-grid">
      {#each DRAWINGS as d (d.id)}
        <button class="letter-tile draw-tile" aria-label={d.id} onclick={() => (drawing = d)}>
          <Sketch drawing={d} />
          {#if drawn[`teken:${d.id}`]?.goed}<span class="tile-star" aria-hidden="true">⭐</span>{/if}
        </button>
      {/each}
    </div>
  </main>
{/if}
