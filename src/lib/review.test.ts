import { describe, expect, it } from 'vitest';
import { inReview, isDue, record } from './review';
import type { QState } from '../types/state';

const day = (n: number) => `2026-12-${String(n).padStart(2, '0')}`;
const at = Date.UTC(2026, 11, 1);
const hit = { ok: true, pick: 1, sec: 30.4, at };
const miss = { ok: false, pick: 2, sec: 30, at };

describe('오답 복습', () => {
  it('a question never missed is not in review', () => {
    const q = record(undefined, hit, day(1));
    expect(q).toMatchObject({ n: 1, ok: 1, last: 1, sec: 30 });
    expect(inReview(q)).toBe(false);
  });
  it('comes back after 1, 3, 7, 14 days and then leaves', () => {
    let q: QState = record(undefined, miss, day(1));
    expect(q.due).toBe(day(2));
    q = record(q, hit, day(2));
    expect(q.due).toBe(day(5));
    q = record(q, hit, day(5));
    expect(q.due).toBe(day(12));
    q = record(q, hit, day(12));
    expect(q.due).toBe(day(26));
    q = record(q, hit, day(26));
    expect(inReview(q)).toBe(false);
    expect(q).toMatchObject({ n: 5, ok: 4 });
  });
  it('right again straight after the mistake keeps the schedule; a new mistake starts over', () => {
    let q = record(undefined, miss, day(1));
    q = record(q, hit, day(1));
    expect(q).toMatchObject({ last: 1, box: 0, due: day(2) });
    expect(isDue(q, day(1))).toBe(false);
    expect(isDue(q, day(2))).toBe(true);
    q = record(record(q, hit, day(2)), miss, day(5));
    expect(q).toMatchObject({ box: 0, due: day(6) });
  });
});
