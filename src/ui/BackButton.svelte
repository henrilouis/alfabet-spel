<script lang="ts">
  import Icon from './Icon.svelte';

  const { onclick }: { onclick: () => void } = $props();
</script>

<button class="back" aria-label="Terug" {onclick}><Icon name="back" /></button>
