import { onDestroy } from 'svelte';

export function whileShown() {
  let shown = true;
  onDestroy(() => {
    shown = false;
  });
  return {
    get shown() {
      return shown;
    },
    later(ms: number, run: () => void) {
      setTimeout(() => {
        if (shown) run();
      }, ms);
    },
  };
}
