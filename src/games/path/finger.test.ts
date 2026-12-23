import { describe, expect, it } from 'vitest';
import { seeded } from '../kit';
import { noFences } from './field';
import { cost, wanted } from './finger';

const none = noFences();
const MIDDLE = 12; // row 2, column 2: from 2 to 3 both ways

describe('finger on the field', () => {
  it('a tap puts the chosen fence or takes one away, also when it slips a little', () => {
    expect(wanted({ x: 2.5, y: 2.5 }, { x: 2.55, y: 2.6 }, none, 2)).toEqual({ cell: MIDDLE, fence: 2 });
    expect(wanted({ x: 2.9, y: 2.5 }, { x: 3.2, y: 2.5 }, none, 1)).toEqual({ cell: MIDDLE, fence: 1 });
    expect(wanted({ x: 2.5, y: 2.5 }, { x: 2.5, y: 2.5 }, none.with(MIDDLE, 1), 2)).toEqual({ cell: MIDDLE, fence: 0 });
  });

  it('a stroke belongs to the cell of its middle, wherever in the corner it begins', () => {
    const rand = seeded(1);
    for (let i = 0; i < 2000; i++) {
      const [ax, ay, bx, by] = Array.from({ length: 4 }, () => rand() * 0.3 - 0.12);
      // from the upper left to the lower right corner and back, then the other diagonal
      expect(wanted({ x: 2 + ax, y: 2 + ay }, { x: 3 - bx, y: 3 - by }, none, 1)).toEqual({ cell: MIDDLE, fence: 2 });
      expect(wanted({ x: 3 - bx, y: 3 - by }, { x: 2 + ax, y: 2 + ay }, none, 1)).toEqual({ cell: MIDDLE, fence: 2 });
      expect(wanted({ x: 2 + ax, y: 3 - ay }, { x: 3 - bx, y: 2 + by }, none, 2)).toEqual({ cell: MIDDLE, fence: 1 });
    }
    expect(wanted({ x: -0.1, y: -0.1 }, { x: 0.7, y: 0.7 }, none, 1)).toEqual({ cell: 0, fence: 2 });
  });

  it('nothing for a tap beside the field or a finger that slides away', () => {
    expect(wanted({ x: -0.1, y: 0.5 }, { x: -0.1, y: 0.5 }, none, 1)).toBeUndefined();
    for (const [x, y] of [[3.6, 2.5], [2.5, 1.2], [3.7, 3.7], [1.3, 3.7]]) expect(wanted({ x: 2.5, y: 2.5 }, { x, y }, none, 1)).toBeUndefined();
  });

  it('turning a fence costs two clicks, the same fence again nothing', () => {
    const f = none.with(MIDDLE, 1);
    expect([0, 1, 2].map((fence) => cost(f, { cell: MIDDLE, fence: fence as 0 | 1 | 2 }))).toEqual([1, 0, 2]);
    expect(cost(none, { cell: MIDDLE, fence: 2 })).toBe(1);
  });
});
