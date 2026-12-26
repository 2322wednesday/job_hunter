import { describe, expect, it } from 'vitest';
import type { AptRun } from '../../types/state';
import { fakeLib, many } from '../../test/fixtures';
import { clearSheet, draw, isEmpty, onSheet, type InkOp } from './ink';
import { against, againText, backText, comparison, earlier, nextOpen, openIds, revealBy, summarize } from './model';

const lib = fakeLib([...many(4), { id: 'tt-b-01', type: 'data' }, { id: 'tt-c-01', type: 'read' }]);
const run = (p: Partial<AptRun> = {}): AptRun => ({
  id: 'r1',
  title: 't',
  from: '#/apt',
  qids: ['tt-a-01', 'tt-a-02', 'gone-01', 'tt-b-01', 'tt-c-01'],
  i: 0,
  answers: {},
  prefs: { count: 5, order: 'smart', feedback: 'now', timer: 'pace', numbers: 'new' },
  limit: 300,
  used: 0,
  startedAt: 1000,
  xp: 0,
  events: [],
  ...p,
});

describe('nextOpen', () => {
  const done = { pick: 1, sec: 1, ok: false };
  it('passes over questions without a pack', () => {
    expect(nextOpen(run({ i: 1 }), lib.questions)).toBe(3);
  });
  it('comes back to questions that were jumped over, then ends', () => {
    expect(nextOpen(run({ i: 4 }), lib.questions)).toBe(0);
    const answers = { 'tt-a-01': done, 'tt-a-02': done, 'tt-b-01': done, 'tt-c-01': done };
    expect(nextOpen(run({ i: 4, answers }), lib.questions)).toBeNull();
    // the current one is still open, but it is not "next"
    expect(nextOpen(run({ i: 0, answers: { ...answers, 'tt-a-01': { pick: null, sec: 3 } } }), lib.questions)).toBeNull();
    expect(nextOpen(run({ qids: ['gone-01', 'gone-02'] }), lib.questions)).toBeNull();
  });
  it('counts what can still be answered', () => {
    expect(openIds(run({ answers: { 'tt-a-01': { pick: 0, sec: 1 } } }), lib.questions)).toEqual(['tt-a-02', 'tt-b-01', 'tt-c-01']);
  });
});

describe('summarize', () => {
  const answers = {
    'tt-a-01': { pick: 2, sec: 60, ok: true },
    'tt-a-02': { pick: 1, sec: 270, ok: false },
    'gone-01': { pick: 3, sec: 10 },
    'tt-c-01': { pick: 0, sec: 45, ok: false },
  };
  it('a set with solutions counts what was answered', () => {
    const s = summarize(run({ answers }), lib.questions);
    expect([s.ok, s.outOf, s.answered, s.total]).toEqual([1, 3, 3, 5]);
    expect(s.avg).toBe(165);
    expect(s.target).toBe(90);
    expect(s.rows.map((r) => r.mark)).toEqual(['ok', 'bad', 'open', 'open', 'dunno']);
    expect(s.rows.map((r) => Math.round(r.bar * 100))).toEqual([33, 100, 8, 0, 50]);
    expect(s.again).toEqual(['tt-a-02', 'tt-b-01', 'tt-c-01']);
    expect(againText(s)).toBe('틀린 문제와 안 푼 문제');
    expect(againText({ ...s, again: ['tt-a-02', 'tt-c-01'] })).toBe('틀린 문제 다시');
    expect(againText({ ...s, again: ['tt-b-01'] })).toBe('안 푼 문제 풀기');
    expect(s.types).toEqual([
      { id: 'calc', name: '응용계산', ok: 1, n: 2, sec: 165 },
      { id: 'data', name: '자료해석', ok: 0, n: 1, sec: null },
      { id: 'read', name: '주제 파악', ok: 0, n: 1, sec: null },
    ]);
  });
  it('a test counts everything, an empty one does not divide by zero', () => {
    expect(summarize(run({ answers, examId: 'x' }), lib.questions).outOf).toBe(5);
    const none = summarize(run(), lib.questions);
    expect([none.ok, none.outOf, none.avg, none.target]).toEqual([0, 0, null, null]);
  });
});

