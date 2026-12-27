// The shapes of the things the app is about.

export type Point = [x: number, y: number];

// Something with a name and a picture, to match letters with or to spell.
export interface Item {
  name: string;
  letter: string | null;
  image?: string | null | undefined;
  emoji?: string | null | undefined;
  audio?: string | undefined; // a parent's recording of the name, as a data URL
  fav?: boolean;
}

// An item a parent added.
export interface Favourite extends Item {
  id: number;
}

// Spoken text: a sentence, or the name of an item (which may have a recording).
export type Part = string | { name: Item };

export interface Sum {
  a: number;
  b: number;
  op: '+' | '-';
  answer: number;
}

export type CharacterSet = 'ABC' | 'abc' | '123';
