// The order of the alphabet: E = 5, 5 = E, and the anchors that make it quick (EJOTY = 5, 10, 15, 20, 25).
export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export const ANCHORS = ['E', 'J', 'O', 'T', 'Y'] as const;
export const isAnchor = (letter: string): boolean => (ANCHORS as readonly string[]).includes(letter);

export const numOf = (letter: string): number => letter.charCodeAt(0) - 64;
export const letterOf = (n: number): string => String.fromCharCode(64 + n);

/** The closest anchor and the steps from it: Q → O, +2. From C on every letter is at most 2 steps away. */
export function nearestAnchor(letter: string): { anchor: string; diff: number } {
  const n = numOf(letter);
  const anchor = ANCHORS.reduce((a, b) => (Math.abs(numOf(b) - n) < Math.abs(numOf(a) - n) ? b : a));
  return { anchor, diff: n - numOf(anchor) };
}

/** How to get there: "Q = O(15) + 2 = 17". A and B are quicker from the start of the alphabet than from E. */
export function explain(letter: string): string {
  const n = numOf(letter);
  if (n === 1) return 'A = 1, 첫 글자';
  if (n === 2) return 'B = A(1) + 1 = 2';
  const { anchor, diff } = nearestAnchor(letter);
  if (!diff) return `${letter} = ${n}, 기준 글자`;
  return `${letter} = ${anchor}(${numOf(anchor)}) ${diff > 0 ? '+' : '−'} ${Math.abs(diff)} = ${n}`;
}
