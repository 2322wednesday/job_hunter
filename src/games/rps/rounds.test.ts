import { describe, expect, it } from 'vitest';
import { seeded } from '../kit';
import { HANDS, makeRound, type Hand, type Question } from './rounds';

// written out by hand, not with the tables of the game: [winner, loser]
const WINS: [Hand, Hand][] = [
  ['rock', 'scissors'],
  ['paper', 'rock'],
  ['scissors', 'paper'],
];
const iWin = (q: Question, answer: Hand) => {
  const [me, other] = q.side === 'me' ? [answer, q.shown] : [q.shown, answer];
  return WINS.some(([w, l]) => w === me && l === other);
};
const runs = <T,>(xs: T[]): number[] => {
  const out: number[] = [];
  xs.forEach((x, i) => (i && x === xs[i - 1] ? out[out.length - 1]++ : out.push(1)));
  return out;
};

describe('makeRound', () => {
  it('has exactly one answer with which I win, and it is the right one', () => {
    for (let seed = 0; seed < 300; seed++)
      for (const kind of ['me', 'other', 'mix'] as const)
        for (const q of makeRound(kind, 60, seeded(seed))) expect(HANDS.filter((h) => iWin(q, h))).toEqual([q.right]);
  });

  it('one side: the side stays, hands come in runs of 1-3, mostly 2', () => {
    const all: number[] = [];
    for (let seed = 0; seed < 300; seed++)
      for (const kind of ['me', 'other'] as const) {
        const qs = makeRound(kind, 60, seeded(seed));
        expect(qs).toHaveLength(60);
        expect(qs.every((q) => q.side === kind && !q.turn)).toBe(true);
        all.push(...runs(qs.map((q) => q.shown)).slice(0, -1));
      }
    expect(Math.max(...all)).toBe(3);
    const share = (n: number) => all.filter((x) => x === n).length / all.length;
    expect(share(2)).toBeGreaterThan(0.65);
    expect(share(2)).toBeLessThan(0.75);
    expect(Math.abs(share(1) - share(3))).toBeLessThan(0.03);
  });

  it('mixed: the side changes after 1, 2, 3, 2 questions, no hand twice in a row, changes are marked', () => {
    const first = new Set<string>();
    for (let seed = 0; seed < 300; seed++) {
      const qs = makeRound('mix', 80, seeded(seed));
      expect(qs).toHaveLength(80);
      first.add(qs[0].side);
      runs(qs.map((q) => q.side)).slice(0, -1).forEach((n, i) => expect(n).toBe([1, 2, 3, 2][i % 4]));
      qs.forEach((q, i) => {
        expect(q.turn).toBe(i > 0 && q.side !== qs[i - 1].side);
        if (i) expect(q.shown).not.toBe(qs[i - 1].shown);
      });
    }
    expect(first.size).toBe(2);
  });

  it('every one of the six cases comes up', () => {
    const seen = new Set(makeRound('mix', 80, seeded(5)).map((q) => q.side + q.shown));
    expect(seen.size).toBe(6);
  });
});
