import { describe, expect, it } from 'vitest';
import type { AptPrefs, AptRun, QState } from '../../types/state';
import { fakeLib, many } from '../../test/fixtures';
import type { TypeStat } from '../stats';
import { accuracyWords, backWords, examWords, fixedWords, gist, knownWords, optionWords, packsOf, paceWords, rowState, rowWords, runWords, specOf, stepsLeft, tileWords, whyWords } from './words';

const T = '2026-03-10';
const prefs: AptPrefs = { count: 10, order: 'smart', feedback: 'now', timer: 'pace', numbers: 'new' };
const stat = (p: Partial<TypeStat>): TypeStat => ({ total: 20, seen: 0, ok: 0, fixed: 0, again: 0, missed: 0, wrong: 0, due: 0, sec: null, at: 0, today: 0, ...p });
const rec = (p: Partial<QState> = {}): QState => ({ n: 1, ok: 1, last: 1, at: 1, sec: 75, pick: 2, ...p });

describe('options in words', () => {
  it('names what is set, and what is restricted for this visit', () => {
    expect(optionWords(prefs, 'all', [], 900)).toEqual(['추천 순서', '바로 해설', '목표 시간']);
    expect(optionWords({ ...prefs, order: 'book', feedback: 'end', timer: 'exam' }, 'new', ['시험용'], 900)).toEqual(['안 푼 문제만', '시험용만', '책 순서', '끝나고 해설', '제한 시간 15분']);
    expect(optionWords({ ...prefs, timer: 'off' }, 'wrong', ['가', '나'], 0)).toEqual(['틀린 문제만', '책 2권', '추천 순서', '바로 해설', '시간 안 봄']);
    expect(optionWords({ ...prefs, timer: 'exam' }, 'all', [], 0)).toContain('제한 시간');
  });
  it('leaves unrestricted fields out of the spec', () => {
    expect(specOf(['calc'], { subs: [], packs: [], status: 'all' })).toEqual({ types: ['calc'] });
    expect(specOf(['calc'], { subs: ['농도'], packs: ['tt'], status: 'new' })).toEqual({ types: ['calc'], subs: ['농도'], packs: ['tt'], status: 'new' });
  });
  it('lists the books of a type', () => {
    expect(packsOf(['calc'], fakeLib(many(2)))).toEqual([{ id: 'tt', name: '시험용' }]);
    expect(packsOf(['gone'], fakeLib(many(2)))).toEqual([]);
  });
});

