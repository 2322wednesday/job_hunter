import { describe, expect, it } from 'vitest';
import type { GameResult } from '../../types/state';
import { gameOf } from '../registry';
import { ago, axis, bestPlays, compareWords, earlyVariant, partsOf, partWords, rested, shownResult, stoppedWords, trendWords, weakest, when, withEnd } from './words';

// 2026-03-10 12:00 in Seoul
const T = Date.UTC(2026, 2, 10, 3);
const DAY = '2026-03-10';
const H = 3_600_000;
const plain = (s?: string) => s?.replaceAll('\u2060', '');
const play = (score: number, p: Partial<GameResult> = {}): GameResult => ({ at: T, mode: 'practice', score, ok: score, n: 100, seconds: 60, ...p });
const nback = gameOf('nback')!;
const numbers = gameOf('numbers')!;
const rps = gameOf('rps')!;

describe('time', () => {
  it('counts study days, which end at 04:00 in Seoul', () => {
    expect(ago(T - 7 * H, DAY)).toBe('오늘'); // 05:00
    expect(ago(T - 9 * H, DAY)).toBe('어제'); // 03:00
    expect(ago(T - 9 * 24 * H, DAY)).toBe('9일 전');
    expect(ago(T + 24 * H, DAY)).toBe('오늘'); // the clock of the phone was wrong
    expect(when(T, DAY)).toBe('오늘');
    expect(rested(undefined, DAY)).toBe('아직 안 해 봤어요');
    expect(rested(T - 9 * 24 * H, DAY)).toBe('9일 전에 했어요');
    expect(rested(T - 24 * H, DAY)).toBe('어제 했어요');
  });
});

describe('one result', () => {
  it('lists 실전 before a newer 연습', () => {
    const real = play(70, { mode: 'real' });
    expect(shownResult([real, play(90)])).toBe(real);
    expect(shownResult([play(80), play(90)])?.score).toBe(90);
    expect(shownResult(undefined)).toBeUndefined();
    const early = play(100, { variant: earlyVariant('5초') });
    expect(shownResult([play(80), early])?.score).toBe(80);
    expect(shownResult([early])).toBe(early);
  });

  it('compares with the last and the best play', () => {
    const [prev, best] = [play(80), play(92)];
    expect(compareWords(nback, 80, { record: false })).toBe('이 방식으로는 첫 기록이에요.');
    expect(compareWords(nback, 86, { prev, best, record: false })).toBe('지난번보다 6%p 올랐어요. 최고 기록은 92%예요.');
    expect(compareWords(nback, 95, { prev, best, record: true })).toBe('지난번보다 15%p 올랐어요. 전 최고 기록은 92%였어요.');
    expect(compareWords(nback, 95, { prev: best, best, record: true })).toBe('지난번보다 3%p 올랐어요.');
    expect(compareWords(nback, 80, { prev, best, record: false })).toBe('지난번과 같아요. 최고 기록은 92%예요.');
    expect(compareWords(nback, 92, { prev: best, best, record: false })).toBe('지난번과 같은 최고 기록이에요.');
    expect(compareWords(numbers, 12, { prev: play(15), best: play(20), record: false })).toBe('지난번보다 3개 줄었어요. 최고 기록은 20개예요.');
    expect(compareWords(rps, 60.5, { prev: play(61), best: play(70), record: false })).toBe('지난번보다 0.5점 내려갔어요. 최고 기록은 70점이에요.');
  });

  it('marks the best whole play of a kind that was played more than once', () => {
    const [a, b, c] = [play(80, { variant: '5초' }), play(90, { variant: '5초' }), play(90, { variant: '5초' })];
    const early = [100, 60].map((s) => play(s, { variant: earlyVariant('5초') }));
    expect([...bestPlays([a, ...early, b, c, play(99, { variant: '3초' })])]).toEqual([b]);
  });

  it('says where 연습 was left', () => {
    expect(stoppedWords({ label: '2라운드 · 장소', step: 3, of: 5 }, 50)).toMatch(/^2라운드, 5문제 중 3번째에서 멈췄어요/);
    expect(stoppedWords({ step: 12, of: 20 }, 50)).toMatch(/^20문제 중 12번째에서 멈췄어요/);
    expect(stoppedWords({ clock: true }, 75)).toMatch(/^1분 15초 하고 멈췄어요/);
    expect(earlyVariant('5초')).not.toBe('5초');
  });

  it('chooses the ending by the last syllable', () => {
    expect(withEnd('‘다름’', '은', '는')).toBe('‘다름’은');
    expect(withEnd('‘둘 다’', '은', '는')).toBe('‘둘 다’는');
  });
});