describe('texts', () => {
  it('time against the target', () => {
    expect(against(52, 90)).toBe('목표보다 38초 빨라요');
    expect(against(162, 90)).toBe('목표보다 1분 12초 더 걸렸어요');
    expect(against(91, 90)).toBe('목표 시간과 비슷해요');
  });
  it('when it comes back', () => {
    expect(backText({ due: '2026-03-02' }, '2026-03-01')).toBe('내일 복습에 다시 나와요');
    expect(backText({ due: '2026-03-08' }, '2026-03-01')).toBe('7일 뒤 복습에 다시 나와요');
    expect(backText({ due: '2026-03-02' }, '2026-03-01', true)).toBe('내일 복습에 숫자를 바꿔서 다시 나와요');
    expect(backText({ due: '2026-02-08' }, '2026-03-01', true)).toBe('오늘 복습에 숫자를 바꿔서 나와요');
    expect(backText({ due: '2026-02-08' }, '2026-03-01')).toBe('오늘 복습에 나와요');
    expect(backText({}, '2026-03-01')).toBe('');
  });
  it('earlier results leave out the one of this set', () => {
    const r = (at: number, ok: number) => ({ at, ok, answered: 20, n: 20, sec: 1 });
    const all = [r(1, 5), r(2, 6), r(3, 7), r(4, 8), r(2000, 9)];
    expect(earlier(all, 1000).map((x) => x.ok)).toEqual([8, 7, 6]);
    expect(earlier(undefined, 1000)).toEqual([]);
    expect(comparison(9, all[3])).toBe('지난번보다 1문제 더 맞혔어요.');
    expect(comparison(8, all[3])).toBe('지난번과 점수가 같아요.');
    expect(comparison(3, undefined)).toBe('');
  });
});

describe('revealBy', () => {
  const view = { top: 60, bottom: 600 };
  it('moves only as far as needed', () => {
    expect(revealBy(view, 200, { top: 400, bottom: 500 })).toBe(0);
    expect(revealBy(view, 300, { top: 560, bottom: 680 })).toBe(80);
  });
  it('keeps the choices, unless the verdict would stay hidden', () => {
    expect(revealBy(view, 100, { top: 540, bottom: 660 })).toBe(40);
    expect(revealBy(view, 100, { top: 900, bottom: 1000 })).toBe(348);
  });
});

describe('ink', () => {
  const pen: InkOp = { k: 'pen', pts: [{ x: 0, y: 0 }] };
  it('clear can be undone', () => {
    const cleared = clearSheet([pen]);
    expect(isEmpty(cleared)).toBe(true);
    expect(onSheet([...cleared, pen])).toEqual([pen]);
    expect(isEmpty(cleared.slice(0, -1))).toBe(false);
    expect(clearSheet([])).toEqual([]);
    expect(clearSheet(cleared)).toBe(cleared);
  });
  it('a stroke drawn in pieces equals the whole one', () => {
    const calls = (f: (c: Parameters<typeof draw>[0]) => void) => {
      const log: string[] = [];
      const c = { beginPath() {}, stroke() {}, lineWidth: 0, globalCompositeOperation: '' as GlobalCompositeOperation, moveTo() {}, lineTo() {}, quadraticCurveTo: (...a: number[]) => void log.push(a.join()) };
      f(c);
      return log;
    };
    const pts = [0, 1, 2, 3, 4, 5].map((x) => ({ x, y: x * x }));
    const whole = calls((c) => draw(c, { k: 'pen', pts }));
    const pieces = calls((c) => {
      draw(c, { k: 'pen', pts: pts.slice(0, 3) }, 1, false);
      draw(c, { k: 'pen', pts }, 3, true);
    });
    expect(pieces).toEqual(whole);
  });
});
