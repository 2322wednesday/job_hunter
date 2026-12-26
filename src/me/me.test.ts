import { describe, expect, it } from 'vitest';
import type { QState } from '../types/state';
import { dayStart } from '../lib/dates';
import { normDay } from '../lib/gamify';
import { fakeLib, many } from '../test/fixtures';
import { diagText, guard, packRow } from './diagnostics';
import { placeOf, reportsText } from './reports';
import { abcSummary, areaRows, gamesSummary, heatLevel, heatWeeks } from './stats';
import { stepOf, stepsFor } from './steps';

const DAY = '2026-03-10'; // a Tuesday
const T = dayStart(Date.UTC(2026, 2, 10, 3)) + 1000;
const D = 86_400_000;
const day = (xp: number) => normDay({ xp: { apt: xp, game: 0, abc: 0 }, qualified: xp > 0 });
const ans = (o: Partial<QState> = {}): QState => ({ n: 1, ok: 1, last: 1, at: T, sec: 60, pick: 2, ...o });

describe('heatWeeks', () => {
  const w = heatWeeks({ '2026-03-10': day(80), '2026-03-02': day(10), '2025-01-01': day(99) }, ['2026-03-03', '2026-03-02'], DAY, 80);
  const cell = (key: string) => w.flatMap((x) => x.cells).find((c) => c.key === key);
  it('has twelve weeks from Monday to Sunday, the last one with today', () => {
    expect(w).toHaveLength(12);
    expect(w.every((x) => x.cells.length === 7)).toBe(true);
    expect(w[0].monday).toBe('2025-12-22');
    expect(w[11].monday).toBe('2026-03-09');
    expect(cell(DAY)).toMatchObject({ today: true, level: 4, future: false });
    expect(cell('2026-03-11')?.future).toBe(true);
  });
  it('shows a protection only on a day without practice', () => {
    expect(cell('2026-03-03')).toMatchObject({ frozen: true, level: 0 });
    expect(cell('2026-03-02')).toMatchObject({ frozen: false, level: 1 });
  });
  it('shows a day that counted without any XP', () => {
    const x = heatWeeks({ [DAY]: normDay({ qualified: true }) }, [], DAY, 80);
    expect(x[11].cells[1]).toMatchObject({ key: DAY, xp: 0, level: 1 });
  });
  it('measures every day against the goal it had, today against the one of now', () => {
    const d = { ...day(80), goal: 80 };
    const x = heatWeeks({ [DAY]: d, '2026-03-09': d }, [], DAY, 220)[11].cells;
    expect([x[0].level, x[1].level]).toEqual([4, 2]);
  });
  it('names each month once, where it begins', () => {
    // the week of 29 December starts in December: January appears with its first Monday
    expect(w.map((x) => x.month)).toEqual(['12월', null, '1월', null, null, null, '2월', null, null, null, '3월', null]);
  });
  it('has five levels', () => {
    expect([0, 1, 24, 48, 79, 80, 300].map((xp) => heatLevel(xp, 80))).toEqual([0, 1, 2, 3, 3, 4, 4]);
  });
});

describe('areaRows', () => {
  const lib = fakeLib([...many(5), ...many(4, { type: 'data' }, 'tt-b'), ...many(2, { type: 'read' }, 'tt-c')]);
  it('sums up answered areas, names weak types, lists the rest', () => {
    const q: Record<string, QState> = { gone: ans({ last: 0 }) };
    for (const { id } of many(4)) q[id] = ans(id < 'tt-a-03' ? { sec: 100, ok: 0, last: 0 } : { sec: 100 });
    for (const { id } of many(4, {}, 'tt-b')) q[id] = ans({ sec: 120 });
    const { rows, untouched } = areaRows(lib, q, DAY);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ rate: 0.75, over: 20, stat: { seen: 8 } });
    expect(rows[0].weak.map((t) => [t.id, t.rate])).toEqual([['calc', 0.5]]);
    expect(untouched.map((a) => a.id)).toEqual(['lang']);
  });
  it('puts the type with the lowest rate first, whatever the reviews have put right', () => {
    const q: Record<string, QState> = {};
    many(5).forEach(({ id }, i) => (q[id] = ans(i < 3 ? { n: 2, first: 0 } : {})));
    many(4, {}, 'tt-b').forEach(({ id }, i) => (q[id] = ans(i < 2 ? { ok: 0, last: 0, first: 0 } : {})));
    expect(areaRows(lib, q, DAY).rows[0].weak.map((t) => [t.id, t.rate])).toEqual([['calc', 0.4], ['data', 0.5]]);
  });
  it('is empty without answers', () => {
    expect(areaRows(lib, {}, DAY).rows).toEqual([]);
  });
});

