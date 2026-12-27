<script lang="ts">
  // Hold for 2 seconds, so a child doesn't wander into the settings.
  const { onopen }: { onopen: () => void } = $props();
  let holding = $state(false);

  $effect(() => {
    if (!holding) return undefined;
    const timer = setTimeout(onopen, 2000);
    return () => clearTimeout(timer);
  });

  function start(e: PointerEvent) {
    e.preventDefault();
    holding = true;
  }
  const stop = () => {
    holding = false;
  };
</script>

<button
  class={['parent-gate', { holding }]}
  onpointerdown={start}
  onpointerup={stop}
  onpointerleave={stop}
  onpointercancel={stop}
  oncontextmenu={(e) => e.preventDefault()}
>
  Ouders (ingedrukt houden)
</button>
