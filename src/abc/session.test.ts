import { describe, expect, it } from 'vitest';
import type { LetterStat } from '../types/state';
import { LETTERS, numOf } from './alphabet';
import { cleanConfig, countsForBest, DEFAULT_CONFIG, type AbcConfig } from './prefs';
import { AbcSession, makeChoices, poolFor, summarize, type Answer } from './session';
import { isSlow, letterLevel, levelOf, nextDir, nextRecent, progressLine, weakItems, weakness, type LetterStats } from './stats';

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
const cfg = (p: Partial<AbcConfig> = {}): AbcConfig => ({ ...DEFAULT_CONFIG, ...p });
const st = (n: number, ok: number, ms = 1000): LetterStat => ({ n, ok, ms, at: 0 });
/** every letter sits well, except the ones given */
const known = (weak: Record<string, LetterStat> = {}): LetterStats => ({ ...Object.fromEntries(LETTERS.map((l) => [`a2n:${l}`, st(20, 20)])), ...weak });

/** plays n questions; `wrongAt` are answered wrong */
function play(s: AbcSession, n: number, stats: LetterStats = {}, wrongAt: number[] = []): string[] {
  const seen: string[] = [];
  for (let i = 0; i < n; i++) {
    seen.push(s.question.letter);
    s.answer(wrongAt.includes(i) ? 0 : s.question.n, 1000);
    if (i < n - 1) s.next(stats);
  }
  return seen;
}

describe('makeChoices', () => {
  it('gives four different neighbours inside 1-26, one of them next door, in every position', () => {
    const r = rng(1);
    const places = [0, 0, 0, 0];
    for (let n = 1; n <= 26; n++)
      for (let k = 0; k < 100; k++) {
        const c = makeChoices(n, r);
        expect(new Set(c).size).toBe(4);
        expect(c).toContain(n);
        for (const x of c) expect(x >= 1 && x <= 26 && Math.abs(x - n) <= 4).toBe(true);
        expect(c.includes(n - 1) || c.includes(n + 1)).toBe(true);
        places[c.indexOf(n)]++;
      }
    for (const p of places) expect(p).toBeGreaterThan(500);
  });

  it('does not give the answer away by its rank among the choices', () => {
    const r = rng(2);
    const rank = [0, 0, 0, 0];
    for (let k = 0; k < 4000; k++) rank[makeChoices(13, r).sort((a, b) => a - b).indexOf(13)]++;
    for (const x of rank) expect(x).toBeGreaterThan(800);
  });

  it('does not give the answer away by the gaps between the choices', () => {
    const r = rng(3);
    // pattern of the sorted choices → how often each place was right
    const seen: Record<string, number[]> = {};
    for (let n = 1; n <= 26; n++)
      for (let k = 0; k < 400; k++) {
        const c = makeChoices(n, r).sort((a, b) => a - b);
        (seen[c.map((x) => x - c[0]).join()] ??= [0, 0, 0, 0])[c.indexOf(n)]++;
      }
    const best = Object.values(seen).reduce((sum, places) => sum + Math.max(...places), 0);
    expect(best / (26 * 400)).toBeLessThan(0.33);
  });
});