describe('numbers in words', () => {
  it('gives counts while there are few answers', () => {
    expect(accuracyWords(stat({}))).toBeNull();
    expect(accuracyWords(stat({ seen: 4, ok: 3 }))).toBe('4문제 중 3문제를 한 번에 맞힘');
    expect(accuracyWords(stat({ seen: 3, ok: 0 }))).toBe('3문제 풀어 봤어요');
    expect(accuracyWords(stat({ seen: 8, ok: 6 }))).toBe('정답률 75%');
    expect(tileWords(stat({}))).toEqual(['20문제']);
    expect(tileWords(stat({ seen: 1, ok: 1 }))).toEqual(['1/20문제']);
    expect(tileWords(stat({ seen: 5, ok: 1 }))).toEqual(['20문제', '20%']);
  });
  it('says what the accuracy counts once mistakes were put right', () => {
    expect(fixedWords(stat({ seen: 8, ok: 6 }))).toBeNull();
    expect(fixedWords(stat({ seen: 8, ok: 8, again: 1 }))).toBe('정답률과 시간은 처음 풀었을 때 기준이에요.');
    expect(fixedWords(stat({ seen: 8, ok: 6, again: 2, fixed: 2 }))).toBe('정답률과 시간은 처음 풀었을 때 기준이에요. 그때 틀린 2문제는 다시 풀어 맞혔어요.');
    expect(fixedWords(stat({ seen: 30, ok: 18, again: 9, fixed: 9 }))).toBe('정답률과 시간은 처음 풀었을 때 기준이에요. 그때 틀린 12문제 중 9문제는 다시 풀어 맞혔어요.');
  });
  it('compares the time with the target', () => {
    expect(paceWords(92, 90)).toBe('목표 시간과 비슷해요');
    expect(paceWords(165, 90)).toBe('목표 시간보다 1분 15초 더 걸려요');
    expect(paceWords(60, 90)).toBe('목표 시간보다 30초 빨라요');
  });
  it('greets a type as an old friend only after a week', () => {
    const at = (day: number, seen = 5) => ({ at: Date.UTC(2026, 2, day, 3), seen, total: 9 });
    expect(whyWords('rest', at(3), T)).toBe('오랜만이에요');
    expect(whyWords('rest', at(4), T)).toBe('아직 풀 문제가 남아 있어요');
    expect(whyWords('rest', at(4, 9), T)).toBe('다 풀었어요. 한 번 더 풀어 봐요');
    expect(whyWords('weak', at(9), T)).toBe('요즘 자주 틀려요');
  });
  it('describes mock tests', () => {
    const r = (ok: number) => ({ at: 1, ok, answered: 20, n: 20, sec: 1710 });
    expect(examWords(undefined)).toBeNull();
    expect(examWords([r(12)])).toBe('최근 12/20 · 28분 30초');
    expect(examWords([r(15), r(12)])).toBe('최근 12/20 · 28분 30초 · 최고 15/20');
    expect(knownWords(4, 20)).toBeNull();
    expect(knownWords(5, 20)).toContain('5문제는 이미');
    expect(knownWords(0, 0)).toBeNull();
  });
  it('describes the unfinished set', () => {
    const run = { qids: ['a', 'b'], prefs, limit: 120, used: 30 } as unknown as AptRun;
    const exam = { ...run, prefs: { ...prefs, feedback: 'end', timer: 'exam' } } as AptRun;
    expect(runWords(run, 0)).toBe('2문제 · 아직 안 풀었어요');
    expect(runWords(exam, 1)).toBe('2문제 중 1문제 풀었어요 · 1분\u00a030초\u00a0남음');
    expect(runWords(exam, 2)).toContain('제출만');
    expect(runWords(run, 2)).toContain('결과만');
  });
});

describe('question rows', () => {
  const x = fakeLib([{ id: 'tt-1', sub: '농도' }]).questions.get('tt-1')!;
  it('never tells the sub-type of a question that was not answered', () => {
    expect(rowWords(x, undefined, T)).toBeNull();
    expect(rowWords(x, rec(), T)).toBe('맞음 · 1분 15초 · 농도');
    expect(rowWords(x, rec({ last: 0, pick: 0, box: 0, due: '2026-03-11' }), T)).toBe('모르겠어요 · 1분 15초 · 내일 복습 · 농도');
  });
  it('knows its state', () => {
    expect(rowState(undefined, T)).toBe('new');
    expect(rowState(rec(), T)).toBe('right');
    expect(rowState(rec({ last: 0, box: 0, due: '2026-03-11' }), T)).toBe('wrong');
    expect(rowState(rec({ last: 0, box: 0, due: '2026-03-08' }), T)).toBe('due');
    expect(stepsLeft(rec({ box: 1 }))).toBe(3);
  });
  it('says when it comes back', () => {
    expect(['2026-03-01', T, '2026-03-11', '2026-03-13'].map((d) => backWords(d, T))).toEqual(['오늘', '오늘', '내일', '3일 뒤']);
  });
  it('goes on with the text when the question sentence is a common one', () => {
    const body = [{ k: 'p' as const, t: '(가) 도시의 나무는 **그늘**을 만든다.' }];
    expect(gist({ stem: '알맞게 배열한 것은?', body })).toBe('알맞게 배열한 것은? (가) 도시의 나무는 그늘을 만든다.');
    expect(gist({ stem: '가나 '.repeat(100) }).length).toBeLessThanOrEqual(111);
  });
});
