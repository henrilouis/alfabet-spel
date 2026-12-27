<script lang="ts">
  import type { Item } from '../rules/types.ts';

  const { item, class: cls = 'picture' }: { item: Pick<Item, 'image' | 'emoji'>; class?: string } = $props();
</script>

{#if item.image}
  <img class={cls} src={item.image} alt="" />
{:else}
  <span class="{cls} emoji" aria-hidden="true">{item.emoji}</span>
{/if}
