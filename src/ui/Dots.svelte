<script lang="ts">
  // Progress squares at the top of a round; n is the current question, from 1.
  const { n, total }: { n: number; total: number } = $props();
</script>

<div class="dots" role="img" aria-label="{n} van {total}">
  {#each { length: total }, i}
    <span class={{ done: i < n - 1, now: i === n - 1 }}></span>
  {/each}
</div>
