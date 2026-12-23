import { describe, expect, it } from 'vitest';
import { explain, LETTERS, letterOf, nearestAnchor, numOf } from './alphabet';

describe('alphabet', () => {
  it('knows the position of every letter and back', () => {
    expect(LETTERS.map(numOf)).toEqual(Array.from({ length: 26 }, (_, i) => i + 1));
    expect(LETTERS.map((l) => letterOf(numOf(l)))).toEqual(LETTERS);
  });

  it('explains a letter from its nearest anchor', () => {
    expect(nearestAnchor('Q')).toEqual({ anchor: 'O', diff: 2 });
    expect(explain('Q')).toBe('Q = O(15) + 2 = 17');
    expect(explain('N')).toBe('N = O(15) − 1 = 14');
    expect(explain('Z')).toBe('Z = Y(25) + 1 = 26');
    expect(explain('T')).toContain('20');
    for (const l of LETTERS.slice(2)) expect(Math.abs(nearestAnchor(l).diff)).toBeLessThanOrEqual(2);
  });
});
