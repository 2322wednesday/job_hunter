import { describe, expect, it } from 'vitest';
import { advise, type Trial } from './advice';
import { isHard, KINDS, makeAsk, type Kind } from './questions';

/** a round of ten: `ok(i)` = right, null = time over */
const round = (kind: Kind, ok: (i: number) => boolean | null): Trial[] =>
  Array.from({ length: 10 }, (_, i) => {
    const ask = makeAsk(kind, isHard(i));
    const o = ok(i);
    return { ask, hard: isHard(i), given: o === null ? undefined : o ? ask.answer : ask.options.find((x) => x !== ask.answer) };
  });

describe('advise', () => {
  it('bus round: never the advice of the other rounds, because nothing overlaps there', () => {
    for (const ok of [() => true, (i: number) => i < 5, (i: number) => (i < 5 ? true : null), () => false]) {
      const said = advise(round('bus', ok))!;
      expect(said).not.toMatch(/겹치는|둘째 친구/);
      expect(said).toContain('번호');
    }
  });
  it('the harder half counts without the buses', () => {
    expect(advise(round('day', (i) => i < 5))).toContain('여섯 번째');
    const all = KINDS.flatMap((k) => round(k, (i) => k !== 'bus' || i < 1));
    expect(advise(all)).toContain('버스');
  });
  it('praise, the weakest round, time over', () => {
    expect(advise(KINDS.flatMap((k) => round(k, () => true)))).toContain('잘 골라냈어요');
    expect(advise(KINDS.flatMap((k) => round(k, (i) => k !== 'menu' || i % 2 === 0)))).toContain('음식');
    expect(advise(round('day', (i) => (i % 2 ? true : null)))).toContain('시간이 지난');
    expect(advise([])).toBeUndefined();
  });
});
