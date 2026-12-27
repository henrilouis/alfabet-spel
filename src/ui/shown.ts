import { onDestroy } from 'svelte';

// For things that happen later, while a component may be gone by then: he can
// leave a screen at any moment.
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
