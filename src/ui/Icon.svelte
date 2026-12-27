<script lang="ts">
  import { ICONS, type IconName } from './icons.ts';

  const { name }: { name: IconName } = $props();
</script>

<span class="icon" aria-hidden="true">
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="3.2"
    stroke-linecap="square"
    stroke-linejoin="miter"
  >
    {@html ICONS[name]}
  </svg>
</span>
