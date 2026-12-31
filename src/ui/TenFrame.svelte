<script lang="ts">
  interface Props {
    image: string;
    cells: string[];
    lit: number;
    class?: string;
    label?: string;
  }
  const { image, cells, lit, class: cls = '', label }: Props = $props();
</script>

<div class={['ten-frame', cls]} role={label ? 'img' : undefined} aria-label={label}>
  {#each { length: 10 }, i}
    <div class={['cell', cells[i], { counted: i < lit }]}>
      {#if i < cells.length}<img class="count-item" src={image} alt="" />{/if}
    </div>
  {/each}
</div>
