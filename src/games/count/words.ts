// Pairs of opposites, two letters each: [good, bad]. Chosen by measuring: in a sans-serif Korean font at 11, 14 and
// 19 px both words of a pair put the same amount of ink on the screen (within 5 %), so neither side looks heavier.
// No pair shares a letter: the halves must not look like one text.
import { shuffled, type Rand } from '../kit';

export const PAIRS: readonly (readonly [string, string])[] = [
  ['안심', '걱정'],
  ['신뢰', '의심'],
  ['여유', '조급'],
  ['새싹', '낙엽'],
  ['친절', '냉정'],
  ['상쾌', '우울'],
  ['천국', '지옥'],
  ['상승', '하락'],
  ['근면', '나태'],
  ['휴식', '과로'],
  ['명랑', '침울'],
  ['응원', '방해'],
  ['창조', '파괴'],
  ['협력', '대립'],
  ['합격', '탈락'],
  ['천사', '악마'],
  ['찬성', '반대'],
  ['평온', '불안'],
];

/** `n` pairs as [left, right]: every pair once before one comes again, the good word left in half of them. */
export function wordPairs(n: number, rand: Rand = Math.random): [string, string][] {
  const out: (readonly [string, string])[] = [];
  while (out.length < n) {
    const next = shuffled(rand, PAIRS);
    if (next[0] === out.at(-1)) next.push(next.shift()!);
    out.push(...next);
  }
  const flip = shuffled(rand, Array.from({ length: n }, (_, i) => i % 2 === 0));
  return out.slice(0, n).map(([a, b], i) => (flip[i] ? [b, a] : [a, b]));
}

/** 은/는, 이/가 …: the first form after a final consonant */
export const josa = (word: string, closed: string, open: string): string => word + ((word.charCodeAt(word.length - 1) - 0xac00) % 28 ? closed : open);