describe('AbcSession', () => {
  it('stays inside the range and mixes both directions', () => {
    expect(poolFor(cfg({ range: 'am' }), {}).map((i) => i.letter).join('')).toBe('ABCDEFGHIJKLM');
    expect(play(new AbcSession(cfg({ range: 'nz', len: 60 }), {}, rng(3)), 100).every((l) => l >= 'N')).toBe(true);
    const s = new AbcSession(cfg({ dir: 'mix', len: 60 }), {}, rng(4));
    play(s, 100);
    expect(new Set(s.answers.map((a) => a.dir)).size).toBe(2);
  });

  it('never repeats a letter soon, in any range', () => {
    for (let seed = 0; seed < 30; seed++) {
      const all = play(new AbcSession(cfg({ len: 60 }), {}, rng(seed)), 60);
      all.forEach((l, i) => expect(all.slice(Math.max(0, i - 8), i)).not.toContain(l));
      const weak = play(new AbcSession(cfg({ range: 'weak', len: 60, dir: 'mix' }), { 'a2n:Q': st(4, 0) }, rng(seed)), 60, {}, [2, 3, 9]);
      weak.forEach((l, i) => i && expect(l).not.toBe(weak[i - 1]));
    }
  });

  it('brings a wrong letter back 3 to 5 questions later', () => {
    for (let seed = 0; seed < 50; seed++) {
      const seen = play(new AbcSession(cfg(), {}, rng(seed)), 12, {}, [2]);
      const gap = seen.indexOf(seen[2], 3) - 2;
      expect(gap).toBeGreaterThanOrEqual(3);
      expect(gap).toBeLessThanOrEqual(5);
    }
  });

  it('still brings back a letter missed near the end of a set of 20', () => {
    for (let seed = 0; seed < 30; seed++) {
      const seen = play(new AbcSession(cfg(), {}, rng(seed)), 20, {}, [17]);
      expect(seen.slice(18)).toContain(seen[17]);
    }
  });

  it('asks weak letters more often', () => {
    const stats = known({ 'a2n:R': st(6, 1) });
    let r = 0;
    let other = 0;
    for (let seed = 0; seed < 400; seed++) {
      const first = new AbcSession(cfg(), stats, rng(seed * 7919)).question.letter;
      if (first === 'R') r++;
      if (first === 'C') other++;
    }
    expect(r).toBeGreaterThan(other * 2);
  });

  it('gets round to every letter in both directions within two weeks of one set a day', () => {
    let missed = 0;
    for (let seed = 0; seed < 40; seed++) {
      const stats: LetterStats = {};
      const r = rng(seed * 104729);
      for (let day = 0; day < 14; day++) {
        const s = new AbcSession(cfg({ dir: 'mix' }), stats, r);
        for (let i = 0; i < 20; i++) {
          const key = `${s.question.dir}:${s.question.letter}`;
          const ok = r() < 0.6;
          s.answer(ok ? s.question.n : 0, 2500);
          stats[key] = { ...st((stats[key]?.n ?? 0) + 1, 0, 2500), recent: nextRecent(stats[key], ok) };
          if (i < 19) s.next(stats);
        }
      }
      missed += 52 - Object.keys(stats).length;
    }
    expect(missed).toBeLessThan(20);
  });

  it('is complete after 20 questions, never in a sprint', () => {
    const s = new AbcSession(cfg(), {}, rng(5));
    play(s, 20);
    expect(s.complete).toBe(true);
    const sprint = new AbcSession(cfg({ len: 60 }), {}, rng(5));
    play(sprint, 120);
    expect(sprint.complete).toBe(false);
  });
});

