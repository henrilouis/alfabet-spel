<script lang="ts">
  // The two stars for tracing something and then doing it without help.
  const { count }: { count: number } = $props();
</script>

<div class="write-stars">
  {#each [1, 2] as n (n)}
    <span class={{ on: n <= count }}>⭐</span>
  {/each}
</div>
