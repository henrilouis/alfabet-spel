import { countTo, preload } from '../media/speech.ts';
import { phrases } from '../rules/phrases.ts';

const words = (n: number) => Array.from({ length: n }, (_, i) => phrases.count(i + 1));

// Fetch the numbers while he is still thinking, so counting doesn't wait on the network.
export const preloadCount = (n: number) => preload(words(n));

// Counts out loud. `lit` goes up as each number sounds.
export class Counter {
  lit = $state(0);
  private turn = 0;

  async count(n: number) {
    const turn = ++this.turn;
    this.lit = 0;
    const finished = await countTo(words(n), (i) => {
      this.lit = i + 1;
    });
    if (finished)
      await new Promise((resolve) => {
        setTimeout(resolve, 800);
      });
    if (turn === this.turn) this.lit = 0;
  }
}
