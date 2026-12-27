<script lang="ts" module>
  import type { CharacterSet } from '../rules/types.ts';

  // The tab he was on, kept while he does something else.
  let chosen = $state<CharacterSet | null>(null);
</script>

<script lang="ts">
  import Write from '../questions/Write.svelte';
  import { CHARACTERS } from '../rules/letters.ts';
  import { CHARACTERS_PER_ROUND } from '../rules/rounds.ts';
  import { progress, settings } from '../rules/store.ts';
  import BackButton from '../ui/BackButton.svelte';
  import Icon from '../ui/Icon.svelte';

  interface Props {
    onback: () => void;
    onround: (set: CharacterSet) => void;
  }
  const { onback, onround }: Props = $props();

  const SETS: CharacterSet[] = ['ABC', 'abc', '123'];
  const nameLetters = settings.get().childName.toLowerCase();
  const set = $derived(chosen ?? (settings.get().uppercase ? 'ABC' : 'abc'));
  const isOwn = (c: string) => nameLetters.includes(c.toLowerCase());

  let writing = $state<string | null>(null);

  function next() {
    const characters = CHARACTERS[set];
    writing = characters[(characters.indexOf(writing ?? '') + 1) % characters.length] ?? null;
  }
</script>

{#if writing}
  <main class="write-screen">
    <BackButton onclick={() => (writing = null)} />
    {#key writing}<Write char={writing} inRound={false} onnext={next} />{/key}
  </main>
{:else}
  {const written = $derived(progress.get())}
  <main class="letters-screen">
    <BackButton onclick={onback} />
    <h2>Schrijven</h2>
    <div class="tabs">
      {#each SETS as s (s)}
        <button class={['tab', { on: s === set }]} onclick={() => (chosen = s)}>{s}</button>
      {/each}
    </div>
    <button class="pill round-start" onclick={() => onround(set)}>
      <Icon name="play" />Speel een ronde ({CHARACTERS_PER_ROUND} {set === '123' ? 'cijfers' : 'letters'})
    </button>
    <div class="letter-grid">
      {#each CHARACTERS[set] as c (c)}
        <button class={['letter-tile', { own: isOwn(c) }]} onclick={() => (writing = c)}>
          {c}{#if written[`schrijf:${c}`]?.goed}<span class="tile-star" aria-hidden="true">⭐</span>{/if}
        </button>
      {/each}
    </div>
  </main>
{/if}
