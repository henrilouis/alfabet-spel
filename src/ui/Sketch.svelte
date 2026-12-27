<script lang="ts">
  // The finished drawing, for the tiles and the example.
  import type { Drawing } from '../rules/drawings.ts';

  const { drawing }: { drawing: Drawing } = $props();

  const INK = '#111111';
  const parts = $derived(drawing.steps.flatMap((s) => s.parts));
</script>

<span class="sketch">
  <svg
    class="sketch"
    viewBox="0 0 100 100"
    aria-hidden="true"
    stroke={INK}
    stroke-width="3.2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    {#each parts as part, i (i)}
      {#if part.dot}
        <circle
          cx={part.points[0]?.[0]}
          cy={part.points[0]?.[1]}
          r={part.size}
          fill={part.fill}
          stroke-width={part.fill === INK ? undefined : 2}
        />
      {:else}
        <polyline
          points={part.points.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}
          fill={part.fill ?? 'none'}
        />
      {/if}
    {/each}
  </svg>
</span>