describe('games and alphabet', () => {
  const play = (at: number, score = 70) => ({ at, mode: 'practice' as const, score, ok: 7, n: 10, seconds: 60 });
  it('counts plays, the last seven days and the latest one', () => {
    expect(gamesSummary({}, {}, DAY)).toEqual({ plays: 0, week: 0, last: null });
    expect(gamesSummary({ nback: [play(T - 30 * D), play(T - 6 * D)], rps: [play(T - 7 * D), play(T, 5)] }, {}, DAY)).toEqual({ plays: 4, week: 2, last: { id: 'rps', at: T, score: 5 } });
    // older results were dropped, the days still know them
    expect(gamesSummary({ nback: [play(T)] }, { [DAY]: normDay({ n: { apt: 0, game: 230, abc: 0 } }) }, DAY).plays).toBe(230);
  });
  it('names each weak letter once', () => {
    const st = (n: number, ok: number, ms: number) => ({ n, ok, ms, at: T });
    const a = abcSummary({ best: {}, letters: { 'a2n:Q': st(10, 3, 5000), 'n2a:Q': st(10, 4, 5000), 'a2n:B': st(20, 20, 900) } });
    expect(a).toEqual({ n: 40, rate: 27 / 40, weak: ['Q'] });
    expect(abcSummary({ best: {}, letters: {} })).toEqual({ n: 0, rate: 0, weak: [] });
  });
});

describe('texts to copy', () => {
  it('lists reports with id and place, and copes with a missing pack', () => {
    const t = reportsText([{ qid: 'tt-a-01', text: ' 답이 이상해요 ', at: T }, { qid: 'zz-9', text: '오타', at: T }], fakeLib(many(1)));
    expect(t).toBe('Job Hunter 문제 신고 2건\n\n1. tt-a-01 · 시험용 · 연습 1회 01번 · v1\n답이 이상해요 (2026-03-10)\n\n2. zz-9\n오타 (2026-03-10)');
    expect(t).not.toContain('고르시오');
    expect(placeOf('tt-a-01', { ...fakeLib(many(1)), packs: [] })).toBe('연습 1회 01번'); // the built-in sample
    const lib = fakeLib(many(1));
    lib.packs[0].installedAt = T + 1;
    expect(reportsText([{ qid: 'tt-a-01', text: '오타', at: T }], lib)).toContain('v1 (신고 뒤에 받음)');
    expect(reportsText([{ qid: 'tt-a-01', twin: 77, text: '오타', at: T }], lib)).toContain('1. tt-a-01 · 숫자 바꿈 77 · 시험용');
  });
  it('turns a failing or silent probe into a row', async () => {
    expect(await guard('저장', () => Promise.reject(new Error('막힘')))).toEqual([{ label: '저장', value: '확인하지 못했어요 (막힘)', ok: false }]);
    expect((await guard('저장', () => new Promise(() => undefined), 5))[0].ok).toBe(false);
    const text = diagText([{ title: '앱', rows: [{ label: '버전', value: '1' }, { label: '쓰기', value: '안 돼요', ok: false }] }], Date.UTC(2026, 2, 10, 0, 30));
    expect(text).toBe('Job Hunter 진단 · 2026-03-10 09:30\n\n[앱]\n버전: 1\n! 쓰기: 안 돼요');
    expect(packRow({ pack: fakeLib(many(2)).packs[0].pack, bytes: 2048 }).value).toBe('tt · 버전 1 · 2문제 · 그림 0장 · 2 KB');
  });
});

describe('onboarding steps', () => {
  it('asks for the home screen only where it matters, five steps at most', () => {
    expect(stepsFor(true)).toHaveLength(5);
    expect(stepsFor(false)).not.toContain('install');
  });
  it('goes by the address, then by memory, then from the start', () => {
    const s = stepsFor(false);
    expect(stepOf(s, 'goal', 'name')).toBe('goal');
    expect(stepOf(s, null, 'name')).toBe('name');
    expect(stepOf(s, 'install', null)).toBe('hello');
  });
});
