import { allItems } from './items.ts';
import { shuffle } from './random.ts';
import { load, save } from './store.ts';
import type { Item } from './types.ts';

const MAX_LENGTH = 5;
const DECK_KEY = 'alfabet-spel:woorden';

export const spellable = (name: string, max: number) => /^[a-z]+$/i.test(name) && name.length <= max;

const wordPool = (items: Item[]): Item[] => items.filter((i) => spellable(i.name, i.fav ? 8 : MAX_LENGTH));

export function drawWords<T extends { name: string }>(pool: T[], n: number): T[] {
  const names = pool.map((w) => w.name);
  let deck = load<string[]>(DECK_KEY, []).filter((d) => names.includes(d));
  const out: string[] = [];
  while (out.length < n) {
    if (!deck.length) deck = shuffle(names).filter((d) => !out.includes(d));
    const next = deck.shift();
    if (next === undefined) break;
    out.push(next);
  }
  save(DECK_KEY, deck);
  return out.flatMap((name) => pool.find((w) => w.name === name) ?? []);
}

export async function pickWords(n: number): Promise<Item[]> {
  return drawWords(wordPool(await allItems()), n);
}
