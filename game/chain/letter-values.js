// Letter values, shown under every typed letter: rare letters are stronger planks.
// The same table scores words and prices the risk of reaching for a rare letter.
export const LETTER_VALUES = {
  a: 1, e: 1, i: 1, o: 1, n: 1, r: 1, t: 1, l: 1, s: 1, u: 1,
  d: 2, g: 2,
  b: 3, c: 3, m: 3, p: 3,
  f: 4, h: 4, v: 4, w: 4, y: 4,
  k: 5,
  j: 8, x: 8,
  q: 10, z: 10,
};

export function letterValue(letter) {
  return LETTER_VALUES[letter] ?? 1;
}

/** Length bonus: longer words build longer, stronger links. */
export function lengthBonus(length) {
  if (length <= 3) return 0;
  if (length === 4) return 2;
  if (length === 5) return 4;
  if (length === 6) return 6;
  return 8;
}

/** The score of one word: letter values + length bonus. */
export function wordScore(word) {
  let total = lengthBonus(word.length);
  for (const letter of word) total += letterValue(letter);
  return total;
}