describe('statistics', () => {
  it('ranks wrong and slow letters as weak', () => {
    expect(weakness(st(10, 4))).toBeGreaterThan(weakness(st(10, 10)));
    expect(weakness(st(10, 10, 4000))).toBeGreaterThan(weakness(st(10, 10, 900)));
    expect([levelOf(undefined), levelOf(st(3, 0, 0)), levelOf(st(12, 12))]).toEqual([0, 1, 3]);
    expect(letterLevel({ 'a2n:K': st(12, 12), 'n2a:K': st(3, 0, 0) }, 'K')).toBe(1);
  });

  it('follows the last answers: a hard start wears off, and what was forgotten shows', () => {
    const after = (start: LetterStat | undefined, ...answers: boolean[]) =>
      answers.reduce<LetterStat | undefined>((r, ok) => ({ ...st((r?.n ?? 0) + 1, (r?.ok ?? 0) + (ok ? 1 : 0)), recent: nextRecent(r, ok) }), start);
    const right = (n: number) => Array<boolean>(n).fill(true);
    expect([1, 2, 3, 4].map((n) => levelOf(after(undefined, ...right(n))))).toEqual([2, 2, 2, 3]);
    expect(levelOf(after(undefined, false))).toBe(1);
    // 8 of 20, saved before there was `recent`
    expect(levelOf(after(st(20, 8)))).toBe(1);
    expect(levelOf(after(st(20, 8), ...right(3)))).toBe(2);
    expect(levelOf(after(st(20, 8), ...right(7)))).toBe(3);
    expect(levelOf(after(st(50, 50), false))).toBe(2);
    expect(levelOf(after(st(50, 50), false, false))).toBe(1);
  });

  it('오늘 turns to the other direction when one is known or drilled, then mixes', () => {
    const both = { ...known(), ...Object.fromEntries(LETTERS.map((l) => [`n2a:${l}`, st(20, 20)])) };
    expect(nextDir({}, 'a2n')).toBe('a2n');
    expect(nextDir(known(), 'a2n')).toBe('n2a');
    expect(nextDir(known(), 'n2a')).toBe('n2a');
    expect(nextDir(known(Object.fromEntries([...'ABCDEFG'].map((l) => [`a2n:${l}`, st(6, 1)]))), 'a2n')).toBe('n2a');
    // 26 slow letters: nine sets, then ten
    const slow = (n: number) => Object.fromEntries(LETTERS.map((l) => [`a2n:${l}`, st(n, n, 2600)]));
    expect(nextDir(slow(7), 'a2n')).toBe('a2n');
    expect(nextDir(slow(8), 'a2n')).toBe('n2a');
    expect(nextDir({ ...slow(8), ...Object.fromEntries(LETTERS.map((l) => [`n2a:${l}`, st(8, 8, 2600)])) }, 'a2n')).toBe('mix');
    expect(nextDir(both, 'a2n')).toBe('mix');
    expect(nextDir({}, 'mix')).toBe('mix');
  });

  it('the line on top does not read as a loss when a letter gets better or the second direction begins', () => {
    const near = { ...st(2, 2), recent: 0.75 };
    expect(progressLine({})).toContain('E J O T Y');
    expect(progressLine({ 'a2n:Q': st(2, 0, 0) })).toBe('자주 맞히면 익숙한 글자가 생겨요.');
    expect(progressLine({ 'a2n:Q': near, 'n2a:Q': near, 'a2n:B': near })).toBe('26글자 중 2글자가 익숙해졌어요.');
    expect(progressLine({ 'a2n:Q': st(20, 20), 'n2a:Q': near, 'a2n:B': near })).toBe('26글자 중 1글자는 바로 나오고 1글자는 익숙해요.');
    expect(progressLine(known({ 'a2n:R': st(6, 1) }))).toBe('26글자 중 25글자가 바로 나와요.');
    expect(progressLine(known({ 'n2a:R': st(1, 0) }))).toBe('바로 나와요: 글자\u00a0→\u00a0숫자\u00a026개 · 숫자\u00a0→\u00a0글자\u00a00개');
  });

  it('tells slow from wrong', () => {
    expect(isSlow({ ...st(50, 49, 4000), recent: 0.97 })).toBe(true);
    expect(isSlow({ ...st(10, 4, 2000), recent: 0.5 })).toBe(false);
  });

  it('weak letters: at most 8, filled up to 5, and all letters when none is weak', () => {
    expect(weakItems({}, ['a2n'])).toEqual([]);
    expect(weakItems(known(), ['a2n'])).toEqual([]);
    const few = weakItems(known({ 'a2n:R': st(6, 1) }), ['a2n']);
    expect(few[0].letter).toBe('R');
    expect(few).toHaveLength(5);
    expect(weakItems(Object.fromEntries(LETTERS.map((l) => [`a2n:${l}`, st(5, 0)])), ['a2n'])).toHaveLength(8);
    expect(poolFor(cfg({ range: 'weak' }), known())).toHaveLength(26);
  });

  it('sums up a session', () => {
    const a = (letter: string, ok: boolean, ms: number): Answer => ({ dir: 'a2n', letter, ok, ms, given: ok ? numOf(letter) : 0 });
    const s = summarize([a('A', true, 500), a('Q', false, 900), a('B', true, 500), a('Q', true, 3000), a('S', true, 2800)]);
    expect(s).toMatchObject({ n: 5, ok: 4, ms: 1700 });
    expect(s.wrong.map((w) => w.letter)).toEqual(['Q']);
    expect(s.slow.map((w) => w.letter)).toEqual(['S']);
    // quick answers are not called slow, whatever the average
    expect(summarize([a('A', true, 500), a('B', true, 500), a('J', true, 900)]).slow).toEqual([]);
    expect(summarize([])).toMatchObject({ n: 0, ok: 0, ms: 0 });
  });
});

describe('choices of the learner', () => {
  it('repairs what was stored and reads links', () => {
    expect(cleanConfig(null)).toEqual(DEFAULT_CONFIG);
    expect(cleanConfig({ dir: 'x', by: 'type', len: '60' })).toEqual({ dir: 'a2n', by: 'type', range: 'all', len: 60 });
    expect(countsForBest(cfg({ len: 60 }))).toBe(true);
    expect(countsForBest(cfg({ len: 60, range: 'weak' }))).toBe(false);
  });
});