describe('strengths and weaknesses', () => {
  const p = (parts: GameResult['parts']) => play(50, { parts });

  it('sums the last ten plays and hides what was hardly asked', () => {
    const old = p({ 버스: [0, 90] });
    const parts = partsOf([old, ...Array.from({ length: 10 }, () => p({ 요일: [1, 1], 버스: [1, 2], 메뉴: [0, 0] }))]);
    expect(parts).toEqual([
      { label: '요일', ok: 10, n: 10, rate: 1 },
      { label: '버스', ok: 10, n: 20, rate: 0.5 },
    ]);
    expect(partsOf([p({ 요일: [1, 2] })])).toEqual([]);
    expect(partsOf([play(3)])).toEqual([]);
  });

  it('speaks in one natural sentence, only with enough answers', () => {
    const say = (parts: GameResult['parts']) => plain(partWords(partsOf([p(parts)])));
    expect(say({ 요일: [19, 20], 버스: [8, 20] })).toBe('‘버스’에서 자주 틀려요. ‘요일’은 잘 맞혀요.');
    expect(say({ '비슷할 때': [15, 20], '차이가 클 때': [18, 20] })).toBe('‘비슷할 때’ 조금 더 틀려요. ‘차이가 클 때’는 잘 맞혀요.');
    expect(say({ '적을 때(8마리까지)': [5, 20], '많을 때': [10, 20] })).toBe('‘적을 때(8마리까지)’ 자주 틀려요.');
    expect(say({ '내 손': [12, 20], '바뀐 직후': [2, 10] })).toBe('‘바뀐 직후’에 자주 틀려요.');
    expect(say({ 하나: [18, 20], 둘: [19, 20] })).toBe('모두 고르게 잘 맞혀요.');
    expect(say({ 하나: [15, 20], 둘: [16, 20] })).toBe('크게 약한 곳 없이 고른 편이에요.');
    expect(say({ 하나: [0, 4], 둘: [4, 4] })).toBeUndefined();
    expect(weakest(partsOf([p({ 하나: [18, 20], 둘: [19, 20] })]))).toBeUndefined();
  });
});

describe('실전 over time', () => {
  it('keeps every score inside the axis', () => {
    expect(axis('%', [72, 95])).toEqual({ lo: 60, hi: 100 });
    expect(axis('%', [100])).toEqual({ lo: 80, hi: 100 });
    expect(axis('%', [0, 100])).toEqual({ lo: 0, hi: 100 });
    for (let max = 0; max <= 300; max += 0.5) {
      const { lo, hi } = axis('점', [0, max]);
      expect(lo).toBe(0);
      expect(hi).toBeGreaterThanOrEqual(max);
      expect(hi).toBeLessThanOrEqual(Math.max(2, max * 2));
      expect(Number.isInteger(hi)).toBe(true);
    }
  });

  it('tells the change only when there is one', () => {
    const list = (...xs: number[]) => xs.map((x) => play(x, { mode: 'real' }));
    expect(trendWords(nback, list(60, 70))).toBe('지금까지 2번, 최고 70%.');
    expect(trendWords(nback, list(60, 60, 60, 70, 80, 80, 80))).toBe('지금까지 7번, 최고 80%. 최근 세 번이 처음 세 번보다 20%p 높아요.');
    expect(trendWords(nback, list(80, 80, 80, 81, 80, 80))).toMatch(/처음과 비슷해요/);
    expect(trendWords(numbers, list(20, 20, 20, 10, 10, 10))).toMatch(/10개 낮아요/);
  });
});
