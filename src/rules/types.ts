export type Point = [x: number, y: number];

export interface Item {
  name: string;
  letter: string | null;
  image?: string | null | undefined;
  emoji?: string | null | undefined;
  audio?: string | undefined;
  fav?: boolean;
}

export interface Favourite extends Item {
  id: number;
}

export type Part = string | { name: Item };

export interface Sum {
  a: number;
  b: number;
  op: '+' | '-';
  answer: number;
}

export type CharacterSet = 'ABC' | 'abc' | '123';
