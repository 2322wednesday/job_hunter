import { describe, expect, it } from 'vitest';
import { reason, report, type Trial } from './report';
import type { Task } from './task';

const two: Task = { pad: [9, 8, 7, 6, 5, 4, 3, 2, 1], twice: [3, 7], skip: [5] };
const one: Task = { pad: two.pad, twice: [4], skip: [] };
const done = (task: Task, ms = 4000): Trial => ({ task, ms });

describe('report', () => {
  it('counts successes and each kind of failure where it could happen', () => {
    const trials: Trial[] = [
      { lit: 4, ms: 400 },
      { lit: 5, ms: 600 },
      { lit: 6, fail: 'early' },
      { lit: 7, fail: 'other', tap: 8, want: 7 },
      done(two),
      done(one),
      { task: two, fail: 'early' },
      { task: two, fail: 'skip', tap: 5, want: 6 },
      { task: one, fail: 'twice', tap: 5, want: 4 },
    ];
    const r = report(trials);
    expect(r).toMatchObject({ score: 4, ok: 4, n: 9, rt: 500 });
    // too early in round 2: no rule was seen, so it says nothing about the rules
    expect(r.parts).toEqual({ '불 켜진 숫자': [2, 4], '두 번 누르기': [3, 4], '건너뛰기': [1, 2], '순서': [4, 4] });
    expect(r.facts).toEqual([{ label: '너무 빨리 누름', value: '2번' }, { label: '반응 시간', value: '0.50초' }]);
    expect(r.advice).toContain('신호보다 먼저');
  });

  it('round 2 alone: the time of a whole pad; nothing played: nothing said', () => {
    expect(report([done(two, 5000), done(two, 6000), done(two, 9000)])).toMatchObject({ score: 3, rt: 6000, review: undefined });
    expect(report([])).toMatchObject({ score: 0, n: 0, rt: undefined, advice: undefined, parts: {} });
  });

  it('judges a rule only when the play came that far', () => {
    // 1 was missed: neither the double 3 nor the 5 came up
    const lost: Trial = { task: two, fail: 'order', tap: 2, want: 1 };
    expect(report([lost, lost, lost]).parts).toEqual({ '순서': [0, 3] });
    // lost at 6: 3 was doubled and 5 left out before
    expect(report([{ task: two, fail: 'order', tap: 9, want: 6 }]).parts).toEqual({ '두 번 누르기': [1, 1], '건너뛰기': [1, 1], '순서': [0, 1] });
    // a third tap on 3: 5 was still to come
    expect(report([{ task: two, fail: 'twice', tap: 3, want: 4 }]).parts).toEqual({ '두 번 누르기': [0, 1], '순서': [1, 1] });
  });

  it('gives advice that fits the round and the number of failures', () => {
    const lit = (n: number): Trial[] => Array.from({ length: n }, () => ({ lit: 4, ms: 500 }));
    const other: Trial = { lit: 7, fail: 'other', tap: 8, want: 7 };
    // round 1 has no rule and no next number
    expect(report(lit(10)).advice).not.toMatch(/규칙|다음 숫자/);
    expect(report([...lit(10), other]).advice).not.toMatch(/규칙|다음 숫자/);
    expect(report([...lit(10), other]).advice).toContain('한 번만 실패');
    // one failure of each kind in twelve is not "hardly any"
    const mixed = report([...Array.from({ length: 9 }, () => done(two)), { task: two, fail: 'skip', tap: 5, want: 6 }, { task: one, fail: 'twice', tap: 5, want: 4 }, { task: two, fail: 'order', tap: 9, want: 2 }]);
    expect(mixed.advice).toContain('때가 있었어요');
  });

  it('says why a trial failed', () => {
    expect(reason({ task: two, fail: 'skip', tap: 5, want: 6 })).toBe('5는 건너뛰어야 해요');
    expect(reason({ task: two, fail: 'twice', tap: 4, want: 3 })).toBe('3은 두 번 눌러야 해요');
    expect(reason({ task: two, fail: 'twice', tap: 3, want: 4 })).toBe('3은 두 번만 눌러요');
    expect(reason({ task: two, fail: 'order', tap: 9, want: 2 })).toBe('2를 누를 차례였어요');
    expect(reason({ lit: 7, fail: 'early' })).toBe('너무 빨랐어요');
  });
});
