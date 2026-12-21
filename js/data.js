// Letter names as a Dutch voice should say them.
export const LETTER_NAMES = {
  a: 'aa', b: 'bee', c: 'cee', d: 'dee', e: 'ee', f: 'ef', g: 'gee', h: 'haa',
  i: 'ie', j: 'jee', k: 'kaa', l: 'el', m: 'em', n: 'en', o: 'oo', p: 'pee',
  q: 'kuu', r: 'er', s: 'es', t: 'tee', u: 'uu', v: 'vee', w: 'wee', x: 'iks',
  y: 'ei', z: 'zet',
};

export const ALPHABET = Object.keys(LETTER_NAMES);

// Starter pictures so every common letter has something to match.
// Favourites added by a parent are mixed in with these.
export const STARTER_WORDS = [
  { word: 'aap', emoji: '🐒' },
  { word: 'appel', emoji: '🍎' },
  { word: 'banaan', emoji: '🍌' },
  { word: 'bal', emoji: '⚽' },
  { word: 'citroen', emoji: '🍋' },
  { word: 'dolfijn', emoji: '🐬' },
  { word: 'draak', emoji: '🐉' },
  { word: 'eend', emoji: '🦆' },
  { word: 'ezel', emoji: '🫏' },
  { word: 'fiets', emoji: '🚲' },
  { word: 'giraf', emoji: '🦒' },
  { word: 'hond', emoji: '🐶' },
  { word: 'huis', emoji: '🏠' },
  { word: 'inktvis', emoji: '🐙' },
  { word: 'jas', emoji: '🧥' },
  { word: 'kat', emoji: '🐱' },
  { word: 'koe', emoji: '🐮' },
  { word: 'leeuw', emoji: '🦁' },
  { word: 'maan', emoji: '🌙' },
  { word: 'muis', emoji: '🐭' },
  { word: 'neus', emoji: '👃' },
  { word: 'olifant', emoji: '🐘' },
  { word: 'pinguïn', emoji: '🐧' },
  { word: 'paard', emoji: '🐴' },
  { word: 'raket', emoji: '🚀' },
  { word: 'regenboog', emoji: '🌈' },
  { word: 'slak', emoji: '🐌' },
  { word: 'ster', emoji: '⭐' },
  { word: 'tijger', emoji: '🐯' },
  { word: 'trein', emoji: '🚂' },
  { word: 'uil', emoji: '🦉' },
  { word: 'vis', emoji: '🐟' },
  { word: 'vlinder', emoji: '🦋' },
  { word: 'walvis', emoji: '🐳' },
  { word: 'zebra', emoji: '🦓' },
  { word: 'zon', emoji: '☀️' },
];

// Things to count in number rounds.
export const COUNT_EMOJI = ['🍎', '⭐', '🐟', '🚗', '🦆', '🎈', '🍓', '🐞', '🧱', '🥷'];

export const NUMBER_WORDS = [
  'nul', 'een', 'twee', 'drie', 'vier', 'vijf', 'zes', 'zeven', 'acht', 'negen', 'tien',
];

export const PRAISE = ['Goed zo!', 'Super!', 'Knap hoor!', 'Ja, goed!', 'Top!', 'Wauw!'];
export const RETRY = ['Probeer het nog eens.', 'Bijna! Nog een keer.', 'Kijk nog eens goed.'];

// First letter of a name, the way it is used in the game.
export function firstLetter(name) {
  const c = name.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').charAt(0).toLowerCase();
  return ALPHABET.includes(c) ? c : null;
}
