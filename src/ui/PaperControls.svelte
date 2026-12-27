<script lang="ts">
  // The buttons under the paper in Schrijven and Tekenen.
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';

  interface Props {
    onrestart: () => void;
    onask: () => void;
    children: Snippet; // the button to go on, once he can
  }
  const { onrestart, onask, children }: Props = $props();
</script>

<div class="write-controls">
  <button class="pill" onclick={onrestart}><Icon name="replay" />Opnieuw</button>
  <button class="pill" aria-label="Luisteren" onclick={onask}><Icon name="sound" /></button>
  {@render children()}
</div>
