// Everything with a name and a picture: the starter words and his favourites.
import { STARTER_WORDS, firstLetter } from './data.ts';
import { favourites } from './store.ts';
import type { Item } from './types.ts';

export async function allItems(): Promise<Item[]> {
  const favs = (await favourites.all()).map((f) => ({ ...f, fav: true }));
  const starters = STARTER_WORDS.map((w) => ({ name: w.word, letter: firstLetter(w.word), image: w.image }));
  return [...favs, ...starters];
}
